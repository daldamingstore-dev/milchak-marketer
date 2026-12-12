import {
  ANSWER_NO_BRAND,
  askCoach,
  logTooLong,
  noticeResponse,
  QUESTION_MAX_LENGTH,
  tooLongResponse,
} from "@/lib/ai/chat";
import { getUserBrandId, getUserFromRequest } from "@/lib/supabase/auth";
import { getRemaining, LIMIT_MESSAGE, logUsage } from "@/lib/usage";
import type { ChatResponse } from "@/types";

// 로그인 확인 → 질문 길이 → 가게 확인 → 오늘 남은 횟수 → askCoach → usage_logs 1행.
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
  const user = await getUserFromRequest(request);
  if (!user) return reply(noticeResponse("로그인이 필요해요."), 401);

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
    brandId = await getUserBrandId(user.id);
  } catch (e) {
    console.log(`[chat] 가게 확인 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return reply({ ...noticeResponse("지금은 답을 만들지 못했어요. 잠시 뒤 다시 물어봐 주세요."), fallback: true });
  }
  if (!brandId) return reply(noticeResponse(ANSWER_NO_BRAND));

  const { remaining } = await getRemaining(user.id);
  if (remaining <= 0) {
    console.log(`[chat] tokens_in=0 tokens_out=0 ms=0 result=limit_reached`);
    return reply({ ...noticeResponse(LIMIT_MESSAGE), limitReached: true, remaining: 0 });
  }

  // 질문 임베딩부터 AI 호출이므로, 근거 0건이어도 1회로 셉니다.
  const { response, model, ms } = await askCoach(question, brandId);
  await logUsage({
    userId: user.id,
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
