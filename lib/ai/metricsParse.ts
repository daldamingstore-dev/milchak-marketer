import type { LlmImage, LlmUsage } from "./llm";
import { callLlm, LlmError } from "./llm";
import { extractJson } from "./schema";

// 캡처 1장 → 숫자 자동 읽기 (2027-01-01 · milchak_marketer_prompt_v1.md 4번 비전 프롬프트)
// 인스타그램·네이버 플레이스·당근·구글·스레드·블로그의 인사이트/후기 캡처에서
// 실제로 보이는 값만 JSON으로 뽑습니다. 보이지 않는 항목은 반드시 null.
// 서버 전용(키는 lib/ai/llm.ts 에서만 읽음).

const TIMEOUT_MS = 30_000;

export const METRICS_PARSE_SYSTEM = `첨부된 SNS·플레이스 인사이트 또는 후기 캡처 이미지에서 실제로 보이는 값만 JSON으로 추출하세요.
보이지 않는 항목은 추측하지 말고 null로 반환하세요.
'1.2만', '3,456', '1.5K' 같은 표기는 정수로 바꿉니다(1.2만=12000, 1.5K=1500).
- platform: instagram | naver_place | carrot | google | threads | blog | unknown 중 하나.
- views: 조회수·노출·방문(조회 우선). 없으면 null.
- likes: 좋아요·하트. 없으면 null.
- comments: 댓글 수. 없으면 null.
- saves: 저장·북마크 수. 없으면 null.
- shares: 공유·스크랩 수. 없으면 null.
- reach: 도달·도달한 계정 수. 없으면 null.
- inquiries_or_clicks: 문의·전화·예약·메시지·채팅·클릭·저장(플레이스) 등 전환 숫자 중 화면에 보이는 것. 없으면 null.
- note_quote: 후기 캡처라면 핵심 칭찬 문장 1줄, 아니면 null.
- confidence: high | medium | low.
화면에 보이지 않는 숫자를 절대 지어내지 않습니다. [출력] JSON만.`;

const NUM_OR_NULL = { type: ["integer", "null"] };
const STR_OR_NULL = { type: ["string", "null"] };

const METRICS_SCHEMA = {
  type: "object",
  properties: {
    platform: { type: "string", enum: ["instagram", "naver_place", "carrot", "google", "threads", "blog", "unknown"] },
    views: NUM_OR_NULL,
    likes: NUM_OR_NULL,
    comments: NUM_OR_NULL,
    saves: NUM_OR_NULL,
    shares: NUM_OR_NULL,
    reach: NUM_OR_NULL,
    inquiries_or_clicks: NUM_OR_NULL,
    note_quote: STR_OR_NULL,
    confidence: { type: "string", enum: ["high", "medium", "low"] },
  },
  required: [
    "platform",
    "views",
    "likes",
    "comments",
    "saves",
    "shares",
    "reach",
    "inquiries_or_clicks",
    "note_quote",
    "confidence",
  ],
};

export interface ParsedMetricsValue {
  platform: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  shares: number | null;
  reach: number | null;
  inquiries_or_clicks: number | null;
  note_quote: string | null;
  confidence: "high" | "medium" | "low";
}

export interface MetricsParseRun {
  value: ParsedMetricsValue | null;
  usage: LlmUsage;
  model: string;
  ms: number;
  reason: string;
}

const PLATFORMS = ["instagram", "naver_place", "carrot", "google", "threads", "blog", "unknown"];

function intOrNull(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/,/g, "")) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 9_999_999) return null;
  return Math.round(n);
}

function strOrNull(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/\s+/g, " ").trim();
  if (!s || s.toLowerCase() === "null" || s === "없음") return null;
  return s.slice(0, 160);
}

/** 모델 응답(JSON 문자열)을 ParsedMetricsValue 로 정리합니다. 숫자 칸이 하나도 없고 후기도 없으면 null. */
export function readParsedMetrics(raw: string): ParsedMetricsValue | null {
  let d: Record<string, unknown>;
  try {
    d = extractJson(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!d || typeof d !== "object") return null;
  const platform =
    typeof d.platform === "string" && PLATFORMS.includes(d.platform) ? d.platform : "unknown";
  const value: ParsedMetricsValue = {
    platform,
    views: intOrNull(d.views),
    likes: intOrNull(d.likes),
    comments: intOrNull(d.comments),
    saves: intOrNull(d.saves),
    shares: intOrNull(d.shares),
    reach: intOrNull(d.reach),
    inquiries_or_clicks: intOrNull(d.inquiries_or_clicks),
    note_quote: strOrNull(d.note_quote),
    confidence:
      d.confidence === "high" || d.confidence === "medium" || d.confidence === "low"
        ? d.confidence
        : "low",
  };
  const hasNumber = [
    value.views,
    value.likes,
    value.comments,
    value.saves,
    value.shares,
    value.reach,
    value.inquiries_or_clicks,
  ].some((n) => n !== null);
  if (!hasNumber && !value.note_quote) return null;
  return value;
}

export async function parseMetricsCapture(image: LlmImage): Promise<MetricsParseRun> {
  const startedAt = Date.now();
  const run: MetricsParseRun = {
    value: null,
    usage: { input: 0, output: 0 },
    model: process.env.LLM_MODEL || "-",
    ms: 0,
    reason: "",
  };
  let provider = "gemini";
  try {
    const res = await callLlm({
      system: METRICS_PARSE_SYSTEM,
      user: "이 캡처 이미지에서 보이는 숫자와 후기 칭찬 1줄만 뽑아 JSON으로 주세요. 보이지 않는 칸은 null.",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      jsonSchema: METRICS_SCHEMA,
      images: [image],
    });
    provider = res.provider;
    run.model = res.model;
    run.usage = res.usage;
    run.value = readParsedMetrics(res.text);
    if (!run.value) run.reason = "읽은 숫자 없음";
  } catch (e) {
    if (e instanceof LlmError) run.usage = e.usage;
    run.reason = e instanceof Error ? e.message.slice(0, 120) : "알 수 없는 오류";
  }
  run.ms = Date.now() - startedAt;
  console.log(
    `[metrics] provider=${provider} model=${run.model} tokens_in=${run.usage.input} tokens_out=${run.usage.output} ms=${run.ms} ok=${!!run.value}${run.reason ? ` reason="${run.reason}"` : ""}`,
  );
  return run;
}
