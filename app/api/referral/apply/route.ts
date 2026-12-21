import { connection } from "next/server";
import { applyReferralCode } from "@/lib/referral";
import { getUserFromRequest } from "@/lib/supabase/auth";

// 추천인 코드 등록(이미 가입한 회원이 나중에 입력할 때) → { ok, message, dbReady }
// - 계정당 1회, 내 코드는 입력 불가, 추천인에게는 리셋권 1장 누적, 입력한 친구에게 첫 AI +10회 보너스
// - 015_referral_reset.sql 전이어도 500 없이 안내로 폴백합니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) {
    return json({ ok: false, dbReady: true, message: "로그인이 필요해요." }, 401);
  }
  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래에서 코드 확인
  }
  try {
    const result = await applyReferralCode(user.id, body.code);
    return json(result);
  } catch (e) {
    console.log(
      `[referral/apply] 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({
      ok: false,
      dbReady: true,
      message: "추천인 코드를 등록하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
    });
  }
}
