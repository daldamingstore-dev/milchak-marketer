import { connection } from "next/server";
import { getEntitlementForUser } from "@/lib/entitlement";
import { redeemResetToken } from "@/lib/referral";
import { getUserFromRequest } from "@/lib/supabase/auth";

// 'AI 10회 즉시 리셋권' 1장 사용 → 이번 기간 AI 한도 +10회 충전
// POST {} → { ok, message, remaining?, bonus?, tokenAvailable?, dbReady }
// 015_referral_reset.sql 전이어도 500 없이 안내로 폴백합니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) {
    return json({ ok: false, dbReady: true, message: "로그인이 필요해요." }, 401);
  }
  try {
    const ent = await getEntitlementForUser(user.id, user.email);
    const result = await redeemResetToken(user.id, ent);
    return json(result);
  } catch (e) {
    console.log(
      `[referral/reset] 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({
      ok: false,
      dbReady: true,
      message: "리셋권을 사용하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
    });
  }
}
