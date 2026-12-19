import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";

// 하루 AI 호출 한도(DAILY_LIMIT, 한국 시간 00:00 기준)와 usage_logs 기록.
// 쓰기·세기는 서버(비밀 키)만 합니다.

export type UsageKind =
  | "statement"
  | "chat"
  | "weekly"
  | "vision"
  | "channel"
  | "quick"
  | "photo";

export const LIMIT_MESSAGE =
  "오늘 쓸 수 있는 횟수를 모두 썼어요. 내일 00시(한국 시간)에 다시 채워집니다.";

export function dailyLimit(): number {
  const n = Number(process.env.DAILY_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : 100;
}

export interface Remaining {
  limit: number;
  remaining: number;
  /** false = 건수를 세지 못함(이때는 막지 않고 진행) */
  counted: boolean;
}

export async function getRemaining(userId: string): Promise<Remaining> {
  const limit = dailyLimit();
  try {
    const { data, error } = await createServerSupabase()
      .rpc("usage_today_count", { p_user_id: userId })
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    const used = typeof data === "number" ? data : Number(data) || 0;
    return { limit, remaining: Math.max(0, limit - used), counted: true };
  } catch (e) {
    // 세지 못하면 화면을 막지 않습니다(CLAUDE.md 실패 대비). 로그로 원인을 남깁니다.
    console.log(
      `[usage] 건수 확인 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return { limit, remaining: limit, counted: false };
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
