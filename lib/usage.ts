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
// - 한도 차감은 성공한 AI 호출(usage_logs.ok = true)만 합니다.
//   키 누락·일시 오류로 예시(fallback)가 나온 호출은 기록은 남기되 횟수에서는 빠집니다.
// 쓰기·세기는 서버(비밀 키)만 합니다.

export type UsageKind =
  | "statement"
  | "chat"
  | "weekly"
  | "vision"
  | "channel"
  | "quick"
  | "photo"
  | "weekly_feedback";

export type UsageScope = "trial" | "month" | "unlimited" | "locked";

export interface Remaining {
  /** 플랜 한도. 0 = 제한 없음(대표) · 잠김 */
  limit: number;
  remaining: number;
  /** 이번 기간에 적용된 'AI 10회 즉시 리셋권' 보너스 합계 (015 SQL 전이면 0) */
  bonus: number;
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

/**
 * 'AI 10회 즉시 리셋권' 등 보너스 크레딧이 붙는 기간 키(015 ai_bonus_credits.period_key).
 * - 무료 체험(coupon): 'trial' (체험 전 대기 보너스) + `trial:{시작 시각}`
 * - 유료 구독(light·pro·vip): `month:YYYY-MM` (한국 시간 기준 매월 1일 초기화)
 * - 대표·잠김: 없음
 */
export function bonusPeriodKeys(ent: EntitlementInfo, now = new Date()): string[] {
  if (ent.status !== "active" || ent.isAdmin || ent.plan === "admin") return [];
  if (ent.plan === "coupon" || !ent.plan) {
    const s = ent.startedAt ? new Date(ent.startedAt) : null;
    const iso =
      s && Number.isFinite(s.getTime()) ? s.toISOString() : kstMonthStart(now).toISOString();
    return ["trial", `trial:${iso}`];
  }
  const kst = new Date(now.getTime() + 9 * 3_600_000);
  const ym = `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, "0")}`;
  return [`month:${ym}`];
}

/** 리셋권을 사용할 때 크레딧이 붙는 현재 기간 키 (잠김·대표는 null) */
export function bonusPeriodKey(ent: EntitlementInfo, now = new Date()): string | null {
  const keys = bonusPeriodKeys(ent, now);
  if (keys.length === 0) return null;
  return keys[keys.length - 1];
}

export function limitMessageFor(
  ent: Pick<EntitlementInfo, "plan" | "isAdmin" | "status">,
): string {
  const q = quotaFor(ent);
  if (q.scope === "trial") {
    return `${TRIAL_LABEL} 기간에 쓸 수 있는 AI ${q.limit}회를 모두 썼어요. 요금제로 올리면 바로 이어서 쓸 수 있어요. 친구를 초대하면 'AI 10회 즉시 리셋권'을 받아 바로 +10회 충전할 수 있어요.`;
  }
  if (q.scope === "month") {
    return `이번 달 AI ${q.limit}회를 모두 썼어요. 다음 달 1일(한국 시간)에 다시 채워집니다. 친구를 초대하면 'AI 10회 즉시 리셋권'으로 바로 +10회 충전할 수 있어요.`;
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
    return { ...base, limit: 0, remaining: 0, bonus: 0 };
  }
  const since = usagePeriodStart(entitlement).toISOString();
  // 이번 기간에 적용된 보너스(AI 10회 즉시 리셋권 등). 015 SQL 전이거나 조회 실패 시 0으로 조용히 넘어갑니다.
  let bonus = 0;
  try {
    const keys = bonusPeriodKeys(entitlement);
    if (keys.length > 0) {
      const isTrial = keys.includes("trial");
      const { data: rows, error: bErr } = await createServerSupabase()
        .from("ai_bonus_credits")
        .select("amount, period_key")
        .eq("user_id", userId)
        .eq("status", "applied")
        .abortSignal(AbortSignal.timeout(5_000));
      if (!bErr && Array.isArray(rows)) {
        for (const r of rows as { amount?: unknown; period_key?: unknown }[]) {
          const pk = typeof r.period_key === "string" ? r.period_key : "";
          // 체험 기간에는 'trial' 대기 보너스와 trial:* 로 붙은 보너스를 모두 합칩니다.
          const match = isTrial
            ? pk === "trial" || pk.startsWith("trial:")
            : keys.includes(pk);
          if (match) bonus += Number(r.amount) || 0;
        }
      }
    }
  } catch {
    bonus = 0;
  }
  try {
    // ok = true(성공한 AI 호출)만 셉니다. 실패·예시(fallback) 호출은 한도를 깎지 않습니다.
    // (006_usage.sql 의 usage_logs.ok boolean 컬럼을 그대로 씁니다.)
    const { count, error } = await createServerSupabase()
      .from("usage_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("ok", true)
      .gte("created_at", since)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    const used = typeof count === "number" ? count : 0;
    return {
      ...base,
      counted: true,
      limit: q.limit,
      remaining: Math.max(0, q.limit + bonus - used),
      bonus,
    };
  } catch (e) {
    // 세지 못하면 화면을 막지 않습니다(CLAUDE.md 실패 대비). 로그로 원인을 남깁니다.
    console.log(
      `[usage] 건수 확인 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return { ...base, limit: q.limit, remaining: q.limit + bonus, bonus };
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
