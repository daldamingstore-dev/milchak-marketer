import { emptyStatements, suggestStatements } from "@/lib/ai/statement";
import { saveDiagnosis } from "@/lib/diagnosisStore";
import { getUserFromRequest } from "@/lib/supabase/auth";
import { getRemaining, LIMIT_MESSAGE, logUsage } from "@/lib/usage";
import type { StatementBrand, StatementResponse } from "@/types";

// 로그인 확인 → 오늘 남은 횟수 확인 → AI 호출 → usage_logs 1행 + (성공이면) diagnoses 1행.
// 응답 모양(StatementResponse)은 그대로입니다.
// 로그인 사용자에게 예시(mock) 문장은 쓰지 않습니다.
const FIELDS: (keyof StatementBrand)[] = [
  "name",
  "industry",
  "area",
  "tone",
  "q1",
  "q2",
  "q3",
  "q4",
  "q5",
  "q6",
];
const MAX_FIELD_LENGTH = 500; // 입력 토큰(원가) 상한

function toBrand(body: unknown): StatementBrand | null {
  const raw = (body as { brand?: unknown } | null)?.brand;
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  const brand = {} as StatementBrand;
  for (const key of FIELDS) {
    const v = src[key];
    brand[key] =
      typeof v === "string" ? v.trim().slice(0, MAX_FIELD_LENGTH) : "";
  }
  return FIELDS.some((k) => brand[k]) ? brand : null;
}

function reply(body: StatementResponse, status = 200) {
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
  if (!user)
    return reply({ ...emptyStatements(), message: "로그인이 필요해요." }, 401);

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    // 아래에서 400 처리
  }
  const brand = toBrand(body);
  if (!brand) return reply(emptyStatements(), 400);

  const { remaining } = await getRemaining(user.id);
  if (remaining <= 0) {
    console.log(
      `[statement] tokens_in=0 tokens_out=0 ms=0 result=limit_reached`,
    );
    return reply({
      ...emptyStatements(),
      fallback: false,
      limitReached: true,
      remaining: 0,
      message: LIMIT_MESSAGE,
    });
  }

  const { response, model, ms } = await suggestStatements(brand);
  await Promise.all([
    logUsage({
      userId: user.id,
      kind: "statement",
      model,
      inputTokens: response.usage.input,
      outputTokens: response.usage.output,
      ms,
      ok: !response.fallback,
      fallback: response.fallback,
    }),
    saveDiagnosis({ userId: user.id, response, model }),
  ]);
  return reply({
    ...response,
    limitReached: false,
    remaining: Math.max(0, remaining - 1),
  });
}
