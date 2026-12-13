import type {
  ChannelPost,
  PostChannel,
  StatementBrand,
  WeeklyTopic,
} from "@/types";
import { findBannedWords } from "@/lib/bottleneck";
import { brandFactLines, FACT_RULES } from "./brandFacts";
import { callLlm, LlmError, type LlmUsage } from "./llm";
import { extractJson } from "./schema";

// 이번 주 글감 3개 × 채널 3곳(인스타그램·네이버 블로그·스레드) 완성 원고와 채널별 키워드 5개.
// 실패하면 null 을 돌려주고 호출한 쪽이 예시로 채웁니다.

const TIMEOUT_MS = 45_000;
const MAX_ATTEMPTS = 2;

/** 검사 기준. 프롬프트는 TARGETS 길이를 요구하고, 검사는 이 범위면 통과시킵니다. */
export const POST_LIMITS: Record<PostChannel, { min: number; max: number }> = {
  instagram: { min: 60, max: 600 },
  blog: { min: 250, max: 2000 },
  threads: { min: 30, max: 350 },
};
const TARGETS: Record<PostChannel, string> = {
  instagram: "150~400자",
  blog: "700~1200자(공백 포함, 반드시 700자 이상)",
  threads: "80~250자",
};

export const WEEKLY_SYSTEM = `당신은 동네 소상공인의 SNS 글을 대신 써 주는 카피라이터입니다.
사장님이 오늘 그대로 복사해 올릴 수 있는 완성 원고를 씁니다.

${FACT_RULES}

[할 일]
이번 주에 올릴 글감 3개를 고르고, 글감마다 채널 3곳의 완성 원고를 씁니다.
- title: 글감 제목(25자 이내). why: 이번 주에 이 글감인 이유 1줄(50자 이내, 이번 달 목표·병목 처방과 연결).
- instagram: ${TARGETS.instagram}. 첫 줄은 눈길을 끄는 한 줄, 줄바꿈으로 읽기 쉽게, 마지막 줄은 행동 유도. 해시태그는 text에 넣지 말고 keywords로.
- blog: 네이버 블로그. title(30자 이내, 지역·업종 키워드 포함) + text ${TARGETS.blog}, 소제목 없이 문단 4~6개(가게 소개 → 손님의 고민 → 대표의 기준·이야기 → 손님이 한 말 → 행동 안내), 검색될 업종·지역 단어를 자연스럽게.
- threads: ${TARGETS.threads}. 대화하듯 짧게, 질문이나 행동 유도로 마무리.
- keywords: 채널마다 추천 키워드 정확히 5개(#·공백 없이 한 단어씩, 가게·지역·업종·상품 관련).
- 사장님이 알려 준 예약·문의 방법이 없으면 "DM으로 물어봐 주세요"처럼 일반적인 안내만 씁니다.

[출력] 설명 없이 JSON만. 코드블록 표시 금지.
{"topics":[{"title":"","why":"","posts":{
 "instagram":{"keywords":["","","","",""],"text":""},
 "blog":{"title":"","keywords":["","","","",""],"text":""},
 "threads":{"keywords":["","","","",""],"text":""}}}]}`;

// 응답 구조를 고정해 깨진 JSON(엉뚱한 키 등)을 막습니다.
const STR = { type: "string" };
const KEYWORDS = { type: "array", items: STR, minItems: 5, maxItems: 5 };
const POST = {
  type: "object",
  properties: { keywords: KEYWORDS, text: STR },
  required: ["keywords", "text"],
};
const WEEKLY_SCHEMA = {
  type: "object",
  properties: {
    topics: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        properties: {
          title: STR,
          why: STR,
          posts: {
            type: "object",
            properties: {
              instagram: POST,
              blog: {
                type: "object",
                properties: { title: STR, keywords: KEYWORDS, text: STR },
                required: ["title", "keywords", "text"],
              },
              threads: POST,
            },
            required: ["instagram", "blog", "threads"],
          },
        },
        required: ["title", "why", "posts"],
      },
    },
  },
  required: ["topics"],
};

export interface WeeklyRun {
  value: WeeklyTopic[] | null;
  usage: LlmUsage;
  model: string;
  ms: number;
}

const len = (s: string) => Array.from(s).length;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function buildWeeklyUser(
  brand: StatementBrand,
  focus: string,
  retryReason?: string,
): string {
  const lines = [
    "[가게 정보]",
    ...brandFactLines(brand),
    "",
    `[이번 주 병목 처방] ${focus}`,
    "",
    "글감 3개를 만들어 주세요.",
  ];
  if (retryReason)
    lines.push(
      `직전 응답은 검사에 실패했습니다(${retryReason}). 조건을 지켜 다시 만들어 주세요.`,
    );
  return lines.join("\n");
}

type Checked =
  { ok: true; value: WeeklyTopic[] } | { ok: false; reason: string };

function checkPost(
  raw: unknown,
  channel: PostChannel,
  at: string,
): ChannelPost | string {
  const p = (raw ?? {}) as Record<string, unknown>;
  const text = str(p.text);
  const keywords = (Array.isArray(p.keywords) ? p.keywords : [])
    .map((k) => str(k).replace(/^#/, "").replace(/\s+/g, ""))
    .filter(Boolean);
  const { min, max } = POST_LIMITS[channel];
  if (len(text) < min || len(text) > max)
    return `${at} ${channel} 글이 ${min}~${max}자가 아님(${len(text)}자)`;
  if (keywords.length < 5) return `${at} ${channel} 키워드가 5개가 아님`;
  const post: ChannelPost = { keywords: keywords.slice(0, 5), text };
  if (channel === "blog") {
    const title = str(p.title);
    if (!title) return `${at} 블로그 제목이 없음`;
    post.title = title;
  }
  return post;
}

function check(raw: string): Checked {
  let d: Record<string, unknown>;
  try {
    d = extractJson(raw) as Record<string, unknown>;
  } catch (e) {
    return {
      ok: false,
      reason: `JSON 형식이 아님(${e instanceof Error ? e.message.slice(0, 80) : ""})`,
    };
  }
  const list = Array.isArray(d.topics)
    ? (d.topics as Record<string, unknown>[])
    : [];
  if (list.length < 3) return { ok: false, reason: "글감이 3개가 아님" };

  const topics: WeeklyTopic[] = [];
  for (const [i, t] of list.slice(0, 3).entries()) {
    const at = `${i + 1}번 글감`;
    const title = str(t.title);
    const why = str(t.why);
    if (!title || !why)
      return { ok: false, reason: `${at} 제목·이유가 비었음` };
    const posts = (t.posts ?? {}) as Record<string, unknown>;
    const out = {} as Record<PostChannel, ChannelPost>;
    for (const ch of ["instagram", "blog", "threads"] as PostChannel[]) {
      const r = checkPost(posts[ch], ch, at);
      if (typeof r === "string") return { ok: false, reason: r };
      out[ch] = r;
    }
    topics.push({ title, why, posts: out });
  }

  const all = topics
    .flatMap((t) => [
      t.title,
      t.why,
      ...Object.values(t.posts).flatMap((p) => [
        p.title ?? "",
        p.text,
        ...p.keywords,
      ]),
    ])
    .join("\n");
  const banned = findBannedWords(all);
  if (banned.length)
    return { ok: false, reason: `금지어 사용: ${banned.join(", ")}` };
  return { ok: true, value: topics };
}

/** focus: 이번 주 병목 처방(규칙 문장이라도 넣음). 실패해도 던지지 않습니다. */
export async function generateWeekly(
  brand: StatementBrand,
  focus: string,
): Promise<WeeklyRun> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const usage: LlmUsage = { input: 0, output: 0 };
  let provider = process.env.LLM_PROVIDER || "gemini";
  let model = process.env.LLM_MODEL || "-";
  let attempts = 0;
  let reason = "";
  let value: WeeklyTopic[] | null = null;

  try {
    while (attempts < MAX_ATTEMPTS && !value) {
      attempts += 1;
      try {
        const res = await callLlm({
          system: WEEKLY_SYSTEM,
          user: buildWeeklyUser(brand, focus, reason || undefined),
          signal: controller.signal,
          jsonSchema: WEEKLY_SCHEMA,
        });
        provider = res.provider;
        model = res.model;
        usage.input += res.usage.input;
        usage.output += res.usage.output;
        const checked = check(res.text);
        if (checked.ok) value = checked.value;
        else reason = checked.reason;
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

  const ms = Date.now() - startedAt;
  console.log(
    `[weekly] provider=${provider} model=${model} tokens_in=${usage.input} tokens_out=${usage.output} ms=${ms} attempts=${attempts} fallback=${!value}${reason && !value ? ` reason="${reason}"` : ""}`,
  );
  return { value, usage, model, ms };
}
