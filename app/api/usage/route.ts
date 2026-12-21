import { connection } from "next/server";
import { getEntitlementForUser } from "@/lib/entitlement";
import { createServerSupabase } from "@/lib/supabase/server";
import { getUserFromRequest } from "@/lib/supabase/auth";
import { getRemaining } from "@/lib/usage";

// 플랜별 남은 AI 호출 횟수 → { remaining, limit, bonus, unlimited, scope, plan, planLabel, tokensAvailable }
// scope: trial(무료 체험 기간 전체) · month(매월 1일 초기화) · unlimited(대표) · locked
// bonus: 이번 기간에 적용된 'AI 10회 즉시 리셋권' 합계 · tokensAvailable: 아직 안 쓴 리셋권 장수

async function tokensAvailable(userId: string): Promise<number> {
  try {
    const { count, error } = await createServerSupabase()
      .from("ai_bonus_credits")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("source", "referral_reset")
      .eq("status", "available")
      .abortSignal(AbortSignal.timeout(4_000));
    if (error) return 0;
    return typeof count === "number" ? count : 0;
  } catch {
    return 0;
  }
}

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) {
    return Response.json(
      {
        remaining: 0,
        limit: 0,
        bonus: 0,
        tokensAvailable: 0,
        unlimited: false,
        scope: "locked",
        plan: null,
        planLabel: "",
      },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }
  const ent = await getEntitlementForUser(user.id, user.email);
  const r = await getRemaining(user.id, ent);
  const tokens = await tokensAvailable(user.id);
  return Response.json(
    {
      remaining: r.remaining,
      limit: r.limit,
      bonus: r.bonus,
      tokensAvailable: tokens,
      unlimited: r.unlimited,
      scope: r.scope,
      plan: r.plan,
      planLabel: ent.planLabel,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
