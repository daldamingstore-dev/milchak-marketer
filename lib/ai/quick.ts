import {
  analyzeQuickByRules,
  decodeHtml,
  isAllowedPreviewUrl,
  parseLinkPreview,
  quickChannelLabel,
  validateQuickResult,
} from "@/lib/quick";
import type { QuickChannelKey, QuickDiagnosisResult } from "@/types";
import { callLlm, LlmError, type LlmUsage } from "./llm";
import { extractJson } from "./schema";

// 가게 링크 30초 진단: 허용된 주소(네이버·인스타·구글)의 미리보기만 읽고,
// 읽은 내용 + 붙여넣은 글로 유입·신뢰·전환 보완점을 만듭니다.

const TIMEOUT_MS = 30_000;
const MAX_BODY_CHARS = 120_000;
const MAX_REDIRECTS = 3;

export interface LinkPreview {
  ok: boolean;
  title: string;
  description: string;
  note: string;
}

/** 링크 미리보기(제목·설명)만 읽습니다. 허용 주소가 아니면 열지 않습니다. */
export async function readLinkPreview(rawUrl: string): Promise<LinkPreview> {
  const fail = (note: string): LinkPreview => ({
    ok: false,
    title: "",
    description: "",
    note,
  });
  if (!isAllowedPreviewUrl(rawUrl)) {
    return fail("이 주소는 미리보기를 열지 않아요. 붙여넣은 글로 점검했어요.");
  }
  let current = rawUrl.trim();
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const res = await fetch(current, {
        method: "GET",
        redirect: "manual",
        headers: {
          "user-agent":
            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36",
          accept: "text/html,application/xhtml+xml",
          "accept-language": "ko-KR,ko;q=0.9",
        },
        signal: AbortSignal.timeout(8_000),
        cache: "no-store",
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) return fail("링크가 다른 곳으로 넘어가 내용을 읽지 못했어요.");
        const next = new URL(loc, current).toString();
        if (!isAllowedPreviewUrl(next)) {
          return fail("다른 주소로 넘어가 미리보기를 읽지 않아요.");
        }
        current = next;
        continue;
      }
      if (!res.ok) {
        return fail(`링크를 열지 못했어요(응답 ${res.status}). 붙여넣은 글로 점검했어요.`);
      }
      const type = res.headers.get("content-type") ?? "";
      if (!type.includes("html")) {
        return fail("링크가 글 페이지가 아니어서 내용을 읽지 못했어요.");
      }
      const html = await readLimited(res, MAX_BODY_CHARS);
      const { title, description } = parseLinkPreview(html);
      const host = new URL(current).hostname.toLowerCase();
      const looksLogin =
        host.includes("instagram") &&
        /(login|로그인|sign up|회원가입)/i.test(`${title} ${description}`);
      if (looksLogin) {
        return fail(
          "인스타그램은 로그인 화면만 보여 링크 내용을 읽지 못했어요. 프로필·최근 글을 붙여넣으면 더 정확해요.",
        );
      }
      if (!title && !description) {
        return fail("링크에서 읽을 수 있는 소개 글이 없었어요. 붙여넣은 글로 점검했어요.");
      }
      return {
        ok: true,
        title: decodeHtml(title),
        description: decodeHtml(description),
        note: "링크 미리보기(제목·설명)를 읽었어요.",
      };
    }
    return fail("링크가 너무 여러 번 넘어가 미리보기를 읽지 못했어요.");
  } catch {
    return fail("링크를 읽지 못했어요(시간 초과 등). 붙여넣은 글로 점검했어요.");
  }
}

async function readLimited(res: Response, maxChars: number): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return (await res.text()).slice(0, maxChars);
  const decoder = new TextDecoder();
  let out = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      out += decoder.decode(value, { stream: true });
      if (out.length >= maxChars) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
  } finally {
    reader.releaseLock?.();
  }
  return out.slice(0, maxChars);
}

const SYSTEM = `당신은 동네 소상공인의 가게 프로필·글을 30초 만에 점검하는 마케팅 진단가입니다.
[입력] 가게 링크 종류와 주소, 링크에서 읽은 제목·설명(없을 수 있음), 사장님이 붙여넣은 프로필·글(없을 수 있음)이 함께 옵니다.

[할 일] 지금 프로필·글을 '유입 → 신뢰 → 전환' 세 영역으로 0~10점(정수) 채점하고 보완점을 짚습니다.
- inflow(유입): 손님이 발견하고 멈출 만한가 — 검색 키워드·지역·대표 상품·첫 줄 후킹·해시태그
- trust(신뢰): 믿을 만한가 — 3초 소개글·후기·경력·숫자 근거·차별 기준·사진 안내
- conversion(전환): 다음 행동으로 이어지는가 — 예약·문의 동선·가격·영업/위치 정보·CTA

[규칙]
- 주어진 입력에서 확인한 내용만 근거로 말합니다. 없는 가격·후기·영업시간·사진을 지어내지 않습니다.
- 읽을 내용이 거의 없으면 점수는 보수적으로 주고, summary에 '내용이 적어 기본 점검 기준으로 짚었다'고 솔직히 씁니다.
- good은 잘한 점 1줄, fix는 바로 고칠 수 있는 구체적인 보완 1줄(각 60자 이내).
- priority는 이번 주에 바로 고칠 행동 정확히 3가지를 순서대로(각 60자 이내).
- notices에는 읽지 못한 내용이 있거나 확인이 필요한 점 0~2줄.
- '최고','1위','완벽','무조건','100%','압도적' 같은 과장 표현을 쓰지 않습니다.
- 친근하고 쉬운 한국어로 씁니다.

[출력] 설명 없이 JSON만. 코드블록 표시 금지.
{"summary":"전체 한 줄","inflow":{"score":5,"good":"","fix":""},"trust":{"score":5,"good":"","fix":""},"conversion":{"score":5,"good":"","fix":""},"priority":["","",""],"notices":[""]}`;

const AREA_SCHEMA = {
  type: "object",
  properties: {
    score: { type: "integer" },
    good: { type: "string" },
    fix: { type: "string" },
  },
  required: ["score", "good", "fix"],
};

const QUICK_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    inflow: AREA_SCHEMA,
    trust: AREA_SCHEMA,
    conversion: AREA_SCHEMA,
    priority: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3 },
    notices: { type: "array", items: { type: "string" }, maxItems: 3 },
  },
  required: ["summary", "inflow", "trust", "conversion", "priority"],
};

export interface QuickInput {
  channel: QuickChannelKey;
  url: string;
  text: string;
  preview: LinkPreview | null;
}

function userPrompt(input: QuickInput): string {
  const label = quickChannelLabel(input.channel);
  const p = input.preview;
  const parts = [
    `[채널] ${label}`,
    `[주소] ${input.url || "입력 없음"}`,
    `[링크에서 읽은 제목] ${p?.ok ? p.title || "없음" : "읽지 못함"}`,
    `[링크에서 읽은 설명] ${p?.ok ? p.description || "없음" : "읽지 못함"}`,
    p && !p.ok ? `[링크 읽기 메모] ${p.note}` : "",
    `[사장님이 붙여넣은 프로필·글]\n${input.text || "입력 없음"}`,
  ];
  return parts.filter(Boolean).join("\n");
}

export interface QuickRun {
  result: QuickDiagnosisResult;
  fallback: boolean;
  usage: LlmUsage;
  model: string;
  ms: number;
  reason: string;
}

export async function analyzeQuick(input: QuickInput): Promise<QuickRun> {
  const startedAt = Date.now();
  const sourceText = [input.text, input.preview?.ok ? `${input.preview.title}\n${input.preview.description}` : ""]
    .filter(Boolean)
    .join("\n")
    .trim();
  const run: QuickRun = {
    result: analyzeQuickByRules(sourceText, input.channel, {
      hasUrl: !!input.url,
      urlRead: !!input.preview?.ok,
    }),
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
      user: userPrompt(input),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      jsonSchema: QUICK_SCHEMA,
    });
    provider = res.provider;
    run.model = res.model;
    run.usage = res.usage;
    const checked = validateQuickResult(extractJson(res.text));
    if (checked) {
      run.result = checked;
      run.fallback = false;
    } else {
      run.reason = "모양 검사 실패 → 규칙 진단";
    }
  } catch (e) {
    if (e instanceof LlmError) run.usage = e.usage;
    run.reason = e instanceof Error ? e.message.slice(0, 120) : "알 수 없는 오류";
  }
  run.ms = Date.now() - startedAt;
  console.log(
    `[quick] provider=${provider} model=${run.model} tokens_in=${run.usage.input} tokens_out=${run.usage.output} ms=${run.ms} channel=${input.channel} fallback=${run.fallback}${run.reason ? ` reason="${run.reason}"` : ""}`,
  );
  return run;
}
