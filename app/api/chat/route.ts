import { askCoach, logTooLong, QUESTION_MAX_LENGTH, tooLongResponse } from "@/lib/ai/chat";
import type { ChatResponse } from "@/types";

// 얇은 통로: 질문 길이만 확인하고 askCoach 결과를 그대로 돌려줍니다.
// 실패해도 200 + fallback:true 로 화면이 열립니다.

function reply(body: ChatResponse, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-data-source": body.fallback ? "mock" : "ai",
    },
  });
}

export async function POST(request: Request) {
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

  return reply(await askCoach(question));
}
