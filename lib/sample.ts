import { resolveCompassFromAnswers } from "@/lib/compass";
import { buildFallbackKit } from "@/lib/channelKit";
import { buildFallbackCards, buildFallbackPhotoCopy } from "@/lib/photoCopy";
import type {
  ChannelKitInput,
  ChannelKitResult,
  CheckupProfileAnswers,
  CheckupScores,
  CompassPoint,
  KitChannelKey,
  PhotoCardCopy,
  PhotoChannelCopy,
} from "@/types";

// 맛보기 미리보기용 가상 샘플 가게. 실제 가게 정보가 아닌 더미 데이터입니다.
// 비로그인 랜딩·미인증 로그인 화면에서 나침반·진단 리포트·세팅 폼·카드뉴스를 보여 줄 때 씁니다.

export const SAMPLE_BRAND = {
  name: "온기제과",
  industry: "베이커리·카페",
  area: "성수동",
  tagline: "성수역 3번 출구 도보 4분, 매일 아침 천연발효종으로 구워내는 소금빵 전문점",
  who: "성수동·서울숲 주변 출근길 3040 직장인",
  pain: "아침에 줄 서기 싫고 늦을까 봐 불안해요",
  proof: "모바일 주문 후 평균 3분 픽업, 하루 40판 한정",
  contact: "DM·네이버 예약",
};

export const SAMPLE_PROFILE: CheckupProfileAnswers = {
  industry: "외식업·카페",
  inflowType: "visit",
  strengthType: "proof",
};

export const SAMPLE_SCORES: CheckupScores = {
  q1: 6,
  q2: 4,
  q3: 7,
  q4: 8,
  q5: 9,
  q6: 8,
  q7: 7,
  q8: 6,
  q9: 7,
  q10: 6,
};

export const SAMPLE_COMPASS: CompassPoint = resolveCompassFromAnswers(
  SAMPLE_PROFILE,
  SAMPLE_SCORES,
);

export const SAMPLE_CHECKUP = {
  total: 68,
  areas: { inflow: 17, trust: 32, conversion: 19 },
  areasPct: { inflow: 57, trust: 80, conversion: 63 },
  summary:
    "매장 신뢰도는 상위권이지만, 동네 검색 유입 키워드가 부족해 신규 손님이 찾기 어려워요.",
};

const sampleInput = (channel: KitChannelKey): ChannelKitInput => ({
  channel,
  who: SAMPLE_BRAND.who,
  pain: SAMPLE_BRAND.pain,
  proof: SAMPLE_BRAND.proof,
  brandName: SAMPLE_BRAND.name,
  area: SAMPLE_BRAND.area,
});

/** 샘플 가게 기준 4대 채널 최적화 세팅 결과(맛보기용) */
export function sampleKit(channel: KitChannelKey): ChannelKitResult {
  return buildFallbackKit(sampleInput(channel));
}

export const SAMPLE_PHOTO_INPUT = {
  memo: "매일 아침 천연발효종으로 구워내는 시그니처 버터 소금빵. 성수역 3번 출구 도보 4분.",
  brandName: SAMPLE_BRAND.name,
  place: "성수동 · 베이커리·카페",
  contact: "DM·네이버 예약",
};

export const SAMPLE_PHOTO_COPY: PhotoChannelCopy = buildFallbackPhotoCopy(SAMPLE_PHOTO_INPUT);

export const SAMPLE_PHOTO_CARDS: PhotoCardCopy = {
  label: "오늘의 추천",
  title: "겉은 바삭, 속은 촉촉한 버터 소금빵",
  summary: "성수역 3번 출구 도보 4분, 매일 아침 천연발효종으로 구워내는 온기제과의 시그니처.",
  points: [
    "매일 아침 천연발효종으로 구워요",
    "모바일 주문 후 평균 3분 픽업",
    "하루 40판 한정 · 성수역 도보 4분",
  ],
  cta: "DM·네이버 예약: @온기제과",
  account: "온기제과",
};

// 위 카드 문구가 비어 있을 때를 대비한 기본값(폴백 생성기 사용)
export const SAMPLE_PHOTO_CARDS_FALLBACK: PhotoCardCopy = buildFallbackCards(SAMPLE_PHOTO_INPUT);

export const SAMPLE_COACH_EXAMPLES = [
  { q: "이번 주 네이버 플레이스 유입이 줄었는데 뭐부터 손보면 좋을까요?", a: "소개글 첫 2줄에 '성수역 3번 출구'와 대표 키워드 '성수동 소금빵'을 넣고, 플레이스 [대표 키워드 5개]를 먼저 채워 보세요. 당근 비즈프로필에는 주말 갓 나온 빵 시간표를 소식으로 올리면 반경 2km 이웃에게 바로 노출돼요." },
  { q: "리뷰 답글은 어떤 말투로 쓰면 좋아요?", a: "손님이 쓴 구체적인 단어를 그대로 인용해 주세요. '소금빵 바삭함'을 칭찬했다면 \"소금빵의 바삭함을 그대로 느끼셨다니 기뻐요\"처럼 한 문장 인용 + 재방문 시간 안내로 짧게 답하면 좋아요." },
];
