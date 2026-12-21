import { connection } from "next/server";
import { getEntitlementForUser } from "@/lib/entitlement";
import { getReferralSummary } from "@/lib/referral";
import { EMPTY_REFERRAL_SUMMARY } from "@/lib/referralShared";
import { getUserFromRequest } from "@/lib/supabase/auth";

// 내 추천인 코드 · 'AI 10회 즉시 리셋권' 현황 → ReferralSummary
// - 015_referral_reset.sql 전이어도 500 없이 { ok:true, dbReady:false, message } 로 폴백합니다.
// - 오류가 나도 항상 200 JSON(안내 포함)으로 답해 화면이 멈추지 않게 합니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) {
    return json(
      { ...EMPTY_REFERRAL_SUMMARY, ok: false, message: "로그인이 필요해요." },
      401,
    );
  }
  try {
    const ent = await getEntitlementForUser(user.id, user.email);
    const summary = await getReferralSummary(user.id, ent);
    return json(summary);
  } catch (e) {
    console.log(
      `[referral] 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({
      ...EMPTY_REFERRAL_SUMMARY,
      ok: false,
      message: "추천인 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.",
    });
  }
}
