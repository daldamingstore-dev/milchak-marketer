import { findBannedWords } from "@/lib/bottleneck";
import type {
  ChannelKitInput,
  ChannelKitResult,
  KitChannelKey,
} from "@/types";

// 4대 채널 3초 최적화: 채널별 규격과, AI가 실패해도 바로 쓸 수 있는 기본 문구 틀.
// 재료 3칸(누구 / 불편 / 해결 숫자)만으로 만들고, 없는 사실은 지어내지 않습니다.

export interface KitChannelSpec {
  key: KitChannelKey;
  label: string;
  emoji: string;
  /** 채널 한 줄 설명 */
  tagline: string;
  /** 이 채널에 붙여 넣는 곳 */
  where: string;
  introLabel: string;
  introMax: number;
  newsLabel: string;
  newsMax: number;
  keywordsLabel: string;
  keywordsMin: number;
  keywordsMax: number;
  /** 규격 요약 한 줄 */
  spec: string;
  tips: string[];
  placeholders: { who: string; pain: string; proof: string };
}

export const KIT_CHANNELS: KitChannelSpec[] = [
  {
    key: "place",
    label: "네이버 플레이스",
    emoji: "📍",
    tagline: "지역 검색에서 손님이 가장 먼저 보는 가게 소개",
    where: "플레이스 관리 → 기본 정보 → 소개글 · 소식",
    introLabel: "3초 소개글 (플레이스 소개)",
    introMax: 500,
    newsLabel: "플레이스 소식글",
    newsMax: 500,
    keywordsLabel: "대표 키워드",
    keywordsMin: 5,
    keywordsMax: 5,
    spec: "소개글 500자 이내 · 키워드 5개 · 소식 500자 이내 · 예약 안내 2~3줄",
    tips: [
      "첫 문장에 '지역 + 업종 + 대표 상품'을 넣어야 검색에 걸려요.",
      "소식글에는 사진 2~3장과 예약·문의 방법을 꼭 넣으세요.",
      "예약 버튼 이름과 예약 안내 문구를 같은 말로 맞추세요.",
    ],
    placeholders: {
      who: "예) 구미 신평동 출근길 3040 직장인",
      pain: "예) 아침에 줄 서기 싫고 늦을까 봐 불안해요",
      proof: "예) 모바일 주문 후 평균 3분 픽업, 하루 40잔",
    },
  },
  {
    key: "daangn",
    label: "당근 비즈프로필",
    emoji: "🥕",
    tagline: "동네 이웃에게 단골로 다가가는 우리 동네 가게",
    where: "당근 비즈프로필 → 가게 소개 · 소식",
    introLabel: "3초 소개글 (동네 한 줄 소개)",
    introMax: 120,
    newsLabel: "당근 소식글",
    newsMax: 400,
    keywordsLabel: "대표 키워드",
    keywordsMin: 5,
    keywordsMax: 5,
    spec: "한 줄 소개 120자 이내 · 키워드 5개 · 소식 400자 이내 · 채팅 예약 안내",
    tips: [
      "이웃에게 말 걸듯 편한 말투로 쓰세요.",
      "소식글에 '단골 혜택·예약 방법'을 한 줄 넣으세요.",
      "첫 문장에 동네 이름과 가게 이름을 넣으면 눈에 잘 띄어요.",
    ],
    placeholders: {
      who: "예) 구미 신평동 초등학생 학부모",
      pain: "예) 퇴근 후 저녁 메뉴 고민이 매일 고민이에요",
      proof: "예) 국내산 재료로 매일 아침 직접 만드는 반찬 12가지",
    },
  },
  {
    key: "google",
    label: "구글 비즈니스 프로필",
    emoji: "🗺️",
    tagline: "지도·검색에서 길 찾는 손님에게 시설·영업 정보 전달",
    where: "구글 비즈니스 프로필 → 정보 → 업체 설명 · 새 소식",
    introLabel: "3초 소개글 (업체 설명)",
    introMax: 750,
    newsLabel: "구글 새 소식",
    newsMax: 500,
    keywordsLabel: "대표 키워드",
    keywordsMin: 5,
    keywordsMax: 5,
    spec: "업체 설명 750자 이내 · 키워드 5개 · 새 소식 500자 이내 · 길찾기/전화 안내",
    tips: [
      "손님이 지도에서 찾을수록 '어디·무엇·어떻게 가는지'가 분명해야 해요.",
      "영업시간·주차·예약 방법을 빠짐없이 적으세요.",
      "새 소식을 한 달에 1~2번 올리면 노출에 도움이 돼요.",
    ],
    placeholders: {
      who: "예) 구미 원평동 점심 약속이 있는 직장인",
      pain: "예) 주차할 곳이 없어 약속 장소를 고르기 어려워요",
      proof: "예) 매장 앞 주차 6대 무료, 점심 예약 5분 컷",
    },
  },
  {
    key: "instagram",
    label: "인스타그램",
    emoji: "📸",
    tagline: "프로필 첫 3줄과 첫 장으로 저장·DM을 부르는 채널",
    where: "프로필 → 이름 칸 · 소개글 · 게시물 캡션",
    introLabel: "3초 소개글 (프로필 바이오)",
    introMax: 150,
    newsLabel: "인스타 캡션 (소식글)",
    newsMax: 600,
    keywordsLabel: "대표 해시태그",
    keywordsMin: 5,
    keywordsMax: 10,
    spec: "바이오 150자 이내 2~3줄 · 해시태그 5~10개 · 캡션 600자 이내 · DM/링크 안내",
    tips: [
      "바이오 1줄에는 '누구를 위한 곳'을, 마지막 줄에는 예약·DM 안내를 넣으세요.",
      "첫 장 사진과 첫 줄 후킹이 스크롤을 멈추게 해요.",
      "해시태그는 지역·업종·타깃을 섞어 5~10개면 충분해요.",
    ],
    placeholders: {
      who: "예) 대구 20대 여성, 향 좋은 디저트를 찾는 분",
      pain: "예) 선물용으로 예쁜데 맛도 있는 디저트를 못 찾겠어요",
      proof: "예) 하루 소량 30개 한정 수제, 후기 4.9점",
    },
  },
];

export const KIT_CHANNEL_MAP: Record<KitChannelKey, KitChannelSpec> =
  Object.fromEntries(KIT_CHANNELS.map((c) => [c.key, c])) as Record<
    KitChannelKey,
    KitChannelSpec
  >;

export const KIT_CHANNEL_KEYS: KitChannelKey[] = KIT_CHANNELS.map((c) => c.key);

export function isKitChannel(v: unknown): v is KitChannelKey {
  return KIT_CHANNELS.some((c) => c.key === v);
}

/** 받침 유무에 맞는 조사 붙이기 (은/는, 을/를, 이/가, 으로/로) */
export function hasBatchim(word: string): boolean {
  const chars = Array.from(word.trim()).reverse();
  const last = chars.find((c) => /[0-9A-Za-z가-힣]/.test(c));
  if (!last) return false;
  const code = last.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

export function josa(
  word: string,
  withBatchim: string,
  withoutBatchim: string,
): string {
  return `${word}${hasBatchim(word) ? withBatchim : withoutBatchim}`;
}

export const cleanText = (v: unknown, max = 120): string =>
  typeof v === "string"
    ? Array.from(v.replace(/\s+/g, " ").trim())
        .slice(0, max)
        .join("")
    : "";

const short = (s: string, n: number) => Array.from(s).slice(0, n).join("").trim();

function unique(list: string[]): string[] {
  return [...new Set(list.map((s) => s.trim()).filter(Boolean))];
}

function buildKeywords(input: ChannelKitInput, spec: KitChannelSpec): string[] {
  const brand = input.brandName.trim() || "우리 가게";
  const base = unique([
    input.area && brand ? `${input.area} ${brand}` : brand,
    input.area ? `${input.area} ${spec.label === "인스타그램" ? "맛집" : "가게"}` : "",
    short(input.who, 14),
    short(input.pain, 14),
    short(input.proof, 14),
    brand,
    input.area,
  ]);
  const picked = base.slice(0, spec.keywordsMax);
  const fallbackFill = ["동네가게", "예약가능", "리뷰이벤트", "신메뉴", "오늘의추천"];
  let i = 0;
  while (picked.length < spec.keywordsMin && i < fallbackFill.length) {
    const f = fallbackFill[i++];
    if (!picked.includes(f)) picked.push(f);
  }
  if (spec.key === "instagram") {
    return picked.map((k) => `#${k.replace(/[^0-9A-Za-z가-힣]/g, "") || "가게"}`);
  }
  return picked;
}

/** AI 없이도 쓸 수 있는 기본 문구 (재료 3칸 + 가게 이름·지역만 사실로 사용) */
export function buildFallbackKit(input: ChannelKitInput): ChannelKitResult {
  const spec = KIT_CHANNEL_MAP[input.channel];
  const who = cleanText(input.who, 120) || "동네 손님";
  const pain = cleanText(input.pain, 120) || "찾기 어려웠던 불편";
  const proof = cleanText(input.proof, 120) || "직접 만든 대표 상품";
  const brand = cleanText(input.brandName, 40) || "우리 가게";
  const area = cleanText(input.area, 30);
  const areaBrand = area ? `${area} ${brand}` : brand;
  const keywords = buildKeywords({ ...input, who, pain, proof, brandName: brand, area }, spec);

  if (input.channel === "instagram") {
    const bio = `📍 ${area ? `${area} · ` : ""}${short(who, 24)}\n${short(pain, 26)} → ${short(proof, 30)}\n👇 예약·문의는 DM/프로필 링크`;
    const intro = Array.from(bio).slice(0, spec.introMax).join("");
    const tags = keywords.join(" ");
    return {
      intro,
      keywords,
      news: `${short(pain, 30)} 고민, ${area ? `${area} ` : ""}${brand}가 덜어 드려요.\n\n${proof}.\n${who}께 딱 맞는 선택이에요.\n\n👉 예약·문의: DM 또는 프로필 링크\n${tags}`.slice(0, spec.newsMax),
      booking: "예약·문의는 DM 또는 프로필 링크로 편하게 남겨 주세요. 가능한 시간을 바로 안내해 드려요.",
    };
  }

  if (input.channel === "daangn") {
    const intro = Array.from(
      `동네 이웃을 위한 ${brand}. ${who}의 "${short(pain, 22)}" 고민을 ${short(proof, 30)}로 덜어 드려요.`,
    )
      .slice(0, spec.introMax)
      .join("");
    return {
      intro,
      keywords,
      news: `${area ? `${area} 이웃님들, ` : "이웃님들, "}${brand} 소식이에요.\n\n${josa(who, "께서", "께서")} 자주 겪는 "${pain}".\n저희는 ${proof}로 이 고민을 덜어 드립니다.\n\n· ${proof}\n· ${area ? `${area}에서 ` : ""}편하게 들러 주세요\n· 채팅으로 "예약"이라고 보내 주시면 가능한 시간을 바로 안내해 드려요.`
        .slice(0, spec.newsMax),
      booking:
        '당근 채팅으로 "예약"이라고 보내 주시면 가능한 시간을 바로 안내해 드려요.',
    };
  }

  if (input.channel === "google") {
    return {
      intro: `${areaBrand}${area ? "" : " "}— ${who}를 위한 가게입니다. ${pain} 고민을 ${proof}로 덜어 드립니다. 방문 전 전화나 예약으로 편하게 문의해 주세요.`
        .slice(0, spec.introMax),
      keywords,
      news: `${areaBrand} 새 소식입니다.\n\n${who}라면 누구나 한 번쯤 겪는 ${pain}.\n${areaBrand}는 ${proof}로 이 고민을 덜어 드립니다.\n\n· ${proof}\n· 방문 전 [전화] 또는 [웹사이트] 버튼으로 예약·문의\n· [길찾기] 버튼으로 바로 오실 수 있어요.`
        .slice(0, spec.newsMax),
      booking:
        "방문 전 [전화] 또는 [웹사이트] 버튼으로 예약·문의해 주세요. [길찾기] 버튼으로 바로 오실 수 있어요.",
    };
  }

  // 네이버 플레이스
  return {
    intro: `${areaBrand}은 ${who}를 위한 가게입니다. ${pain} 고민을 ${proof}로 덜어 드립니다. 대표 상품과 예약 방법은 아래에서 한눈에 확인하세요.`
      .replace(`${areaBrand}은`, josa(areaBrand, "은", "는"))
      .slice(0, spec.introMax),
    keywords,
    news: `${areaBrand} 소식입니다.\n\n${who}라면 한 번쯤 겪는 ${pain}.\n저희는 ${proof}로 이 고민을 덜어 드립니다.\n\n✔ ${proof}\n✔ ${area ? `${area}에서 가까운 곳` : "편하게 들를 수 있는 곳"}\n✔ 예약·문의: 플레이스 [예약] 또는 [톡톡 문의]\n\n사진을 준비해 두었으니 편하게 둘러보세요.`
      .slice(0, spec.newsMax),
    booking:
      "네이버 플레이스의 [예약] 버튼 또는 [톡톡 문의]로 편하게 남겨 주세요. 희망 시간을 알려 주시면 바로 확인해 드려요.",
  };
}

/** 결과가 규격(길이·개수·빈 칸·금지어)에 맞는지 검사. 틀리면 null → 기본 문구 사용 */
export function validateKitResult(
  raw: unknown,
  channel: KitChannelKey,
): ChannelKitResult | null {
  const spec = KIT_CHANNEL_MAP[channel];
  const o = (raw ?? {}) as Record<string, unknown>;
  const intro = typeof o.intro === "string" ? o.intro.trim() : "";
  const news = typeof o.news === "string" ? o.news.trim() : "";
  const booking = typeof o.booking === "string" ? o.booking.trim() : "";
  const keywords = Array.isArray(o.keywords)
    ? unique(o.keywords.filter((k): k is string => typeof k === "string").map((k) => k.trim()))
    : [];
  if (!intro || !news || !booking) return null;
  if (Array.from(intro).length > spec.introMax + 20) return null;
  if (Array.from(news).length > spec.newsMax + 40) return null;
  if (keywords.length === 0) return null;
  const all = [intro, news, booking, ...keywords].join("\n");
  if (findBannedWords(all).length > 0) return null;
  return {
    intro,
    keywords: keywords.slice(0, spec.keywordsMax),
    news,
    booking,
  };
}

/** 채널별 결과를 화면 표시용 글자 수 제한에 맞게 자릅니다(넘으면 표시만 경고) */
export function textLength(s: string): number {
  return Array.from(s).length;
}

// 4대 채널 최적화 세팅: 각 플랫폼의 실제 입력 칸 위치를 한 줄로 안내합니다.
export interface KitFieldGuides {
  intro: string;
  keywords: string;
  news: string;
  booking: string;
}

export const KIT_FIELD_GUIDES: Record<KitChannelKey, KitFieldGuides> = {
  place: {
    intro: "스마트플레이스 > 업체정보 > 소개글 칸에 붙여넣으세요",
    keywords: "스마트플레이스 > 업체정보 > 대표 키워드 5개 입력 슬롯에 순서대로 넣으세요",
    news: "스마트플레이스 > 소식 > 새 소식 쓰기 본문에 붙여넣으세요",
    booking: "스마트플레이스 > 예약 > 예약 안내 문구 · 톡톡 자동응답에 붙여넣으세요",
  },
  daangn: {
    intro: "당근 비즈프로필 > 가게 관리 > 한 줄 소개 칸에 붙여넣으세요",
    keywords: "당근 비즈프로필 > 키워드 설정 · 카테고리에 순서대로 넣으세요",
    news: "당근 비즈프로필 > 소식 > 새 소식 쓰기 본문에 붙여넣으세요",
    booking: "당근 비즈프로필 > 채팅 > 자동 응답 메시지에 붙여넣으세요",
  },
  instagram: {
    intro: "프로필 편집 > 소개글(바이오) 칸에 붙여넣고, 이름 칸에는 대표 키워드를 넣으세요",
    keywords: "게시물 캡션 맨 아래 또는 첫 댓글에 붙여넣으세요",
    news: "새 게시물 > 캡션 칸에 붙여넣으세요 (첫 줄이 후킹)",
    booking: "프로필 링크(리틀리 등) 상단 안내 · 자동 DM 문구에 붙여넣으세요",
  },
  google: {
    intro: "구글 비즈니스 프로필 > 정보 > 업체 설명 칸에 붙여넣으세요",
    keywords: "구글 비즈니스 프로필 > 정보 > 서비스·상품 / 카테고리·검색어로 등록하세요",
    news: "구글 비즈니스 프로필 > 새 소식(게시물) 작성 본문에 붙여넣으세요",
    booking: "구글 비즈니스 프로필 > 예약 링크 · 전화 안내 문구에 붙여넣으세요",
  },
};

/** SEO · GEO · AEO 최적화가 반영되는 이유 한 줄 */
export const SEO_GEO_AEO_NOTE =
  "SEO(네이버 검색) · GEO(AI 검색 추천) · AEO(답변 엔진 최적화)에 맞춰 키워드·질문형 문장·숫자 근거를 자동으로 반영했어요.";

