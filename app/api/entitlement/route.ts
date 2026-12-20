import { connection } from "next/server";
import { getEntitlementForUser } from "@/lib/entitlement";
import { getUserFromRequest } from "@/lib/supabase/auth";

// 내 이용권 상태(유료 구독 · 30일 무료 쿠폰 · 대표 계정).
// GET → { status: "anon" | "active" | "locked", plan, planLabel, expiresAt, daysLeft, isAdmin, dbReady }
// 011_entitlements_coupons.sql 전이어도 크래시 없이 locked + dbReady:false 로 답합니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) {
    return json({
      status: "anon",
      plan: null,
      planLabel: "",
      expiresAt: null,
      daysLeft: null,
      isAdmin: false,
      dbReady: true,
    });
  }
  const info = await getEntitlementForUser(user.id, user.email);
  return json({ ...info, status: info.status });
}
