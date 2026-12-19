import {
  BLOG_MIN_CHARS,
  buildFallbackCards,
  buildFallbackImagePrompt,
  buildFallbackPhotoCopy,
  charLen,
  readPhotoCopy,
  type ParsedPhotoCopy,
  type PhotoCopyInput,
} from "@/lib/photoCopy";
import type {
  PhotoCardCopy,
  PhotoChannelCopy,
} from "@/types";
import { callLlm, LlmError, type LlmImage, type LlmUsage } from "./llm";
import { extractJson } from "./schema";

// 사진 1장(또는 한 줄 메모) → 인스타·블로그(1,200자+)·플레이스 소식·당근 소식 + 카드뉴스 문구.
// 사진은 Gemini 멀티모달로 읽고, 결과는 저장하지 않습니다. 실패하면 기본 틀로 화면이 열립니다.

const TIMEOUT_MS = 45_000;
const BLOG_TARGET = "1,300~1,600자";

const SYSTEM = `당신은 동네 소상공인의 매장·메뉴·제품 사진과 한 줄 메모를 보고, 4개 채널 원고와 카드뉴스 문구를 한 번에 쓰는 마케팅 카피라이터입니다.
함께 오는 사진(있을 때)과 사장님 메모, 가게 정보에서 확인한 것만 사실로 씁니다.

[사실 규칙]
- 사진·메모·가게 정보에 없는 가격·영업시간·할인·행사·후기·수상·인증·수치를 절대 만들지 않습니다.
- '최고','1위','완벽','무조건','100%','압도적' 같은 과장 표현과 경쟁 가게 비교는 쓰지 않습니다.
- 사진에 보이는 것(색·재료·분위기·그릇·공간)을 구체적으로 묘사하면 글이 훨씬 살아집니다.
- 없으면 그 내용을 빼고 씁니다. 지어내지 않습니다.

[채널별 규격]
1) instagram: 450~600자 캡션. 첫 줄은 저장·댓글을 부르는 후킹 문장, 줄바꿈으로 3~5문장 구획, 마지막 줄에 예약·문의 안내. 해시태그는 따로 hashtags 배열에 8~10개(# 포함).
2) blog_title: 클릭하고 싶은 제목 1줄(공백 포함 40자 이내).
   blog: 블로그 본문. 반드시 ${BLOG_TARGET} 분량으로 길게. 소제목 4~5개로 나누고, 각 소제목 앞뒤에 [사진 1], [사진 2], [사진 3]처럼 사진이 들어갈 자리를 표시. 정보·후기·이런 분께 추천·방문/예약 안내·마무리 인사 순서.
3) place: 네이버 플레이스 소식글 400~500자. 정보형 문단 2~3개, 마지막에 [예약]·[톡톡 문의] 안내.
4) daangn: 당근 비즈 소식글 250~350자. 동네 이웃에게 말 걸듯 편한 말투, 마지막에 채팅 예약 안내.
5) 카드뉴스 문구(인스타 4:5 카드 4장에 들어갑니다):
   - card_label: 왼쪽 위 작은 라벨(12자 이내, 예: "오늘의 추천", "NEW 메뉴")
   - card_title: 표지 후킹 제목(공백 포함 24자 이내, 짧고 강하게)
   - card_summary: 본문 요약 1~2문장(80자 이내)
   - card_points: 카드 2~3장에 들어갈 핵심 포인트 3줄(각 28자 이내, 체크리스트처럼)
   - card_cta: 마지막 카드의 행동 안내 1줄(40자 이내, 예약·문의 방법 포함)
6) image_prompt: 다른 컷 사진이 필요할 때 ChatGPT 등 이미지 생성에 그대로 붙여넣을 프롬프트 1줄(한국어, 60자 이내, 4:5 사진 묘사).

[출력] 설명 없이 JSON만. 코드블록 표시 금지.
{"instagram":"","hashtags":["#"],"blog_title":"","blog":"","place":"","daangn":"","card_label":"","card_title":"","card_summary":"","card_points":["","",""],"card_cta":"","image_prompt":""}`;

const STR = { type: "string" };
const PHOTO_SCHEMA = {
  type: "object",
  properties: {
    instagram: STR,
    hashtags: { type: "array", items: STR, minItems: 5, maxItems: 10 },
    blog_title: STR,
    blog: STR,
    place: STR,
    daangn: STR,
    card_label: STR,
    card_title: STR,
    card_summary: STR,
    card_points: { type: "array", items: STR, minItems: 3, maxItems: 3 },
    card_cta: STR,
    image_prompt: STR,
  },
  required: [
    "instagram",
    "hashtags",
    "blog_title",
    "blog",
    "place",
    "daangn",
    "card_label",
    "card_title",
    "card_summary",
    "card_points",
    "card_cta",
    "image_prompt",
  ],
};

function userPrompt(
  input: PhotoCopyInput,
  hasImage: boolean,
  retry: "" | "length" | "shape",
): string {
  const retryNote =
    retry === "length"
      ? `이전 초안의 블로그 본문이 너무 짧았습니다. 이번에는 blog 본문을 반드시 ${BLOG_TARGET}로, 소제목 4~5개와 [사진 1]~[사진 3] 표시를 넣어 충분히 길게 다시 써 주세요.`
      : retry === "shape"
        ? `이전 응답이 규격에 맞지 않았습니다. 금지어(최고·1위·완벽·무조건·100%·압도적)를 절대 쓰지 말고, instagram·blog_title·blog·place·daangn·card_*·image_prompt 모든 칸을 빠짐없이 채워 JSON만 다시 답해 주세요. blog는 ${BLOG_TARGET} 분량으로 씁니다.`
        : "위 재료로 4채널 원고와 카드뉴스 문구를 만들어 주세요.";
  return [
    hasImage
      ? "[사진] 함께 보낸 사진 1장을 보고 사진 속 내용을 원고에 반영해 주세요."
      : "[사진] 사진 없이 사장님 메모만으로 씁니다.",
    `[가게 이름] ${input.brandName || "입력 없음"}`,
    `[지역·업종] ${input.place || "입력 없음"}`,
    `[예약·문의 방법] ${input.contact || "입력 없음(없으면 'DM·프로필 링크' 같은 일반 안내만)"}`,
    `[사장님 메모] ${input.memo || "입력 없음(사진에서 읽은 내용으로)"}`,
    "",
    retryNote,
  ].join("\n");
}

export interface PhotoCopyRun {
  copy: PhotoChannelCopy;
  cards: PhotoCardCopy;
  imagePrompt: string;
  fallback: boolean;
  notices: string[];
  usage: LlmUsage;
  model: string;
  ms: number;
  reason: string;
}

export async function generatePhotoCopy(
  input: PhotoCopyInput,
  image: LlmImage | null,
): Promise<PhotoCopyRun> {
  const startedAt = Date.now();
  const fallbackCards = buildFallbackCards(input);
  const fallbackCopy = buildFallbackPhotoCopy(input);
  const run: PhotoCopyRun = {
    copy: fallbackCopy,
    cards: fallbackCards,
    imagePrompt: buildFallbackImagePrompt(input),
    fallback: true,
    notices: [],
    usage: { input: 0, output: 0 },
    model: process.env.LLM_MODEL || "-",
    ms: 0,
    reason: "",
  };
  let provider = "gemini";
  let parsed: ParsedPhotoCopy | null = null;
  const addUsage = (u: LlmUsage) => {
    run.usage = {
      input: run.usage.input + u.input,
      output: run.usage.output + u.output,
    };
  };

  try {
    let retry: "" | "length" | "shape" = "";
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const res = await callLlm({
        system: SYSTEM,
        user: userPrompt(input, !!image, retry),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        jsonSchema: PHOTO_SCHEMA,
        images: image ? [image] : undefined,
      });
      provider = res.provider;
      run.model = res.model;
      addUsage(res.usage);
      let raw: unknown = null;
      try {
        raw = extractJson(res.text);
      } catch {
        raw = null;
      }
      const checked = raw ? readPhotoCopy(raw, fallbackCards) : null;
      if (!checked) {
        if (attempt === 0) {
          // 모양·금지어 문제면 한 번 더 요청합니다.
          retry = "shape";
          continue;
        }
        // 마지막 시도: 금지어만 문제라면 안전한 말로 바꿔서 살립니다.
        const salvaged = raw
          ? readPhotoCopy(raw, fallbackCards, { sanitize: true })
          : null;
        if (salvaged) {
          parsed = salvaged;
          run.reason = "금지어 다듬어 사용";
        } else {
          run.reason = "모양 검사 실패 → 기본 틀";
        }
        break;
      }
      parsed = checked;
      if (charLen(checked.copy.blog) >= BLOG_MIN_CHARS) break;
      // 블로그가 1,200자에 못 미치면 한 번만 다시 요청합니다.
      retry = "length";
      if (attempt === 1) run.reason = "블로그 분량 부족";
    }
    if (parsed) {
      run.copy = parsed.copy;
      run.cards = parsed.cards;
      run.imagePrompt = parsed.imagePrompt || run.imagePrompt;
      run.fallback = false;
      if (parsed.blogShort) {
        run.notices.push(
          `블로그 본문이 ${charLen(parsed.copy.blog).toLocaleString("ko-KR")}자로 1,200자에 조금 못 미쳐요. 아래에서 조금만 더 채워 주세요.`,
        );
      }
    }
  } catch (e) {
    if (e instanceof LlmError) addUsage(e.usage);
    run.reason = e instanceof Error ? e.message.slice(0, 120) : "알 수 없는 오류";
  }
  if (run.fallback) {
    run.notices.push(
      "AI가 지금 원고를 만들지 못해 기본 틀로 만들었어요. 블로그 본문은 짧으니 내용을 보충해 주세요.",
    );
  }
  run.ms = Date.now() - startedAt;
  console.log(
    `[photo] provider=${provider} model=${run.model} tokens_in=${run.usage.input} tokens_out=${run.usage.output} ms=${run.ms} hasImage=${!!image} fallback=${run.fallback}${run.reason ? ` reason="${run.reason}"` : ""}`,
  );
  return run;
}
