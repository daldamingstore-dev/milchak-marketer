import {
  buildFallbackKit,
  KIT_CHANNEL_MAP,
  validateKitResult,
  type KitChannelSpec,
  type KitFieldSpec,
} from "@/lib/channelKit";
import type { ChannelKitInput, ChannelKitResult } from "@/types";
import { callLlm, LlmError, type LlmUsage } from "./llm";
import { extractJson } from "./schema";

// 채널 3초 최적화: 6대 채널 각각의 실제 입력 칸 규격에 맞춰 소개글·키워드·소식글·예약 안내를 AI로 만듭니다.
// 채널별 추가 칸(스레드 표시 이름, 블로그 블로그명·별명·카테고리)은 extras에 담습니다.
// 실패하거나 규격을 벗어나면 기본 문구 틀(buildFallbackKit)로 바꿔 화면이 막히지 않게 합니다.

const TIMEOUT_MS = 30_000;

const SYSTEM = `당신은 동네 소상공인의 로컬·SNS 채널을 3초 안에 이해되는 문구로 다듬는 마케팅 카피라이터입니다.
사장님이 적은 재료 3칸(누구 / 불편 / 해결 숫자)과 가게 이름·지역만 사실로 사용합니다.

[사실 규칙]
- 입력에 없는 가격·영업시간·할인·행사·후기·수상·인증·수치를 절대 만들지 않습니다.
- '최고','1위','완벽','무조건','100%','압도적' 같은 과장 표현과 경쟁 가게 비교는 쓰지 않습니다.
- 재료가 비어 있는 항목은 억지로 채우지 말고 자연스럽게 줄입니다.
- 아이디·링크·주소처럼 입력에 없는 값은 [ ] 자리표시자로 둡니다.
- 쉽고 따뜻한 말투로, 손님이 바로 이해하는 짧은 문장을 씁니다.

[SEO · GEO · AEO 최적화]
- SEO(네이버 검색): 소개글·블로그명의 첫 문장과 keywords에 '지역 + 업종 + 대표 상품' 조합을 자연스럽게 넣습니다. 키워드는 검색에 쓰일 짧은 단어로(띄어쓰기 최소), 같은 단어를 반복하지 않습니다.
- GEO(생성형 AI 검색 추천): AI가 '어디·무엇·어떻게' 질문에 인용하기 쉬운 사실 문장(누구를 위한 곳인지, 무엇을 잘하는지, 어떻게 예약·문의하는지)을 분명히 적습니다.
- AEO(답변 엔진 최적화): 질문-답 형식의 문장과 입력에 있는 숫자 근거(해결 숫자)를 넣어, 짧은 답변 스니펫으로 뽑히게 씁니다.
- 플랫폼별로 글 내용·글자 수·말투를 완전히 다르게 씁니다(같은 문장을 복사하지 않음).

[출력] 설명 없이 JSON만. 코드블록 표시 금지.
- [출력 JSON 모양]에 적힌 키만 담습니다. 없는 칸(예: 블로그의 소식글)은 넣지 않습니다.
- intro · news · booking과 extras의 글 칸은 문자열, keywords와 extras의 목록 칸은 문자열 배열입니다.
- 글자 수 제한은 공백·줄바꿈·이모지를 모두 포함해 셉니다.`;

const CORE_KEYS = ["intro", "keywords", "news", "booking"];

function isCoreKey(key: string): boolean {
  return CORE_KEYS.includes(key);
}

function fieldPath(f: KitFieldSpec): string {
  return isCoreKey(f.key) ? f.key : `extras.${f.key}`;
}

function fieldLimit(f: KitFieldSpec): string {
  if (f.kind === "list") {
    const min = f.min ?? 1;
    const max = f.maxItems ?? min;
    return `${max > min ? `${min}~${max}` : `${max}`}개, 항목마다 ${f.max}자 이내`;
  }
  return `${f.max}자 이내(공백·줄바꿈 포함)`;
}

/** 모델이 따라야 할 출력 JSON 모양 (이 채널에 있는 칸만) */
function shapeFor(spec: KitChannelSpec): string {
  const core: Record<string, unknown> = {};
  const extras: Record<string, unknown> = {};
  for (const f of spec.fields) {
    const v = f.kind === "list" ? [f.label] : f.label;
    if (isCoreKey(f.key)) core[f.key] = v;
    else extras[f.key] = v;
  }
  const ordered: Record<string, unknown> = {};
  for (const k of ["intro", "news", "keywords", "booking"]) {
    if (k in core) ordered[k] = core[k];
  }
  if (Object.keys(extras).length > 0) ordered.extras = extras;
  return JSON.stringify(ordered);
}

function schemaFor(input: ChannelKitInput) {
  const spec = KIT_CHANNEL_MAP[input.channel];
  const properties: Record<string, unknown> = {};
  const required: string[] = [];
  const extrasProps: Record<string, unknown> = {};
  const extrasRequired: string[] = [];
  for (const f of spec.fields) {
    if (f.key === "keywords") {
      properties.keywords = {
        type: "array",
        items: { type: "string" },
        minItems: f.min ?? 1,
        maxItems: f.maxItems ?? 10,
      };
      required.push("keywords");
    } else if (isCoreKey(f.key)) {
      properties[f.key] = { type: "string", maxLength: f.max };
      required.push(f.key);
    } else if (f.kind === "list") {
      extrasProps[f.key] = {
        type: "array",
        items: { type: "string" },
        minItems: f.min ?? 1,
        maxItems: f.maxItems ?? 1,
      };
      extrasRequired.push(f.key);
    } else {
      extrasProps[f.key] = { type: "string", maxLength: f.max };
      extrasRequired.push(f.key);
    }
  }
  if (Object.keys(extrasProps).length > 0) {
    properties.extras = {
      type: "object",
      properties: extrasProps,
      required: extrasRequired,
    };
    required.push("extras");
  }
  return { type: "object", properties, required };
}

function userPrompt(input: ChannelKitInput, canvasContext = ""): string {
  const spec = KIT_CHANNEL_MAP[input.channel];
  const fieldLines = spec.fields.map(
    (f, i) => `${i + 1}) ${fieldPath(f)} (${f.label}): ${f.promptHint} ${fieldLimit(f)}.`,
  );
  const lines = [
    `[채널] ${spec.label}`,
    `[채널 규격] ${spec.spec}`,
    `[가게 이름] ${input.brandName || "입력 없음"}`,
    `[지역] ${input.area || "입력 없음"}`,
    `[누구 · 핵심 고객] ${input.who}`,
    `[불편 · 손님의 고민] ${input.pain}`,
    `[해결 숫자 · 우리 가게의 해결·근거] ${input.proof}`,
    ...(canvasContext
      ? [
          "",
          canvasContext,
          "→ 위 비즈니스 캔버스의 고객의 아픈 고민·원하는 결과·한 끗 차별점·재방문 장치를 각 칸에 자연스럽게 녹이세요. 재료 3칸과 캔버스가 어긋나면 재료 3칸을 우선하고, 캔버스는 표현을 더 구체적으로 만드는 데만 씁니다.",
        ]
      : []),
    "",
    `[만들 것 · ${spec.label} 실제 입력 칸 ${spec.fields.length}개]`,
    ...fieldLines,
    "",
    "채널 성격에 맞춰 말투와 구성을 다르게 써 주세요. 같은 문장을 채널마다 복사하지 마세요.",
    `[SEO·GEO·AEO] ${spec.label}의 각 입력 칸에 바로 붙여넣을 수 있게 칸마다 구분해 쓰고, 첫 문장에 지역+업종+대표 상품(SEO), 사실 중심 문장(GEO), 질문-답 형식과 숫자 근거(AEO)를 반영해 주세요.`,
    `[출력 JSON 모양] ${shapeFor(spec)} (값은 칸 설명입니다. 실제 문구로 채우세요.)`,
  ];
  return lines.join("\n");
}

export interface ChannelKitRun {
  result: ChannelKitResult;
  fallback: boolean;
  usage: LlmUsage;
  model: string;
  ms: number;
  reason: string;
}

export async function generateChannelKit(
  input: ChannelKitInput,
  canvasContext = "",
): Promise<ChannelKitRun> {
  const startedAt = Date.now();
  const run: ChannelKitRun = {
    result: buildFallbackKit(input),
    fallback: true,
    usage: { input: 0, output: 0 },
    model: process.env.LLM_MODEL || "-",
    ms: 0,
    reason: "",
  };
  let provider = "gemini";
  try {
    const res = await callLlm({
      system: SYSTEM,
      user: userPrompt(input, canvasContext),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      jsonSchema: schemaFor(input),
    });
    provider = res.provider;
    run.model = res.model;
    run.usage = res.usage;
    const checked = validateKitResult(extractJson(res.text), input.channel);
    if (checked) {
      run.result = checked;
      run.fallback = false;
    } else {
      run.reason = "규격 검사 실패 → 기본 문구";
    }
  } catch (e) {
    if (e instanceof LlmError) run.usage = e.usage;
    run.reason = e instanceof Error ? e.message.slice(0, 120) : "알 수 없는 오류";
  }
  run.ms = Date.now() - startedAt;
  console.log(
    `[channel] provider=${provider} model=${run.model} tokens_in=${run.usage.input} tokens_out=${run.usage.output} ms=${run.ms} channel=${input.channel} fallback=${run.fallback}${run.reason ? ` reason="${run.reason}"` : ""}`,
  );
  return run;
}
