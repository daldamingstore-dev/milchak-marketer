import type { StatementBrand, StatementResponse } from "@/types";
import { callLlm, LlmError, type LlmUsage } from "./llm";
import { checkStatements } from "./schema";

const TIMEOUT_MS = 20_000;
const MAX_ATTEMPTS = 2; // 첫 생성 + 검사 실패 시 1회 재생성

export const STATEMENT_SYSTEM_PROMPT = `당신은 7년간 소상공인·1인 창업자 1,500명을 컨설팅한 브랜드 전략가입니다.
화려한 문장을 만드는 것이 아니라, 사장님이 이미 하고 있는 일의 가치를 손님이 알아듣는 언어로 정리합니다.

[입력] 업종·주 고객·상품(Q1), 손님의 불편·걱정(Q2), 대표의 계기와 기준(Q3),
재방문 이유와 손님이 실제로 쓰는 말(Q4), 채널 상태(Q5), 이번 달 목표(Q6)

[좋은 문장 4조건 — 스스로 채점할 것]
1) 구체성: 업종·고객·방식이 눈에 보이게 특정되어 있는가
2) 고객 언어: 손님이 실제로 쓰는 말이 들어 있는가
3) 차별성: 이 가게가 아니면 쓸 수 없는 문장인가
4) 실행 가능성: 오늘 프로필에 그대로 붙일 수 있는가
각 5점, 총 20점. 14점 미만이면 다시 만들 것.

[3안 공식]
A 고통 해결형: [고객]의 [불편]을 [방식]으로 없애는 [업종] — 문의·예약을 늘릴 때
B 철학형: [기준]을 지키는 [업종]. [대표의 약속] — 신뢰·재방문을 높일 때
C 결과형: [고객]이 [결과]를 얻어 가는 [업종] — 감성·브랜딩을 강화할 때

[금지]
'최고','1위','완벽','무조건','100%','압도적' 같은 과장 표현 / 입력에 없는 수치·후기·수상·인증을 만들어내기 /
경쟁 가게를 비교해 깎아내리기 / 읽는 사람을 불안하게 만드는 협박형 문장

[출력] 설명 없이 JSON만. 코드블록 표시(백틱 세 개)도 쓰지 마.
{"statements":[{"type":"A","text":"","use_when":"","score":0}],"recommended":"A",
 "rubric":{"specific":0,"voice":0,"unique":0,"actionable":0}}`;

function buildUserPrompt(brand: StatementBrand, retryReason?: string): string {
  const lines = [
    `가게 이름: ${brand.name}`,
    `업종: ${brand.industry}`,
    `지역: ${brand.area}`,
    `원하는 말투: ${brand.tone}`,
    `Q1 업종·주 고객·상품: ${brand.q1}`,
    `Q2 손님의 불편·걱정: ${brand.q2}`,
    `Q3 대표의 계기와 기준: ${brand.q3}`,
    `Q4 재방문 이유와 손님이 실제로 쓰는 말: ${brand.q4}`,
    `Q5 채널 상태: ${brand.q5}`,
    `Q6 이번 달 목표: ${brand.q6}`,
    "",
    "A·B·C 3안을 하나씩, 각 문장(text)은 공백 포함 28자 이내로 만들어 주세요.",
  ];
  if (retryReason) {
    lines.push(`직전 응답은 검사에 실패했습니다(${retryReason}). 조건을 지켜 다시 만들어 주세요.`);
  }
  return lines.join("\n");
}

// 로그인 사용자에게는 예시(mock) 문장을 보여 주지 않습니다. 실패하면 빈 결과 + fallback:true.
export function emptyStatements(usage: LlmUsage = { input: 0, output: 0 }): StatementResponse {
  return {
    statements: [],
    recommended: "A",
    rubric: { specific: 0, voice: 0, unique: 0, actionable: 0 },
    fallback: true,
    // 실패했어도 이미 쓴 토큰은 원가이므로 그대로 보고합니다.
    usage: { ...usage },
  };
}

export interface StatementRun {
  response: StatementResponse;
  model: string;
  ms: number;
}

/** 실패해도 던지지 않고 항상 같은 모양을 돌려줍니다. */
export async function suggestStatements(
  brand: StatementBrand,
): Promise<StatementRun> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const usage: LlmUsage = { input: 0, output: 0 };
  let provider = process.env.LLM_PROVIDER || "gemini";
  let model = process.env.LLM_MODEL || "-";
  let attempts = 0;
  let reason = "";
  let result: StatementResponse | null = null;

  try {
    while (attempts < MAX_ATTEMPTS && !result) {
      attempts += 1;
      try {
        const res = await callLlm({
          system: STATEMENT_SYSTEM_PROMPT,
          user: buildUserPrompt(brand, reason || undefined),
          signal: controller.signal,
        });
        provider = res.provider;
        model = res.model;
        usage.input += res.usage.input;
        usage.output += res.usage.output;

        const checked = checkStatements(res.text);
        if (checked.ok) {
          result = { ...checked.value, fallback: false, usage: { ...usage } };
        } else {
          reason = checked.reason;
        }
      } catch (e) {
        const err = e instanceof LlmError ? e : new LlmError("알 수 없는 오류");
        usage.input += err.usage.input;
        usage.output += err.usage.output;
        reason = controller.signal.aborted ? "타임아웃" : err.message;
        if (!err.retryable || controller.signal.aborted) break;
      }
    }
  } finally {
    clearTimeout(timer);
  }

  const response = result ?? emptyStatements(usage);
  const ms = Date.now() - startedAt;
  // 원가 기록용 한 줄 (키·입력 내용은 남기지 않음). CLAUDE.md의 COST.md 규칙 참고.
  console.log(
    `[statement] provider=${provider} model=${model} tokens_in=${usage.input} tokens_out=${usage.output} ms=${ms} attempts=${attempts} fallback=${response.fallback}${reason && response.fallback ? ` reason="${reason}"` : ""}`,
  );
  return { response, model, ms };
}
