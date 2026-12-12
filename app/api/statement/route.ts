import { suggestStatements } from "@/lib/ai/statement";
import type { StatementBrand, StatementResponse } from "@/types";
import mock from "@/data/statement.mock.json";

// 얇은 통로: 요청을 정리해 suggestStatements 에 넘기고 결과를 그대로 돌려줍니다.
const FIELDS: (keyof StatementBrand)[] = [
  "name", "industry", "area", "tone",
  "q1", "q2", "q3", "q4", "q5", "q6",
];
const MAX_FIELD_LENGTH = 500; // 입력 토큰(원가) 상한

function toBrand(body: unknown): StatementBrand | null {
  const raw = (body as { brand?: unknown } | null)?.brand;
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  const brand = {} as StatementBrand;
  for (const key of FIELDS) {
    const v = src[key];
    brand[key] = typeof v === "string" ? v.trim().slice(0, MAX_FIELD_LENGTH) : "";
  }
  return FIELDS.some((k) => brand[k]) ? brand : null;
}

function reply(body: StatementResponse, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-data-source": body.fallback ? "mock" : "ai",
    },
  });
}

export async function POST(request: Request) {
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    // 아래에서 400 처리
  }

  const brand = toBrand(body);
  if (!brand) {
    // 잘못된 요청도 같은 모양(fallback)으로 돌려줘 화면이 깨지지 않게 합니다.
    return reply({ ...(mock as StatementResponse), fallback: true, usage: { input: 0, output: 0 } }, 400);
  }

  return reply(await suggestStatements(brand));
}
