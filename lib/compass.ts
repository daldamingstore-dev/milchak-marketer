import { STORAGE_KEYS } from "@/lib/brand";
import { dnaAngle } from "@/lib/dna";
import type {
  CheckupProfileAnswers,
  CheckupScores,
  CompassPoint,
  CompassScope,
  CompassStyle,
  KitChannelKey,
  PostChannel,
  SavedCompass,
} from "@/types";

// 동그란 원형 고객 나침반 (밀착 채널 매트릭스)
// 가로축: 왼쪽 = 동네 상권 ↔ 오른쪽 = 온라인 확장
// 세로축: 위 = 실력·검증 ↔ 아래 = 분위기·감성
// 각도는 0°(위=실력·검증) 기준 시계 방향:
//   315°(NW) 동네×실력 · 45°(NE) 온라인×실력 · 135°(SE) 온라인×감성 · 225°(SW) 동네×감성
// 고객 진단 답변·점수에 따라 0~360° 사이 세부 각도가 동적으로 계산되고,
// 그 각도에 맞는 1순위 주력 채널과 마케팅 처방이 바로 연동됩니다.

export type CompassSectorKey = "local-proof" | "national-proof" | "local-mood" | "national-mood";
type CompassKey = CompassSectorKey;

export interface CompassSectorInfo {
  key: CompassSectorKey;
  /** 대표 각도(사분면 가운데) */
  center: number;
  scope: CompassScope;
  style: CompassStyle;
  label: string;
  shortLabel: string;
  summary: string;
  /** 1순위 주력 채널 (채널 최적화 key) */
  primaryKey: KitChannelKey;
  primaryChannel: string;
  channels: [string, string];
  kitChannels: [KitChannelKey, KitChannelKey];
  studioChannels: [PostChannel, PostChannel];
  /** 이 각도에 맞는 맞춤 마케팅 처방 */
  prescription: string;
  /** 처방 포인트 3줄 */
  checklist: string[];
}

export const COMPASS_SECTORS: Record<CompassSectorKey, CompassSectorInfo> = {
  "local-proof": {
    key: "local-proof",
    center: 315,
    scope: "local",
    style: "proof",
    label: "동네 + 실력검증형",
    shortLabel: "동네×실력",
    summary: "근처 손님이 후기·전문성을 보고 고르는 가게",
    primaryKey: "place",
    primaryChannel: "네이버 플레이스",
    channels: ["네이버 플레이스", "당근 비즈프로필"],
    kitChannels: ["place", "daangn"],
    studioChannels: ["place", "daangn"],
    prescription:
      "반경 2km 검색 고객이 가장 먼저 보는 네이버 플레이스부터 여세요. 소개글 첫 문장에 '지역+업종+대표 상품'을 넣고, 대표 키워드 5개와 예약 안내를 같은 말로 맞추면 동네 검색 유입이 바로 늘어요.",
    checklist: [
      "네이버 플레이스 소개글 첫 문장에 지역·업종·대표 상품 넣기",
      "대표 키워드 5개를 지역명+상품 조합으로 채우기",
      "후기·숫자 근거를 소식글에 사진과 함께 올리기",
    ],
  },
  "national-proof": {
    key: "national-proof",
    center: 45,
    scope: "national",
    style: "proof",
    label: "온라인 + 실력검증형",
    shortLabel: "온라인×실력",
    summary: "멀리서도 실력·결과를 확인하고 찾아오는 업",
    primaryKey: "google",
    primaryChannel: "구글 비즈니스 프로필",
    channels: ["구글 비즈니스 프로필", "인스타그램"],
    kitChannels: ["google", "instagram"],
    studioChannels: ["blog", "instagram"],
    prescription:
      "지도·AI 검색에서 '지역+업종'을 묻는 손님이 먼저 보는 구글 비즈니스 프로필을 채우세요. 업체 설명에 숫자로 된 실적·후기 근거를 넣고 새 소식을 월 1~2회 올리면 검색 노출과 신뢰가 함께 올라가요.",
    checklist: [
      "구글 비즈니스 프로필 업체 설명에 실적·후기 숫자 넣기",
      "영업시간·주차·예약 방법을 빠짐없이 적기",
      "블로그 후기·사례 글을 검색 키워드와 함께 주 1회 발행",
    ],
  },
  "local-mood": {
    key: "local-mood",
    center: 225,
    scope: "local",
    style: "mood",
    label: "동네 + 분위기감성형",
    shortLabel: "동네×감성",
    summary: "근처 손님이 사진·분위기를 보고 들르는 가게",
    primaryKey: "daangn",
    primaryChannel: "당근 비즈프로필",
    channels: ["당근 비즈프로필", "인스타그램"],
    kitChannels: ["daangn", "instagram"],
    studioChannels: ["instagram", "place"],
    prescription:
      "반경 2km 이웃에게 사진과 소식이 먼저 닿는 당근 비즈프로필이 1순위예요. 한 줄 소개에 동네 이름과 가게 이름을 넣고, 주 1회 소식글에 단골 혜택·예약 방법을 사진과 함께 올리세요.",
    checklist: [
      "당근 비즈프로필 한 줄 소개에 동네 이름+가게 이름 넣기",
      "주 1회 소식글에 사진과 단골 혜택 올리기",
      "인스타그램 첫 장은 분위기 사진, 캡션 첫 줄은 후킹으로",
    ],
  },
  "national-mood": {
    key: "national-mood",
    center: 135,
    scope: "national",
    style: "mood",
    label: "온라인 + 분위기감성형",
    shortLabel: "온라인×감성",
    summary: "취향과 감성으로 전국에서 찾는 브랜드",
    primaryKey: "instagram",
    primaryChannel: "인스타그램",
    channels: ["인스타그램", "구글 비즈니스 프로필"],
    kitChannels: ["instagram", "google"],
    studioChannels: ["instagram", "blog"],
    prescription:
      "첫 장·첫 줄이 스크롤을 멈추게 하는 인스타그램이 1순위예요. 프로필 바이오 첫 줄에 '누구를 위한 곳'을, 첫 게시물에 대표 비주얼을 두고 해시태그 8~10개와 카드뉴스 500종 템플릿으로 주 2~3회 발행하세요.",
    checklist: [
      "인스타그램 바이오 첫 줄에 '누구를 위한 곳' 넣기",
      "카드뉴스 500종 템플릿으로 감성 피드 주 2~3회 발행",
      "해시태그는 지역·업종·타깃을 섞어 8~10개",
    ],
  },
};

export const COMPASS_SECTOR_ORDER: CompassSectorKey[] = [
  "local-proof",
  "national-proof",
  "local-mood",
  "national-mood",
];

// ── 8구역 정밀 처방 (사분면을 스코프 축/스타일 축으로 반씩 나눈 8칸) ─────────
// 같은 사분면 안에서도 세로축(실력·감성) 비중이 높은 각도와 가로축(동네·온라인) 비중이
// 높은 각도는 1·2순위 주력 채널과 처방이 달라집니다. (정확히 대각선 45°/135°/225°/315°
// 부근은 각 사분면의 기본 처방을 그대로 씁니다.)

export interface CompassZoneDetail {
  /** 어느 축이 더 무거운 구역인지 설명하는 이름 */
  zoneLabel: string;
  channels: [string, string];
  kitChannels: [KitChannelKey, KitChannelKey];
  studioChannels: [PostChannel, PostChannel];
  prescription: string;
  /** 결과 카드에 보여 주는 핵심 실행 액션 2~3줄(짧은 불릿) */
  actions: string[];
}

const COMPASS_ZONES: Record<string, CompassZoneDetail> = {
  "local-proof-scope": {
    zoneLabel: "동네 상권 중심 · 실력·검증 보강",
    channels: ["네이버 플레이스", "당근 비즈프로필"],
    kitChannels: ["place", "daangn"],
    studioChannels: ["place", "daangn"],
    prescription:
      "동네 상권 노출이 먼저인 구간이에요. 네이버 플레이스 첫 문장에 '지역+업종+대표 상품'을 넣고 대표 키워드 5개를 채운 뒤, 당근 비즈프로필 소식글로 반경 2km 이웃에게 단골 혜택을 매주 알리세요. 두 채널 소개글에 후기·실적 숫자를 같은 표현으로 넣으면 실력·검증 신뢰도 함께 올라갑니다.",
    actions: [
      "플레이스 첫 문장에 지역+업종+대표 상품",
      "대표 키워드 5개 빈칸 없이 채우기",
      "당근 소식으로 단골 혜택 주 1회 알리기",
    ],
  },
  "local-proof-style": {
    zoneLabel: "실력·검증 중심 · 동네 상권 밀착",
    channels: ["네이버 플레이스", "구글 비즈니스 프로필"],
    kitChannels: ["place", "google"],
    studioChannels: ["place", "blog"],
    prescription:
      "실력·검증이 먼저 보여야 손님이 움직이는 구간이에요. 네이버 플레이스와 구글 비즈니스 프로필에 연차·건수·후기 숫자처럼 같은 근거를 나란히 넣고, 블로그 후기·사례 글을 주 1회 발행해 검색에서 다시 만나게 하세요. 당근 소식글은 단골 재방문 안내용으로 가볍게 쓰세요.",
    actions: [
      "플레이스·구글에 연차·건수·후기 숫자",
      "블로그 후기·사례 글 주 1회 발행",
      "당근 소식은 단골 재방문 안내용으로",
    ],
  },
  "national-proof-style": {
    zoneLabel: "실력·검증 중심 · 온라인 확장",
    channels: ["구글 비즈니스 프로필", "인스타그램"],
    kitChannels: ["google", "instagram"],
    studioChannels: ["blog", "instagram"],
    prescription:
      "실력·검증을 무기로 온라인에서 찾게 하는 구간이에요. 구글 비즈니스 프로필 업체 설명에 실적·후기 숫자를 넣어 지도·AI 검색에서 먼저 잡히게 하고, 인스타그램 프로필 첫 줄에 '누구에게 뭘 잘하는지'를 3초 안에 보여 주세요. 블로그 사례 글로 검색 신뢰를 쌓으면 문의 전환이 빨라집니다.",
    actions: [
      "구글 업체 설명에 실적·후기 숫자 넣기",
      "인스타 첫 줄에 누구·무엇 3초 소개",
      "블로그 사례 글로 검색 신뢰 쌓기",
    ],
  },
  "national-proof-scope": {
    zoneLabel: "온라인 확장 중심 · 실력·검증 보강",
    channels: ["인스타그램", "구글 비즈니스 프로필"],
    kitChannels: ["instagram", "google"],
    studioChannels: ["instagram", "blog"],
    prescription:
      "온라인 확장 속도가 중요한 구간이에요. 인스타그램 릴스·카드뉴스로 도달을 넓히면서 프로필 바이오와 고정 게시물에 실적·후기 숫자를 박아 신뢰를 같이 올리세요. 구글 비즈니스 프로필 새 소식과 블로그 후기 글이 검색에서 받쳐 주면 문의가 끊기지 않습니다.",
    actions: [
      "인스타 릴스·카드뉴스로 도달 넓히기",
      "바이오·고정 게시물에 실적·후기 숫자",
      "구글 새 소식·블로그 후기 주 1회",
    ],
  },
  "national-mood-scope": {
    zoneLabel: "온라인 확장 중심 · 분위기·감성",
    channels: ["인스타그램", "구글 비즈니스 프로필"],
    kitChannels: ["instagram", "google"],
    studioChannels: ["instagram", "blog"],
    prescription:
      "온라인 확장을 감성·비주얼로 밀어붙이는 구간이에요. 인스타그램 첫 장·첫 줄을 시선을 붙잡는 장면으로 만들고 해시태그 8~10개로 도달을 넓히세요. 구글 비즈니스 프로필 사진·소개를 같은 톤으로 맞추면 '어디서 파는지' 검색하는 손님이 바로 찾습니다.",
    actions: [
      "인스타 첫 장·첫 줄로 시선 붙잡기",
      "해시태그 8~10개로 도달 넓히기",
      "구글 사진·소개를 같은 톤으로 맞추기",
    ],
  },
  "national-mood-style": {
    zoneLabel: "분위기·감성 중심 · 온라인 확장",
    channels: ["인스타그램", "네이버 플레이스"],
    kitChannels: ["instagram", "place"],
    studioChannels: ["instagram", "place"],
    prescription:
      "감성·분위기가 선택 이유인 구간이에요. 인스타그램 피드를 한 가지 무드로 통일하고 주 2~3회 발행하며, 첫 장은 분위기 사진·첫 줄은 공감 문장으로 시작하세요. 매장·상품이 있다면 네이버 플레이스 사진과 소식도 같은 무드로 맞춰 '저장'하게 만들면 재방문과 저장이 함께 늘어요.",
    actions: [
      "인스타 피드를 한 가지 무드로 통일",
      "첫 장 분위기 사진·첫 줄 공감 문장",
      "플레이스 사진·소식도 같은 무드로",
    ],
  },
  "local-mood-style": {
    zoneLabel: "분위기·감성 중심 · 동네 상권",
    channels: ["인스타그램", "당근 비즈프로필"],
    kitChannels: ["instagram", "daangn"],
    studioChannels: ["instagram", "daangn"],
    prescription:
      "근처 손님이 사진과 분위기로 고르는 구간이에요. 인스타그램 첫 장은 분위기 사진, 캡션 첫 줄은 후킹 문장으로 올리고 해시태그에 동네 이름을 넣으세요. 당근 비즈프로필 소식글에는 같은 사진과 단골 혜택·예약 방법을 함께 올리면 동네 재방문이 붙습니다.",
    actions: [
      "인스타 첫 장 분위기 사진·후킹 첫 줄",
      "해시태그에 동네 이름 꼭 넣기",
      "당근 소식에 같은 사진·단골 혜택",
    ],
  },
  "local-mood-scope": {
    zoneLabel: "동네 상권 중심 · 분위기·감성 보강",
    channels: ["당근 비즈프로필", "인스타그램"],
    kitChannels: ["daangn", "instagram"],
    studioChannels: ["daangn", "instagram"],
    prescription:
      "동네 이웃에게 먼저 닿는 구간이에요. 당근 비즈프로필 한 줄 소개에 동네 이름과 가게 이름을 넣고 주 1회 소식글로 단골 혜택을 알리세요. 인스타그램에는 같은 분위기 사진을 모아 두고 동네 해시태그를 섞으면 '동네 맛집·가게'로 검색될 때 함께 보입니다.",
    actions: [
      "당근 한 줄 소개에 동네+가게 이름",
      "주 1회 소식으로 단골 혜택 알리기",
      "인스타에 동네 해시태그 섞기",
    ],
  },
};

/** 0~359로 정규화한 정수 각도 */
export function normalizeCompassAngle(angle: number): number {
  if (!Number.isFinite(angle)) return 315;
  return ((Math.round(angle) % 360) + 360) % 360;
}

export interface CompassDetail {
  zone: string;
  zoneLabel: string;
  channels: [string, string];
  kitChannels: [KitChannelKey, KitChannelKey];
  studioChannels: [PostChannel, PostChannel];
  primaryKey: KitChannelKey;
  primaryChannel: string;
  prescription: string;
  /** 결과 카드용 핵심 실행 액션 2~3줄 */
  actions: string[];
  axisShare: { scope: number; style: number };
}

/**
 * 각도(0~359°) 하나로 세부 구역·1·2순위 채널·처방을 계산합니다.
 * - x = sin(각도) → + 온라인 확장 / - 동네 상권
 * - y = cos(각도) → + 실력·검증 / - 분위기·감성
 * - |x|와 |y| 중 큰 쪽이 그 각도의 무게중심(가로 스코프 축 vs 세로 스타일 축)
 */
export function compassDetailAtAngle(angle: number): CompassDetail {
  const a = normalizeCompassAngle(angle);
  const rad = (a * Math.PI) / 180;
  const x = Math.sin(rad);
  const y = Math.cos(rad);
  const sectorKey = sectorForAngle(a);
  const sector = COMPASS_SECTORS[sectorKey];
  const w = Math.abs(x);
  const h = Math.abs(y);
  const scopeShare = Math.round((w / (w + h)) * 100);
  const styleShare = 100 - scopeShare;
  const scopeWord = x >= 0 ? "온라인 확장" : "동네 상권";
  const styleWord = y >= 0 ? "실력·검증" : "분위기·감성";
  // 정확히 대각선(45°·135°·225°·315°) 부근은 사분면 기본 처방
  const dominant = Math.abs(w - h) < 0.03 ? null : w > h ? "scope" : "style";
  const zone = dominant ? COMPASS_ZONES[`${sectorKey}-${dominant}`] : null;
  const channels = zone?.channels ?? sector.channels;
  const kitChannels = zone?.kitChannels ?? sector.kitChannels;
  const studioChannels = zone?.studioChannels ?? sector.studioChannels;
  const zoneLabel = zone?.zoneLabel ?? `${sector.shortLabel} 중심`;
  let note: string;
  if (styleShare >= 78) {
    note = `${styleWord} 쪽으로 무게가 실려 있어요. 첫 줄·첫 장에서 강점을 바로 보여 주세요.`;
  } else if (scopeShare >= 78) {
    note = `${scopeWord} 쪽으로 무게가 실려 있어요. 가게를 찾는 범위를 넓히는 채널에 시간을 더 쓰세요.`;
  } else if (Math.abs(scopeShare - 50) <= 6) {
    note = "가로·세로 축이 거의 균형이에요. 소개글과 피드에서 범위와 강점을 함께 보여 주면 좋아요.";
  } else {
    note = `두 축을 고루 보여 주되, 조금 더 무거운 ${scopeShare >= styleShare ? scopeWord : styleWord} 쪽 문장을 앞에 두세요.`;
  }
  const basePrescription = zone?.prescription ?? sector.prescription;
  return {
    zone: `${sectorKey}-${dominant ?? "center"}`,
    zoneLabel,
    channels,
    kitChannels,
    studioChannels,
    primaryKey: kitChannels[0],
    primaryChannel: channels[0],
    prescription: `${basePrescription} 지금 각도(${a}°)는 ${scopeWord} ${scopeShare}% · ${styleWord} ${styleShare}% 비율이에요. ${note}`,
    actions: zone?.actions ?? sector.checklist,
    axisShare: { scope: scopeShare, style: styleShare },
  };
}

/** 예전 이름 유지: 4방향 고객 나침반 기본 4칸 (각 사분면 중심 각도의 정밀 처방 포함) */
export const COMPASS_POINTS: Record<CompassKey, CompassPoint> = Object.fromEntries(
  (Object.keys(COMPASS_SECTORS) as CompassSectorKey[]).map((k) => {
    const s = COMPASS_SECTORS[k];
    return [k, compassPointAtAngle(s.center)];
  }),
) as Record<CompassKey, CompassPoint>;

/** 2×2 배치 순서: 위 = 실력·검증, 아래 = 분위기·감성 / 왼쪽 = 동네, 오른쪽 = 온라인 */
export const COMPASS_ORDER: { scope: CompassScope; style: CompassStyle }[] = [
  { scope: "local", style: "proof" },
  { scope: "national", style: "proof" },
  { scope: "local", style: "mood" },
  { scope: "national", style: "mood" },
];

export function compassPoint(scope: CompassScope, style: CompassStyle): CompassPoint {
  return COMPASS_POINTS[`${scope}-${style}`];
}

export function compassKeyOf(scope: CompassScope, style: CompassStyle): CompassKey {
  return `${scope}-${style}`;
}

/** 0~359 각도 → 사분면(섹터) 키. 0°=위(실력·검증), 시계 방향. */
export function sectorForAngle(angle: number): CompassSectorKey {
  const a = normalizeCompassAngle(angle);
  if (a >= 270) return "local-proof";
  if (a < 90) return "national-proof";
  if (a < 180) return "national-mood";
  return "local-mood";
}

/** 각도(0~359)로 나침반 위치·세부 구역·1순위 채널·처방을 만듭니다. */
export function compassPointAtAngle(angle: number): CompassPoint {
  const a = normalizeCompassAngle(angle);
  const sector = COMPASS_SECTORS[sectorForAngle(a)];
  const detail = compassDetailAtAngle(a);
  return {
    scope: sector.scope,
    style: sector.style,
    angle: a,
    bearing: `${a}° ${sector.shortLabel}`,
    label: sector.label,
    shortLabel: sector.shortLabel,
    summary: sector.summary,
    channels: detail.channels,
    kitChannels: detail.kitChannels,
    studioChannels: detail.studioChannels,
    primaryKey: detail.primaryKey,
    primaryChannel: detail.primaryChannel,
    prescription: detail.prescription,
    sector: sector.key,
    zone: detail.zone,
    zoneLabel: detail.zoneLabel,
    axisShare: detail.axisShare,
    actions: detail.actions,
  };
}

/** 섹터 키로 나침반 위치(대표 각도) */
export function compassPointBySector(sector: CompassSectorKey): CompassPoint {
  return compassPointAtAngle(COMPASS_SECTORS[sector].center);
}

export function sectorInfoFor(point: Pick<CompassPoint, "angle" | "scope" | "style" | "sector">): CompassSectorInfo {
  const key =
    (point.sector as CompassSectorKey | undefined) ??
    sectorForAngle(typeof point.angle === "number" ? point.angle : compassPoint(point.scope, point.style).angle);
  return COMPASS_SECTORS[key] ?? COMPASS_SECTORS["local-proof"];
}

// ── 100점 정밀 진단의 '나침반 위치 찾기' 3칸 선택지 ─────────────────

export const CHECKUP_INDUSTRIES = [
  "외식업·카페",
  "의류·패션",
  "뷰티·네일·스튜디오",
  "교육·컨설팅",
  "기타",
];

export interface CheckupInflowChoice {
  key: string;
  label: string;
  hint: string;
  scope: CompassScope;
}

export const CHECKUP_INFLOWS: CheckupInflowChoice[] = [
  {
    key: "visit",
    label: "동네 매장 방문형",
    hint: "지나가다·지도 보고 매장에 들러요",
    scope: "local",
  },
  {
    key: "reserve",
    label: "예약·상담형",
    hint: "가까운 곳에서 예약하고 찾아와요",
    scope: "local",
  },
  {
    key: "online",
    label: "온라인 주문형",
    hint: "스마트스토어·DM으로 주문해요",
    scope: "national",
  },
  {
    key: "expand",
    label: "온라인·전국 확장형",
    hint: "인스타·블로그 보고 전국에서 문의해요",
    scope: "national",
  },
];

export interface CheckupStrengthChoice {
  key: string;
  label: string;
  hint: string;
  style: CompassStyle | "";
}

export const CHECKUP_STRENGTHS: CheckupStrengthChoice[] = [
  {
    key: "proof",
    label: "후기·경력·전문성·숫자",
    hint: "믿을 근거로 보여 줘요",
    style: "proof",
  },
  {
    key: "mood",
    label: "사진·분위기·무드·비주얼",
    hint: "감성과 비주얼로 보여 줘요",
    style: "mood",
  },
  {
    key: "unsure",
    label: "아직 잘 모르겠어요",
    hint: "점수로 자동 추정",
    style: "",
  },
];

const clampNum = (v: unknown, fallback: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(10, Math.max(0, n)) : fallback;
};

/**
 * 나침반 정밀 각도(0°~359° 연속)를 계산합니다.
 * 1) 비즈니스 DNA 8문항(1~5점)이 있으면 그 X/Y 좌표로 Math.atan2 정밀 계산 (최우선)
 * 2) 없으면 고객 진단 응답(유입·강점) + 10문항 점수(0~10)를 연속 X/Y 좌표로 환산
 *    - 가로 X: -1 동네 상권 ↔ +1 온라인 확장
 *    - 세로 Y: +1 실력·검증 ↔ -1 분위기·감성
 *    - 0° = 위(실력·검증), 시계 방향. 결과는 0~359 정수.
 */
export function resolveCompassAngle(
  profile: CheckupProfileAnswers | null | undefined,
  scores?: Partial<CheckupScores> | null,
): number {
  // 1) 비즈니스 DNA 8문항이 답해졌으면 그것으로 바로 계산
  const dna = dnaAngle(profile?.dna ?? null);
  if (dna !== null) return dna;

  const flow = CHECKUP_INFLOWS.find((f) => f.key === profile?.inflowType);
  const strength = CHECKUP_STRENGTHS.find((s) => s.key === profile?.strengthType);
  const sc = scores ?? {};
  const n = (v: unknown, fallback = 5) => clampNum(v, fallback);

  // 가로축 X: 유입 방식 기준 + 점수 미세 조정
  let x: number;
  if (flow?.key === "visit") x = -0.72;
  else if (flow?.key === "reserve") x = -0.55;
  else if (flow?.key === "online") x = 0.55;
  else if (flow?.key === "expand") x = 0.72;
  else if (profile?.industry === "교육·컨설팅") x = 0.35;
  else x = -0.45;
  const onlineFine =
    (n(sc.q8) + n(sc.q10)) / 20 - n(sc.q2) / 10; // -1..1
  x += onlineFine * 0.38;

  // 세로축 Y: 강점 방식 기준 + 점수 미세 조정
  const proofFine =
    (n(sc.q5) + n(sc.q6) + n(sc.q9)) / 30 - (n(sc.q3) + n(sc.q4)) / 20; // -1..1
  let y: number;
  if (strength?.style === "proof") y = 0.72 + proofFine * 0.38;
  else if (strength?.style === "mood") y = -0.72 + proofFine * 0.38;
  else y = (proofFine >= 0 ? 0.3 : -0.3) + proofFine * 0.55;

  if (Math.hypot(x, y) < 0.2) {
    x = x < 0 ? -0.35 : 0.35;
    y = y < 0 ? -0.35 : 0.35;
  }
  const deg = (Math.atan2(x, y) * 180) / Math.PI;
  return normalizeCompassAngle(deg);
}

/** 업종·유입 방식·강점 응답(+점수)으로 동그란 나침반 위치를 정합니다. */
export function resolveCompassFromAnswers(
  profile: CheckupProfileAnswers | null | undefined,
  scores?: Partial<CheckupScores> | null,
): CompassPoint {
  return compassPointAtAngle(resolveCompassAngle(profile, scores));
}

export function profileAnswersText(
  profile: CheckupProfileAnswers | null | undefined,
): string {
  const flow = CHECKUP_INFLOWS.find((f) => f.key === profile?.inflowType);
  const strength = CHECKUP_STRENGTHS.find((s) => s.key === profile?.strengthType);
  const hasDna = !!profile?.dna && Object.values(profile.dna).some((v) => v !== 3);
  const hasLean = !!profile?.leanCanvas && Object.values(profile.leanCanvas).some((a) => a?.choice || a?.custom);
  return [
    `업종 ${profile?.industry || "선택 안 함"}`,
    `유입 ${flow?.label ?? "선택 안 함"}`,
    `강점 ${strength?.label ?? "선택 안 함"}`,
    ...(hasDna ? ["비즈니스 DNA 16문항 반영"] : []),
    ...(hasLean ? ["비즈니스 캔버스 반영"] : []),
  ].join(" · ");
}

// ── 저장소(localStorage) — 채널 최적화·콘텐츠 스튜디오와 연결 ──────

export function toSavedCompass(
  point: CompassPoint,
  source: "checkup" | "matrix",
): SavedCompass {
  return { ...point, source, savedAt: new Date().toISOString() };
}

/** 브라우저에서만 호출하세요. */
export function saveCompass(point: CompassPoint, source: "checkup" | "matrix"): SavedCompass | null {
  const saved = toSavedCompass(point, source);
  try {
    localStorage.setItem(STORAGE_KEYS.compass, JSON.stringify(saved));
    return saved;
  } catch {
    return null;
  }
}

/** 브라우저에서만 호출하세요. 저장된 나침반 위치를 읽습니다(없으면 null). */
export function readSavedCompass(): SavedCompass | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.compass);
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<SavedCompass> | null;
    if (!o) return null;
    const angleOk = typeof o.angle === "number" && Number.isFinite(o.angle);
    if (!angleOk && (o.scope !== "local" && o.scope !== "national")) return null;
    if (o.style !== "proof" && o.style !== "mood") return null;
    const base = angleOk
      ? compassPointAtAngle(o.angle as number)
      : compassPoint(o.scope as CompassScope, o.style as CompassStyle);
    return {
      ...base,
      source: o.source === "matrix" ? "matrix" : "checkup",
      savedAt: typeof o.savedAt === "string" ? o.savedAt : "",
    };
  } catch {
    return null;
  }
}
