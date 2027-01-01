import { findBannedWords } from "@/lib/bottleneck";
import { BANNED_WORDS } from "@/lib/ai/schema";
import { josa } from "@/lib/channelKit";
import type {
  PhotoCardCopy,
  PhotoChannelCopy,
} from "@/types";

// 사진 1장(또는 한 줄 메모) → 인스타·블로그(1,200자+)·플레이스 소식·당근 소식 + 카드뉴스 문구.
// 서버 AI가 실패해도 기본 틀로 화면이 열리게 합니다(없는 사실은 지어내지 않음).

export const BLOG_MIN_CHARS = 1200;

export interface PhotoCopyInput {
  memo: string;
  brandName: string;
  place: string;
  contact: string;
}

export const charLen = (s: string) => Array.from(s).length;

export const cleanPhotoInput = (v: unknown, max: number): string =>
  typeof v === "string"
    ? Array.from(v.replace(/[ \t]+/g, " ").trim())
        .slice(0, max)
        .join("")
    : "";

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.trim().replace(/^[-•·✔]\s*/, ""))
    .filter((s) => charLen(s) >= 2);
}

function clip(s: string, n: number): string {
  const arr = Array.from(s.trim());
  return arr.length <= n ? s.trim() : `${arr.slice(0, n - 1).join("")}…`;
}

/** AI 없이 쓰는 기본 카드뉴스 문구 */
export function buildFallbackCards(input: PhotoCopyInput): PhotoCardCopy {
  const brand = input.brandName.trim() || "우리 가게";
  const place = input.place.trim();
  const memo = input.memo.trim();
  const sentences = splitSentences(memo);
  const titleSource = sentences[0] || `${brand}의 새로운 소식`;
  const title = clip(titleSource, 26);
  const points = [
    ...sentences.slice(1, 3).map((s) => clip(s, 30)),
    place ? `${place}에서 만나요` : "매장에서 직접 확인하세요",
  ].slice(0, 3);
  while (points.length < 3) {
    points.push(
      points.length === 0
        ? "사진 속 그대로인 대표 메뉴"
        : points.length === 1
          ? "자세한 메뉴·가격은 프로필에서 확인"
          : place
            ? `${place}에서 만나요`
            : "매장에서 직접 확인하세요",
    );
  }
  const cta = input.contact.trim()
    ? `예약·문의 ${input.contact.trim()}`
    : "예약·문의는 DM·프로필 링크로";
  return {
    label: "오늘의 소식",
    title,
    summary: clip(memo || `${brand}${place ? ` (${place})` : ""}의 새 소식을 전해요.`, 90),
    points,
    cta: clip(cta, 40),
    account: brand,
  };
}

/** AI 없이 쓰는 6대 채널 기본 원고 */
export function buildFallbackPhotoCopy(input: PhotoCopyInput): PhotoChannelCopy {
  const brand = input.brandName.trim() || "우리 가게";
  const place = input.place.trim();
  const memo = input.memo.trim() || `${brand}의 새로운 소식을 전해요.`;
  const contact = input.contact.trim() || "DM·프로필 링크";
  const cards = buildFallbackCards(input);
  const title = cards.title;

  const instagram = [
    `✨ ${title}`,
    "",
    memo,
    place ? `📍 ${place}` : "",
    `📩 ${contact}`,
    "",
    "저장해 두고 편하게 찾아오세요.",
  ]
    .filter((l) => l !== undefined)
    .join("\n")
    .slice(0, 600);

  const blog = [
    `${brand} ${place ? `(${place}) ` : ""}— ${title}`,
    "",
    "안녕하세요. 오늘은 방문하시기 전에 꼭 알아 두시면 좋은 소식을 짧게 정리해 드릴게요.",
    "",
    "[사진 1]",
    "",
    `■ 오늘의 이야기`,
    memo,
    "",
    "■ 이런 분께 추천드려요",
    `· ${place ? `${place} 근처에서 들를 곳을 찾으시는 분` : "가까운 곳에서 편하게 들를 곳을 찾으시는 분"}`,
    "· 깔끔한 설명과 사진으로 미리 확인하고 방문하고 싶으신 분",
    "· 예약·문의 방법을 간단하게 알고 싶으신 분",
    "",
    "[사진 2]",
    "",
    "■ 방문·예약 안내",
    `예약과 문의는 ${contact}로 편하게 남겨 주세요.`,
    place ? `위치: ${place}` : "",
    "",
    "[사진 3]",
    "",
    "■ 마지막으로",
    `${brand}에서 정성껏 준비해 기다리겠습니다. 궁금한 점이 있으시면 언제든 문의해 주세요.`,
  ]
    .filter((l) => l !== "")
    .join("\n\n");

  const placeNews = `${brand} 소식입니다.\n\n${memo}\n\n✔ ${brand}${place ? ` · ${place}` : ""}\n✔ 예약·문의: ${contact}\n✔ 플레이스 [예약] 또는 [톡톡 문의]로 편하게 남겨 주세요.`.slice(
    0,
    500,
  );

  const daangnNews = `${place ? `${place} 이웃님들, ` : "이웃님들, "}${brand} 소식이에요.\n\n${memo}\n\n· ${brand}${place ? ` (${place})` : ""}\n· 채팅으로 "예약"이라고 보내 주시면 가능한 시간을 바로 안내해 드려요.\n· ${contact}`.slice(
    0,
    400,
  );

  const hashtags = [
    brand.replace(/\s+/g, ""),
    place ? place.split(/\s+/).pop()!.replace(/\s+/g, "") : "",
    "동네가게",
    "오늘의추천",
    "신메뉴",
    "예약가능",
  ]
    .filter(Boolean)
    .map((t) => `#${t.replace(/[^0-9A-Za-z가-힣]/g, "")}`)
    .filter((t) => t.length > 1);

  return {
    instagram,
    hashtags: [...new Set(hashtags)].slice(0, 8),
    blogTitle: `${brand} ${title} — 방문 전에 보면 좋은 이야기`,
    blog,
    place: placeNews,
    daangn: daangnNews,
    threads: `${title}\n${memo}\n오늘 이 이유로 한번 올려봤어요. 근처면 들러 주세요.\n${place ? `${place}여서 가깝다면 들르기 좋아요. ` : ""}이런 메뉴 좋아하시면 어떤 점이 제일 궁금하세요?`,
    google: `${brand}${place ? ` (${place})` : ""}\n${title}\n예약·문의: ${contact}`,
    reels: [
      "[촬영 큐시트 · 15~25초]",
      "1) 0~2초 (훅 · 절대 인사 금지)",
      `   - 화면 자막(크게): ${title}`,
      "   - 첫 대사: 사장님, 오늘 이 한 가지만 보면 돼요.",
      "   - 화면 연출: 사진 클로즈업",
      "2) 3~8초 (공감 · 문제 콕)",
      "   - 화면 자막: 아직도 이렇게 올리세요?",
      `   - 대사: ${memo}`,
      "   - 화면 연출: 가게 모습",
      "3) 9~15초 (해결 + 진짜 근거)",
      "   - 화면 자막: 여기서만 보는 법",
      `   - 대사: ${place || brand}에서 직접 확인한 그대로예요.`,
      "   - 화면 연출: 제품·공간 디테일",
      "4) 마지막 2초 (행동 유도 CTA)",
      "   - 화면 자막: 키워드 댓글 1개",
      "   - 대사: 1번 저장, 2번 예약할게요",
    ].join("\n"),
    cardNews: [
      { title: cards.title, body: cards.summary },
      { title: "이런 분께 좋아요", body: cards.points[0] ?? "" },
      { title: "핵심 포인트 1", body: cards.points[0] ?? "" },
      { title: "핵심 포인트 2", body: cards.points[1] ?? "" },
      { title: "핵심 포인트 3", body: cards.points[2] ?? "" },
      { title: "저장용 체크", body: `${place || brand}에서 직접 확인해 보세요.` },
      { title: "지금 행동 1개", body: cards.cta },
    ],
  };
}

/** 다른 컷이 필요할 때 ChatGPT 등에 넣는 보조 이미지 프롬프트 1줄 */
export function buildFallbackImagePrompt(input: PhotoCopyInput): string {
  const subject = input.memo.trim()
    ? clip(input.memo.trim(), 48)
    : input.brandName.trim() || "우리 가게 대표 메뉴";
  return `따뜻한 자연광 아래 ${josa(subject, "을", "를")} 가까이서 담은 4:5 세로 사진, ${input.place.trim() || "조용한 매장"} 배경, 얕은 심도, 필름 감성, 글자·로고 없이`;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export interface ParsedPhotoCopy {
  copy: PhotoChannelCopy;
  cards: PhotoCardCopy;
  imagePrompt: string;
  blogShort: boolean;
}

/** AI 응답 검사. 비어 있거나 과장 금지어가 있으면 null */
/** 금지어를 고객에게 안 보이는 안전한 말로 바꿉니다(마지막 재시도 뒤에만 사용). */
const BANNED_REPLACE: Record<string, string> = {
  최고: "으뜸",
  "1위": "앞서는",
  완벽: "꼼꼼한",
  무조건: "꼭",
  "100%": "",
  압도적: "뛰어난",
};

export function stripBannedWords(text: string): string {
  let out = text;
  for (const w of BANNED_WORDS) {
    if (!out.includes(w)) continue;
    out = out.split(w).join(BANNED_REPLACE[w] ?? "");
  }
  return out
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ ([,.!?])/g, "$1")
    .replace(/^[ \t]+/gm, "")
    .trim();
}

export function readPhotoCopy(
  raw: unknown,
  fallbackCards: PhotoCardCopy,
  opts?: { sanitize?: boolean },
): ParsedPhotoCopy | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const instagram = str(o.instagram);
  const blogTitle = str(o.blog_title ?? o.blogTitle);
  const blog = str(o.blog);
  const place = str(o.place);
  const daangn = str(o.daangn);
  if (!instagram || !blogTitle || !blog || !place || !daangn) return null;

  const hashtagsRaw = Array.isArray(o.hashtags) ? o.hashtags : [];
  const hashtags = hashtagsRaw
    .map((h) => str(h))
    .filter(Boolean)
    .map((h) => (h.startsWith("#") ? h : `#${h}`))
    .slice(0, 10);

  const pointsRaw = Array.isArray(o.card_points)
    ? o.card_points
    : Array.isArray(o.cardPoints)
      ? o.cardPoints
      : [];
  const points = [...pointsRaw.map((p) => str(p)).filter(Boolean), ...fallbackCards.points]
    .slice(0, 3)
    .map((p) => clip(p, 34));

  const cards: PhotoCardCopy = {
    label: clip(str(o.card_label ?? o.cardLabel) || fallbackCards.label, 14),
    title: clip(str(o.card_title ?? o.cardTitle) || fallbackCards.title, 30),
    summary: clip(str(o.card_summary ?? o.cardSummary) || fallbackCards.summary, 100),
    points,
    cta: clip(str(o.card_cta ?? o.cardCta) || fallbackCards.cta, 44),
    account: fallbackCards.account,
  };

  const imagePrompt = str(o.image_prompt ?? o.imagePrompt).slice(0, 160);

  // v1 추가 채널(스레드·구글·릴스 큐시트·카드뉴스 7장) — 있으면 담고, 없으면 생략(옛 결과 호환)
  const threads = str(o.threads);
  const google = str(o.google);
  const reels = str(o.reels ?? o.reels_script ?? o.reelsScript);
  const learned = str(o.learned ?? o.reaction_note);
  const cardNewsRaw = Array.isArray(o.card_news)
    ? o.card_news
    : Array.isArray(o.cardNews)
      ? o.cardNews
      : [];
  const cardNews = cardNewsRaw
    .map((c) => {
      const x = (c ?? {}) as Record<string, unknown>;
      return { title: str(x.title), body: str(x.body) };
    })
    .filter((c) => c.title)
    .slice(0, 7);

  const all = [
    instagram,
    blogTitle,
    blog,
    place,
    daangn,
    threads,
    google,
    reels,
    learned,
    ...hashtags,
    ...points,
    ...cardNews.flatMap((c) => [c.title, c.body]),
  ].join("\n");
  if (findBannedWords(all).length > 0) {
    // 금지어가 남아 있으면: 재시도용이면 null, 마지막 다듬기(sanitize)면 안전한 말로 바꿉니다.
    if (!opts?.sanitize) return null;
    const clean = stripBannedWords;
    const cleanCopy: PhotoChannelCopy = {
      instagram: clean(instagram),
      hashtags: hashtags.map(clean).filter(Boolean),
      blogTitle: clean(blogTitle),
      blog: clean(blog),
      place: clean(place),
      daangn: clean(daangn),
      ...(threads ? { threads: clean(threads) } : {}),
      ...(google ? { google: clean(google) } : {}),
      ...(reels ? { reels: clean(reels) } : {}),
      ...(learned ? { learned: clean(learned) } : {}),
      ...(cardNews.length
        ? { cardNews: cardNews.map((c) => ({ title: clean(c.title), body: clean(c.body) })) }
        : {}),
    };
    const cleanCards: PhotoCardCopy = {
      label: clean(cards.label),
      title: clean(cards.title),
      summary: clean(cards.summary),
      points: cards.points.map(clean),
      cta: clean(cards.cta),
      account: cards.account,
    };
    const cleanPrompt = clean(imagePrompt);
    const still =
      findBannedWords(
        [
          cleanCopy.instagram,
          cleanCopy.blogTitle,
          cleanCopy.blog,
          cleanCopy.place,
          cleanCopy.daangn,
          cleanCopy.threads ?? "",
          cleanCopy.google ?? "",
          cleanCopy.reels ?? "",
          cleanCopy.learned ?? "",
          ...cleanCopy.hashtags,
          ...(cleanCopy.cardNews ?? []).flatMap((c) => [c.title, c.body]),
          ...cleanCards.points,
          cleanCards.label,
          cleanCards.title,
          cleanCards.summary,
          cleanCards.cta,
          cleanPrompt,
        ].join("\n"),
      ).length > 0;
    if (still) return null;
    return {
      copy: cleanCopy,
      cards: cleanCards,
      imagePrompt: cleanPrompt,
      blogShort: charLen(cleanCopy.blog) < BLOG_MIN_CHARS,
    };
  }

  return {
    copy: {
      instagram,
      hashtags,
      blogTitle,
      blog,
      place,
      daangn,
      ...(threads ? { threads } : {}),
      ...(google ? { google } : {}),
      ...(reels ? { reels } : {}),
      ...(learned ? { learned } : {}),
      ...(cardNews.length ? { cardNews } : {}),
    },
    cards,
    imagePrompt,
    blogShort: charLen(blog) < BLOG_MIN_CHARS,
  };
}
