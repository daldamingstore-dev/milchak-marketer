import {
  ANSWER_NO_BRAND,
  askCoach,
  logTooLong,
  noticeResponse,
  QUESTION_MAX_LENGTH,
  tooLongResponse,
} from "@/lib/ai/chat";
import { leanCanvasPromptText } from "@/lib/checkupContext";
import { readLatestCheckupProfile } from "@/lib/checkupServer";
import { ensureBrandForUser } from "@/lib/ensureBrand";
import { gateActiveUser } from "@/lib/entitlement";
import { getUserBrandId } from "@/lib/supabase/auth";
import { getRemaining, limitMessageFor, logUsage } from "@/lib/usage";
import type { ChatResponse } from "@/types";

// 로그인 확인 → 질문 길이 → 가게 확인 → 플랜별 남은 횟수 → askCoach → usage_logs 1행.
// 실패해도 200 + fallback:true 로 화면이 열립니다.

function reply(body: ChatResponse, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-data-source": body.fallback ? "none" : "ai",
    },
  });
}

export async function POST(request: Request) {
  const gate = await gateActiveUser(request);
  if (!gate.ok) {
    const msg =
      gate.response.status === 401
        ? "로그인이 필요해요."
        : "초대 쿠폰을 입력하거나 요금제를 신청하면 밀착코치에게 바로 물어볼 수 있어요.";
    return reply({ ...noticeResponse(msg), locked: true, fallback: true }, gate.response.status);
  }

  let question = "";
  try {
    const body = (await request.json()) as { question?: unknown } | null;
    question = typeof body?.question === "string" ? body.question.trim() : "";
  } catch {
    // 아래에서 길이 안내
  }

  const length = Array.from(question).length;
  if (length < 1 || length > QUESTION_MAX_LENGTH) {
    // AI를 부르지 않고 안내만
    logTooLong(length);
    return reply(tooLongResponse(), 400);
  }

  let brandId: string | null = null;
  try {
    brandId = await getUserBrandId(gate.userId);
    // 쿠폰 7일 체험으로 바로 들어온 회원(/interview 미경유)은 brands 행이 없을 수 있어
    // 가입 정보·심층 질문지 값으로 기본 가게 행을 만들어 줍니다(있으면 그대로).
    if (!brandId) brandId = await ensureBrandForUser(gate.userId);
  } catch (e) {
    console.log(`[chat] 가게 확인 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return reply({ ...noticeResponse("지금은 답을 만들지 못했어요. 잠시 뒤 다시 물어봐 주세요."), fallback: true });
  }
  if (!brandId) return reply(noticeResponse(ANSWER_NO_BRAND));

  const { remaining } = await getRemaining(gate.userId, gate.entitlement);
  if (remaining <= 0) {
    console.log(`[chat] tokens_in=0 tokens_out=0 ms=0 result=limit_reached`);
    return reply({
      ...noticeResponse(limitMessageFor(gate.entitlement)),
      limitReached: true,
      remaining: 0,
    });
  }

  // 질문 임베딩부터 AI 호출이므로, 근거 0건이어도 1회로 셉니다.
  // /checkup Step 4 비즈니스 캔버스(린 캔버스)도 밀착코치 프롬프트에 함께 넣습니다.
  let leanText = "";
  try {
    const latest = await readLatestCheckupProfile(gate.token);
    leanText = leanCanvasPromptText(latest?.profile);
  } catch {
    leanText = "";
  }
  const { response, model, ms } = await askCoach(question, brandId, leanText);
  await logUsage({
    userId: gate.userId,
    kind: "chat",
    model,
    inputTokens: response.tokens.input,
    outputTokens: response.tokens.output,
    ms,
    ok: !response.fallback,
    fallback: response.fallback,
  });
  return reply({ ...response, limitReached: false, remaining: Math.max(0, remaining - 1) });
}
