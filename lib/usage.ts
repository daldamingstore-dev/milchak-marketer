import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import type { EntitlementInfo } from "@/lib/entitlement";
import {
  AI_MONTHLY_LIMITS,
  AI_TRIAL_LIMIT,
  TRIAL_LABEL,
} from "@/lib/plans";

// 플랜별 AI 호출 한도(원가 방어, 한국 시간 기준)와 usage_logs 기록.
// - coupon(무료 체험): 체험 기간 전체 15회
// - light(라이트 29,000원): 매월 100회
// - pro(프로 59,000원): 매월 300회
// - vip(VIP 올인원 129,000원): 매월 600회
// - admin(대표 계정): 무제한
// - 200종 카드뉴스 Canvas는 AI를 부르지 않으므로 여기서 세지 않습니다(활성 사용자 무제한).
// 쓰기·세기는 서버(비밀 키)만 합니다.

export type UsageKind =
  | "statement"
  | "chat"
  | "weekly"
  | "vision"
  | "channel"
  | "quick"
  | "photo";

export type UsageScope = "trial" | "month" | "unlimited" | "locked";

export interface Remaining {
  /** 플랜 한도. 0 = 제한 없음(대표) · 잠김 */
  limit: number;
  remaining: number;
  /** false = 건수를 세지 못함(이때는 막지 않고 진행) */
  counted: boolean;
  unlimited: boolean;
  scope: UsageScope;
  plan: EntitlementInfo["plan"];
}

export function quotaFor(
  ent: Pick<EntitlementInfo, "plan" | "isAdmin" | "status">,
): { limit: number; scope: UsageScope } {
  if (ent.status !== "active") return { limit: 0, scope: "locked" };
  if (ent.isAdmin || ent.plan === "admin") return { limit: 0, scope: "unlimited" };
  if (ent.plan === "pro") return { limit: AI_MONTHLY_LIMITS.pro, scope: "month" };
  if (ent.plan === "vip") return { limit: AI_MONTHLY_LIMITS.vip, scope: "month" };
  if (ent.plan === "light") return { limit: AI_MONTHLY_LIMITS.light, scope: "month" };
  return { limit: AI_TRIAL_LIMIT, scope: "trial" };
}

/** 한국 시간 기준 이번 달 1일 00:00 */
export function kstMonthStart(from = new Date()): Date {
  const kst = new Date(from.getTime() + 9 * 3_600_000);
  return new Date(
    Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), 1) - 9 * 3_600_000,
  );
}

/** 한도를 세기 시작하는 시각: 체험은 체험 시작 시각, 유료는 매월 1일 00:00(KST) */
export function usagePeriodStart(ent: EntitlementInfo, now = new Date()): Date {
  if (ent.plan === "coupon") {
    const s = ent.startedAt ? new Date(ent.startedAt) : null;
    if (s && Number.isFinite(s.getTime())) return s;
    return kstMonthStart(now);
  }
  return kstMonthStart(now);
}

export function limitMessageFor(
  ent: Pick<EntitlementInfo, "plan" | "isAdmin" | "status">,
): string {
  const q = quotaFor(ent);
  if (q.scope === "trial") {
    return `${TRIAL_LABEL} 기간에 쓸 수 있는 AI ${q.limit}회를 모두 썼어요. 요금제로 올리면 바로 이어서 쓸 수 있어요.`;
  }
  if (q.scope === "month") {
    return `이번 달 AI ${q.limit}회를 모두 썼어요. 다음 달 1일(한국 시간)에 다시 채워집니다.`;
  }
  return "지금은 AI 호출을 쓸 수 없어요.";
}

export async function getRemaining(
  userId: string,
  entitlement: EntitlementInfo,
): Promise<Remaining> {
  const q = quotaFor(entitlement);
  const base = {
    counted: false,
    unlimited: q.scope === "unlimited",
    scope: q.scope,
    plan: entitlement.plan,
  };
  if (q.scope === "unlimited" || q.scope === "locked") {
    return { ...base, limit: 0, remaining: 0 };
  }
  const since = usagePeriodStart(entitlement).toISOString();
  try {
    const { count, error } = await createServerSupabase()
      .from("usage_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    const used = typeof count === "number" ? count : 0;
    return {
      ...base,
      counted: true,
      limit: q.limit,
      remaining: Math.max(0, q.limit - used),
    };
  } catch (e) {
    // 세지 못하면 화면을 막지 않습니다(CLAUDE.md 실패 대비). 로그로 원인을 남깁니다.
    console.log(
      `[usage] 건수 확인 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return { ...base, limit: q.limit, remaining: q.limit };
  }
}

export interface UsageRow {
  userId: string;
  kind: UsageKind;
  model: string;
  inputTokens: number;
  outputTokens: number;
  ms: number;
  ok: boolean;
  fallback: boolean;
}

/** 호출 1번 = 1행. 기록에 실패해도 응답은 막지 않습니다. */
export async function logUsage(row: UsageRow): Promise<void> {
  try {
    const { error } = await createServerSupabase()
      .from("usage_logs")
      .insert({
        user_id: row.userId,
        kind: row.kind,
        model: row.model,
        input_tokens: row.inputTokens,
        output_tokens: row.outputTokens,
        cost_krw: null, // 단가는 COST.md 에서 사람이 정합니다
        ms: row.ms,
        ok: row.ok,
        fallback: row.fallback,
      })
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
  } catch (e) {
    console.log(
      `[usage] 기록 실패 kind=${row.kind} reason="${e instanceof Error ? e.message : String(e)}"`,
    );
  }
}
