import { gateActiveUser } from "@/lib/entitlement";
import { runDiagnosis } from "@/lib/ai/diagnose";
import { emptyStatements } from "@/lib/ai/statement";
import { readImage } from "@/lib/ai/image";
import type { LlmImage } from "@/lib/ai/llm";
import { visionAvailable } from "@/lib/ai/vision";
import { saveDiagnosis } from "@/lib/diagnosisStore";
import { buildCheckupContext } from "@/lib/checkupContext";
import { readLatestCheckupProfile } from "@/lib/checkupServer";
import { getRemaining, limitMessageFor, logUsage } from "@/lib/usage";
import type { StatementBrand, StatementResponse } from "@/types";

// 로그인 확인 → 플랜별 남은 횟수 확인 → 진단(AI 3번 동시: 한 문장·리포트·글감) → usage_logs 1행 + (성공이면) diagnoses 1행.
// 한 번 진단은 플랜 한도(체험 15 / 라이트 월 100 / 프로 월 300 / VIP 월 600)에서 1회로 셉니다(토큰은 세 호출의 합).
// 응답 모양(StatementResponse)은 그대로이고 report 가 덧붙습니다.
// AI가 실패한 칸은 '예시'로 채우고 report.examples / fallback 으로 표시합니다(예시는 진단 기록에 저장하지 않음).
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
  "uploads_week",
  "views_30d",
  "inquiries_30d",
  "profile_text",
];
const MAX_FIELD_LENGTH = 500; // 입력 토큰(원가) 상한
const MAX_PROFILE_TEXT_LENGTH = 1500; // 붙여 넣은 프로필·글
const NUMERIC_FIELDS: (keyof StatementBrand)[] = [
  "uploads_week",
  "views_30d",
  "inquiries_30d",
];

function toBrand(body: unknown): StatementBrand | null {
  const raw = (body as { brand?: unknown } | null)?.brand;
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  const brand = {} as StatementBrand;
  for (const key of FIELDS) {
    const v = src[key];
    const max =
      key === "profile_text" ? MAX_PROFILE_TEXT_LENGTH : MAX_FIELD_LENGTH;
    const text =
      typeof v === "string" ? Array.from(v.trim()).slice(0, max).join("") : "";
    // 숫자 칸은 0 이상 정수만(아니면 비움 = 입력 없음)
    brand[key] = NUMERIC_FIELDS.includes(key)
      ? /^\d{1,7}$/.test(text)
        ? text
        : ""
      : text;
  }
  return FIELDS.some((k) => brand[k]) ? brand : null;
}

/** 첨부 캡처(최대 2장). 모양이 틀린 것은 버립니다. 사진을 못 읽는 공급자면 보내지 않습니다. */
function toCaptures(body: unknown): LlmImage[] {
  const raw = (body as { captures?: unknown } | null)?.captures;
  if (!Array.isArray(raw) || !visionAvailable()) return [];
  return raw
    .slice(0, 2)
    .map(readImage)
    .filter((i): i is LlmImage => i !== null);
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
  const gate = await gateActiveUser(request);
  if (!gate.ok) {
    const msg = gate.response.status === 401
      ? "로그인이 필요해요."
      : "초대 쿠폰을 입력하거나 요금제를 신청하면 바로 사용할 수 있어요.";
    return reply({ ...emptyStatements(), message: msg }, gate.response.status);
  }

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    // 아래에서 400 처리
  }
  const brand = toBrand(body);
  if (!brand) return reply(emptyStatements(), 400);

  const { remaining } = await getRemaining(gate.userId, gate.entitlement);
  if (remaining <= 0) {
    const limitMsg = limitMessageFor(gate.entitlement);
    console.log(
      `[statement] tokens_in=0 tokens_out=0 ms=0 result=limit_reached`,
    );
    return reply({
      ...emptyStatements(),
      fallback: false,
      limitReached: true,
      remaining: 0,
      message: limitMsg,
    });
  }

  // /checkup 결과(가게 정보·비즈니스 DNA·비즈니스 캔버스·100점 진단 점수)를 결과 리포트·글감·지시서 프롬프트에 넣습니다.
  let checkupContext = "";
  try {
    const latest = await readLatestCheckupProfile(gate.token);
    checkupContext = latest
      ? buildCheckupContext(latest.profile, latest.scores).text
      : "";
  } catch {
    checkupContext = "";
  }

  const { response, model, ms } = await runDiagnosis(brand, toCaptures(body), checkupContext);
  await Promise.all([
    logUsage({
      userId: gate.userId,
      kind: "statement",
      model,
      inputTokens: response.usage.input,
      outputTokens: response.usage.output,
      ms,
      ok: !response.fallback,
      fallback: response.fallback,
    }),
    saveDiagnosis({
      userId: gate.userId,
      response,
      model,
      inputs: {
        uploads_week: brand.uploads_week,
        views_30d: brand.views_30d,
        inquiries_30d: brand.inquiries_30d,
        profile_text: brand.profile_text,
      },
    }),
  ]);
  return reply({
    ...response,
    limitReached: false,
    remaining: Math.max(0, remaining - 1),
  });
}
