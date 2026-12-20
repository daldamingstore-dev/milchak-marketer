import { connection } from "next/server";
import { getEntitlementForUser } from "@/lib/entitlement";
import { getUserFromRequest } from "@/lib/supabase/auth";
import { getRemaining } from "@/lib/usage";

// 플랜별 남은 AI 호출 횟수 → { remaining, limit, unlimited, scope, plan, planLabel }
// scope: trial(무료 체험 기간 전체) · month(매월 1일 초기화) · unlimited(대표) · locked
export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) {
    return Response.json(
      { remaining: 0, limit: 0, unlimited: false, scope: "locked", plan: null, planLabel: "" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }
  const ent = await getEntitlementForUser(user.id, user.email);
  const r = await getRemaining(user.id, ent);
  return Response.json(
    {
      remaining: r.remaining,
      limit: r.limit,
      unlimited: r.unlimited,
      scope: r.scope,
      plan: r.plan,
      planLabel: ent.planLabel,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
