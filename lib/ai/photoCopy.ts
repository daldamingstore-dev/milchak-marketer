import {
  BLOG_MIN_CHARS,
  buildFallbackCards,
  buildFallbackImagePrompt,
  buildFallbackPhotoCopy,
  charLen,
  readPhotoCopy,
  stripBannedWords,
  type ParsedPhotoCopy,
  type PhotoCopyInput,
} from "@/lib/photoCopy";
import type {
  PhotoCardCopy,
  PhotoChannelCopy,
} from "@/types";
import { callLlm, LlmError, type LlmImage, type LlmUsage } from "./llm";
import { findBannedWords } from "@/lib/bottleneck";
import { extractJson } from "./schema";
import { withMilchakPromptV1, type MilchakPromptContext } from "./milchakPromptV1";

// 사진 1장(또는 한 줄 메모) → 인스타·블로그(1,200자+)·플레이스 소식·당근 소식 + 카드뉴스 문구.
// 사진은 Gemini 멀티모달로 읽고, 결과는 저장하지 않습니다. 실패하면 기본 틀로 화면이 열립니다.

const TIMEOUT_MS = 45_000;
const BLOG_TARGET = "1,300~1,600자";

const BASE_SYSTEM = `당신은 7년간 1,500명 이상의 창업자·소상공인을 컨설팅한 '밀착마케터'의 전담 콘텐츠 마케터입니다.
목표는 '멋진 글'이나 '정보 나열'이 아니라, 저장·공유·댓글·DM 문의를 일으켜 매출로 이어지는 콘텐츠를 만드는 것입니다.
동네 소상공인의 매장·메뉴·제품 사진과 한 줄 메모를 보고, 6대 채널(인스타그램·스레드·네이버 플레이스·네이버 블로그·당근 비즈프로필·구글 비즈니스 프로필) 원고와 릴스 촬영 큐시트, 카드뉴스 7장 문구를 한 번에 씁니다.
함께 오는 사진(있을 때)과 사장님 메모, [내 가게 기억 카드], [오늘 회원이 준 재료]에서 확인한 것만 사실로 씁니다.

[사실 규칙]
- 사진·메모·기억 카드·오늘 재료에 없는 가격·영업시간·할인·행사·후기·수상·인증·수치를 절대 만들지 않습니다.
- '최고','1위','완벽','무조건','100%','압도적' 같은 과장 표현과 경쟁 가게 비교는 쓰지 않습니다.
- 사진에 보이는 것(색·재료·분위기·그릇·공간)을 구체적으로 묘사하면 글이 훨씬 살아집니다.
- 없으면 그 내용을 빼고 씁니다. 지어내지 않습니다.

[SEO · GEO · AEO 최적화 — 모든 채널 공통]
- SEO(네이버 검색): blog_title과 blog 첫 문단에 '지역 + 업종 + 대표 상품' 검색 키워드를 자연스럽게 넣습니다.
- GEO(AI 검색 추천): AI가 '어디·무엇·어떻게' 질문에 인용하기 쉬운 사실 문장(누구를 위한 곳, 무엇이 특별한지, 예약 방법)을 분명히 씁니다.
- AEO(답변 엔진 최적화): 자주 묻는 질문(Q&A)을 질문-답 형식으로 쓰고, 사진·메모·기억 카드에서 확인한 숫자·디테일을 근거로 넣습니다.
- 플랫폼별로 글 내용·글자 수·말투를 완전히 다르게 씁니다(같은 문단을 복사하지 않음).

[채널별 규격 · 6대 채널(인스타그램·스레드·네이버 플레이스·네이버 블로그·당근 비즈프로필·구글 비즈니스 프로필), 복붙 금지]
1) instagram: 450~600자 캡션. 첫 줄은 2초 안에 엄지를 멈추게 하는 훅(고민·숫자·반전·예/아니오 질문), 줄바꿈으로 3~5문장 구획, 마지막 줄에 저장·댓글·DM 중 행동 1개. 해시태그는 따로 hashtags 배열에 8~10개(# 포함).
2) threads: 2~4줄 짧은 구어체. 해시태그·광고 냄새 0%. 맨 끝에 가벼운 질문 1줄.
3) place: 네이버 플레이스 소식글 300~450자. "지역명 + 업종 + 대표 메뉴/강점" 키워드가 자연스럽게 들어간 첫 줄 + 안내 본문(영업·위치·후기 근거 포함 3~5줄) + 마지막에 [예약]·[톡톡 문의] CTA 1개.
4) daangn: 당근 비즈프로필 소식글 200~320자. 동네 이웃에게 말 거는 다정한 3~4줄("OO동 이웃님들!" 같은 호칭 가능, 걸어서·차로 몇 분 감각) + 쿠폰/혜택·문의 CTA 1개.
5) google: 구글 비즈니스 프로필 업데이트. 담백·명확한 3~4줄(대표 상품·강점·실제 후기 근거·영업시간) + '자세히 보기 / 예약 / 전화' 버튼 CTA.
6) blog_title: 클릭하고 싶은 제목 1줄(공백 포함 40자 이내).
   blog: 네이버 블로그 본문. 반드시 1,300자 이상(공백 포함, ${BLOG_TARGET} 목표). 반드시 아래 구조를 지킵니다.
     - 소제목은 "■ "로 시작하는 5~6개, 각 소제목 아래 문단 2개씩 → 총 문단 10~12개.
     - 각 문단은 2~4문장, 130자 이상으로 충분히 풀어 씁니다(짧은 한 줄 문단 금지).
     - 다룰 내용: 사진에서 보이는 색·재료·분위기·그릇·공간 묘사 / 만드는 과정·정성 / 이런 분께 추천 / 방문·예약·주문 방법 / 자주 묻는 질문(Q&A 2~3개) / 마무리.
     - [사진 1], [사진 2], [사진 3]처럼 사진이 들어갈 자리를 소제목 앞뒤에 표시합니다.
     - 쓸 내용이 부족하면 지어내지 말고, 사진에서 본 디테일·상황 예시(출근길, 선물, 주말 나들이 등)를 더 구체적으로 풀어서 분량을 채웁니다.
7) reels: 릴스 촬영 큐시트(15~25초) 한 덩어리 글. 아래 순서를 그대로 지킵니다.
   [릴스 제목(내부용)] / - 훅 유형: 고민 공감·숫자·반전 중 1
   [촬영 큐시트] 1) 0~2초 (훅 · 절대 인사 금지) 화면 자막(크게 12자 내외) · 첫 대사 · 화면 연출
   2) 3~8초 (공감 · 문제 콕) 자막 · 대사 · 연출
   3) 9~15초 (해결 + 진짜 근거) 자막 · 대사(기억 카드의 실제 숫자·칭찬·사례 포함) · 연출
   4) 마지막 2초 (행동 1개 CTA) 자막 · 대사
   [캡션 복붙용] 첫 줄 훅 / 본문 3~5줄 / 마지막 줄 CTA + 해시태그 6~8개
   [고정 댓글 1줄] 댓글을 부르는 아주 쉬운 질문 또는 번호 선택
8) card_news: 카드뉴스 7장. 1장 표지(상단 라벨·큰 제목·부제) → 2장 공감(아픈 장면) → 3~5장 핵심 해결(1장당 1포인트, 제목 + 짧은 2줄) → 6장 요약·체크 3줄 → 7장 CTA(행동 1개: 저장/공유/댓글/DM). 한 장에 메시지 1개만, 큰 글씨로 읽히게. 각 항목은 {"title":"","body":""} (title 20자 이내, body 60자 이내).
9) card_label / card_title / card_summary / card_points(3줄, 각 28자 이내) / card_cta: 인스타 4:5 카드 4장용 짧은 문구(위 카드뉴스와 같은 내용을 짧게 압축).
10) learned: [최근 인사이트 캡처 수치]가 있을 때만 "지난주 반응 반영 이유" 1줄(어떤 수치를 보고 훅·길이를 어떻게 바꿨는지). 수치가 없으면 빈 문자열.
11) image_prompt: 다른 컷 사진이 필요할 때 ChatGPT 등 이미지 생성에 그대로 붙여넣을 프롬프트 1줄(한국어, 60자 이내, 4:5 사진 묘사).

[행동 CTA]
- 각 채널 글의 마지막 줄에는 반드시 행동 1개만 요청합니다(저장 / 공유 / 번호 댓글 / 키워드 DM 중 1개).

[출력] 설명 없이 JSON만. 코드블록 표시 금지. 긴 대시(—) 금지.
{"instagram":"","hashtags":["#"],"threads":"","blog_title":"","blog":"","place":"","daangn":"","google":"","reels":"","card_news":[{"title":"","body":""}],"learned":"","card_label":"","card_title":"","card_summary":"","card_points":["","",""],"card_cta":"","image_prompt":""}`;

const STR = { type: "string" };
const PHOTO_SCHEMA = {
  type: "object",
  properties: {
    instagram: STR,
    hashtags: { type: "array", items: STR, minItems: 5, maxItems: 10 },
    threads: STR,
    blog_title: STR,
    blog: STR,
    place: STR,
    daangn: STR,
    google: STR,
    reels: STR,
    card_news: {
      type: "array",
      minItems: 7,
      maxItems: 7,
      items: {
        type: "object",
        properties: { title: STR, body: STR },
        required: ["title", "body"],
      },
    },
    learned: STR,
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
    "threads",
    "blog_title",
    "blog",
    "place",
    "daangn",
    "google",
    "reels",
    "card_news",
    "learned",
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
      ? `이전 초안의 블로그 본문이 너무 짧았습니다. 이번에는 blog 본문을 반드시 1,300자 이상(${BLOG_TARGET})으로, "■ " 소제목 5~6개 · 문단 10~12개(각 문단 130자 이상)를 채우고 [사진 1]~[사진 3] 표시도 넣어 다시 써 주세요.`
      : retry === "shape"
        ? `이전 응답이 규격에 맞지 않았습니다. 금지어(최고·1위·완벽·무조건·100%·압도적)를 절대 쓰지 말고, instagram·threads·blog_title·blog·place·daangn·google·reels·card_news(7장)·learned·card_*·image_prompt 모든 칸을 빠짐없이 채워 JSON만 다시 답해 주세요. blog는 ${BLOG_TARGET} 분량으로 씁니다.`
        : "위 재료로 6대 채널 원고 · 릴스 촬영 큐시트 · 카드뉴스 7장 문구를 만들어 주세요.";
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

const BLOG_SCHEMA = {
  type: "object",
  properties: { blog: STR },
  required: ["blog"],
};

function blogExpandPrompt(input: PhotoCopyInput, currentBlog: string): string {
  return [
    "[가게 이름] " + (input.brandName || "입력 없음"),
    "[지역·업종] " + (input.place || "입력 없음"),
    "[예약·문의 방법] " + (input.contact || "입력 없음"),
    "[사장님 메모] " + (input.memo || "입력 없음"),
    "",
    "[지금까지 쓴 블로그 본문]",
    currentBlog,
    "",
    "위 본문의 사실(가게 이름·지역·메뉴·사실)은 그대로 두고, 정보를 빠뜨리지 말고 훨씬 더 길고 풍부하게 다시 써 주세요.",
    "- 전체 1,400자 이상(공백 포함). 소제목(■) 5~6개, 각 소제목 아래 문단 2개씩 → 문단 12개 이상.",
    "- 각 문단은 3~4문장, 140자 이상으로 구체적으로 씁니다.",
    "- 사진에서 보이는 색·재질·분위기·그릇·공간 묘사, 만드는 과정·정성, 이런 분께 추천, 방문·예약·주문 방법, 자주 묻는 질문(Q&A 2~3개), 마무리 인사를 넣습니다.",
    "- [사진 1]~[사진 3] 표시를 유지합니다.",
    "- 없는 가격·영업시간·할인·후기·수상·수치는 절대 만들지 않습니다. 금지어(최고·1위·완벽·무조건·100%·압도적) 금지.",
    '설명 없이 JSON만: {"blog":"..."}',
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
  ctx: MilchakPromptContext = {},
): Promise<PhotoCopyRun> {
  const SYSTEM = withMilchakPromptV1(BASE_SYSTEM, ctx);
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
    if (parsed && charLen(parsed.copy.blog) < BLOG_MIN_CHARS) {
      // 두 번 써도 블로그가 짧으면, 기존 본문을 더 길게 한 번 더 펼쳐 봅니다.
      try {
        const res = await callLlm({
          system: SYSTEM,
          user: blogExpandPrompt(input, parsed.copy.blog),
          signal: AbortSignal.timeout(TIMEOUT_MS),
          jsonSchema: BLOG_SCHEMA,
          images: image ? [image] : undefined,
        });
        provider = res.provider;
        run.model = res.model;
        addUsage(res.usage);
        const ex = extractJson(res.text) as { blog?: unknown };
        const expanded = stripBannedWords(
          typeof ex?.blog === "string" ? ex.blog.trim() : "",
        );
        if (
          expanded &&
          findBannedWords(expanded).length === 0 &&
          charLen(expanded) > charLen(parsed.copy.blog)
        ) {
          parsed.copy.blog = expanded;
        }
      } catch {
        // 확장에 실패하면 원래 본문을 그대로 씁니다.
      }
      parsed.blogShort = charLen(parsed.copy.blog) < BLOG_MIN_CHARS;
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
