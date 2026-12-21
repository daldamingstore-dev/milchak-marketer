import { COMPASS_SECTORS, normalizeCompassAngle, sectorForAngle, type CompassSectorKey } from "@/lib/compass";
import { dnaTypeForAngle } from "@/lib/dna";
import type { CompassPoint } from "@/types";

// 밀착 나침반 0°~359° 각도 해석 안내 (순수 함수·상수)
// - 각도는 0°(위=실력·검증) 기준 시계 방향:
//   0° 실력·검증 정점 · 90° 온라인 확장 정점 · 180° 분위기·감성 정점 · 270° 동네 상권 정점
// - 45° 간격 8방위로 "왜 이 각도가 나왔는지 / 지금 내 가게의 위치 / 다음 방향"을 쉬운 말로 풀어 줍니다.

export interface CompassAxisLegend {
  angle: number;
  label: string;
  emoji: string;
  desc: string;
}

export const COMPASS_AXES: CompassAxisLegend[] = [
  { angle: 0, label: "실력·검증", emoji: "🛠️", desc: "후기·경력·실적·전문성으로 신뢰를 보여 주는 쪽" },
  { angle: 90, label: "온라인 확장", emoji: "🚀", desc: "검색·릴스·블로그로 멀리 있는 손님까지 닿는 쪽" },
  { angle: 180, label: "분위기·감성", emoji: "🎨", desc: "사진·공간·무드로 취향을 저격하는 쪽" },
  { angle: 270, label: "동네 상권", emoji: "🏘️", desc: "반경 2~3km 이웃 손님을 단골로 만드는 쪽" },
];

export interface CompassBand {
  key: string;
  /** 구간 중심 각도 (0 · 45 · 90 · ... · 315) */
  center: number;
  /** 예: 338°~22° */
  rangeLabel: string;
  emoji: string;
  /** 이 구간의 이름 */
  name: string;
  /** 한 줄 특징 */
  short: string;
  /** 왜 이런 각도가 나오나 — 이런 답이 많았다 */
  why: string;
  /** 지금 내 가게의 현재 위치 */
  now: string;
  /** 다음 방향 한 걸음 (다음 각도 구간) */
  next: string;
}

const BANDS_RAW: Omit<CompassBand, "rangeLabel">[] = [
  {
    key: "proof-peak",
    center: 0,
    emoji: "🛠️",
    name: "실력·검증 정점형",
    short: "결과와 경력으로 '여기가 진짜'라고 증명하는 자리예요.",
    why: "손님이 후기·경력·실적 같은 '실력 근거'를 보고 고른다는 답이 가장 컸어요. 동네·온라인 어느 쪽으로도 치우치지 않아 실력 자체가 중심에 선 각도예요.",
    now: "지금은 실력을 숫자와 후기로 보여 주는 일이 가장 큰 힘인 자리예요. 반면 새 손님에게 다가가는 통로(검색·콘텐츠)는 한 발 더 키워야 해요.",
    next: "다음 방향은 45°(온라인 × 실력)예요. 실력을 온라인 검색 자산으로 바꾸면 — 구글·블로그에 사례와 숫자를 정리하면 — 반경 밖 손님까지 찾아와요.",
  },
  {
    key: "online-proof",
    center: 45,
    emoji: "🏛️",
    name: "온라인 권위형",
    short: "실력을 검색·사례로 쌓아 멀리서도 찾아오게 하는 자리예요.",
    why: "동네 손님보다 온라인·전국 손님 비중이 높고(가로축), 손님이 실력·후기로 결정한다는 답(세로축)이 함께 컸어요.",
    now: "구글·블로그·플레이스에 숫자와 사례가 쌓이면 '검색에서 먼저 선택받는' 자리예요. 아직 감성·이야기는 덜 보여 주고 있어요.",
    next: "다음 방향은 90°(온라인 확장 정점)예요. 검색에서 쌓은 신뢰를 릴스·카드뉴스 같은 콘텐츠 도달로 넓혀 더 많은 사람에게 보여 주는 단계예요.",
  },
  {
    key: "online-peak",
    center: 90,
    emoji: "🚀",
    name: "온라인 확장 정점형",
    short: "검색·릴스·콘텐츠로 닿는 범위를 빠르게 넓히는 자리예요.",
    why: "온라인·전국 손님 비중이 가장 높고, 실력·분위기 어느 한쪽으로 치우치지 않아 '도달의 넓이'가 중심에 선 각도예요.",
    now: "새 손님에게 닿는 힘은 이미 커요. 콘텐츠 종류가 섞이거나 실적 숫자가 빠지면 '이 가게가 무엇을 잘하는 곳인지' 기억에 남기 어려워요.",
    next: "다음 방향은 135°(온라인 × 감성)예요. 같은 이야기에 취향·감성을 더하면 도달을 '저장·팔로우하는 팬'으로 바꿀 수 있어요.",
  },
  {
    key: "online-mood",
    center: 135,
    emoji: "🎨",
    name: "온라인 감성 팬덤형",
    short: "취향·무드·데이터로 전국에 팬을 만드는 자리예요.",
    why: "온라인·전국 손님 비중이 높은(가로축) 가운데, 손님이 사진·분위기·무드로 끌린다는 답(세로축)이 컸어요.",
    now: "사진과 무드로 시선을 붙잡는 힘이 커요. 가격·실적 같은 신뢰 근거를 한 줄 더하면 저장이 예약·구매로 이어져요.",
    next: "다음 방향은 180°(분위기·감성 정점)예요. 공간·상품 사진의 톤을 한 가지로 통일해 '어디서 사는지'를 기억하게 하는 브랜드 세계관 단계예요.",
  },
  {
    key: "mood-peak",
    center: 180,
    emoji: "🌙",
    name: "분위기·감성 정점형",
    short: "보는 순간 끌리는 세계관으로 기억되는 자리예요.",
    why: "손님이 사진·분위기·취향으로 고른다는 답이 가장 컸어요. 동네·온라인 어느 쪽에도 치우치지 않아 '브랜드 인상' 자체가 중심에 선 각도예요.",
    now: "브랜드 무드는 이미 분명해요. 다만 '왜 여기여야 하는지'(실력·후기)와 '어디서 만나는지'(동네 채널)를 함께 보여 주면 선택이 쉬워져요.",
    next: "다음 방향은 225°(동네 × 감성)예요. 같은 무드 사진을 당근·플레이스로 옮기면 반경 2km 이웃이 단골로 붙어요.",
  },
  {
    key: "local-mood",
    center: 225,
    emoji: "☕",
    name: "동네 감성형",
    short: "동네 이웃이 사진과 분위기만 보고 찾아오는 자리예요.",
    why: "동네 손님 비중이 높고(가로축), 손님이 사진·분위기·무드로 고른다는 답(세로축)이 컸어요.",
    now: "동네에서 사진 찍고 싶은 분위기를 이미 갖고 있어요. 동네 검색 키워드와 단골 소식이 꾸준해야 찾기 쉬워져요.",
    next: "다음 방향은 270°(동네 상권 정점)예요. 플레이스 키워드·당근 소식을 매주 챙겨 동네 검색에서 놓치지 않게 하는 단계예요.",
  },
  {
    key: "local-peak",
    center: 270,
    emoji: "🏘️",
    name: "동네 상권 정점형",
    short: "반경 3km 단골을 끈끈하게 지키는 동네 대표 자리예요.",
    why: "동네 손님 비중이 가장 높고, 실력·분위기 어느 한쪽에도 치우치지 않아 '동네 밀착'이 중심에 선 각도예요.",
    now: "동네 단골과 재방문 힘은 이미 탄탄해요. 새 손님에게 실력을 보여 주는 후기·실적 숫자가 약하면 성장이 멈출 수 있어요.",
    next: "다음 방향은 315°(동네 × 실력)예요. 플레이스 첫 문장과 후기 소식에 경력·실적 숫자를 더해 '실력 있는 동네 가게'로 한 단계 올라가는 단계예요.",
  },
  {
    key: "local-proof",
    center: 315,
    emoji: "🤝",
    name: "동네 실력 신뢰형",
    short: "이웃의 후기와 실력으로 신뢰를 쌓는 자리예요.",
    why: "동네 손님 비중이 높고(가로축), 손님이 후기·경력·실적 같은 '실력 근거'로 결정한다는 답(세로축)이 컸어요.",
    now: "동네에서 '믿고 가는 집'으로 자리 잡은 상태예요. 실력 근거를 먼저 보여 주는 만큼, 온라인에서 같은 근거를 검색으로 만나게 하면 좋아요.",
    next: "다음 방향은 0°(실력·검증 정점)예요. 경력·자격·실적을 소개글에 일관되게 두어 '한 우물의 장인'이라는 권위로 묶어 주세요.",
  },
];

function rangeLabelOf(center: number): string {
  const start = (((center - 22.5) % 360) + 360) % 360;
  const end = (((center + 22.5) % 360) + 360) % 360;
  return `${Math.round(start)}°~${Math.round(end)}°`;
}

export const COMPASS_BANDS: CompassBand[] = BANDS_RAW.map((b) => ({
  ...b,
  rangeLabel: rangeLabelOf(b.center),
}));

/** 0~359 각도 → 가장 가까운 45° 구간(0·45·…·315 중심) */
export function compassBandForAngle(angle: number): CompassBand {
  const a = normalizeCompassAngle(angle);
  const idx = Math.floor((((a + 22.5) % 360) + 360) % 360 / 45) % 8;
  return COMPASS_BANDS.find((b) => b.center === idx * 45) ?? COMPASS_BANDS[7];
}

export interface CompassExplanation {
  angle: number;
  bearing: string;
  band: CompassBand;
  bandIndex: number;
  quadrant: CompassSectorKey;
  quadrantLabel: string;
  quadrantSummary: string;
  scopeWord: string;
  styleWord: string;
  scopeShare: number;
  styleShare: number;
  dnaName: string;
  dnaEmoji: string;
  primaryChannel: string;
  secondChannel: string;
  /** 왜 이 각도가 나왔나요? */
  why: string;
  /** 지금 내 가게의 현재 위치 */
  now: string;
  /** 다음 방향 한 걸음 */
  next: string;
  nextAngle: number;
}

/** 밀착 나침반 각도(0°~359°)를 쉬운 말로 풀어 줍니다. */
export function explainCompassAngle(point: CompassPoint): CompassExplanation {
  const angle = normalizeCompassAngle(typeof point.angle === "number" ? point.angle : 315);
  const rad = (angle * Math.PI) / 180;
  const x = Math.sin(rad);
  const y = Math.cos(rad);
  const w = Math.abs(x);
  const h = Math.abs(y);
  const scopeShare = point.axisShare?.scope ?? Math.round((w / (w + h)) * 100);
  const styleShare = point.axisShare?.style ?? 100 - scopeShare;
  const scopeWord = x >= 0 ? "온라인 확장" : "동네 상권";
  const styleWord = y >= 0 ? "실력·검증" : "분위기·감성";
  const quadrant = sectorForAngle(angle);
  const sector = COMPASS_SECTORS[quadrant];
  const band = compassBandForAngle(angle);
  const bandIndex = COMPASS_BANDS.findIndex((b) => b.key === band.key);
  const dna = dnaTypeForAngle(angle);
  const primaryChannel = point.primaryChannel ?? sector.primaryChannel;
  const secondChannel = point.channels?.[1] ?? sector.channels[1];

  return {
    angle,
    bearing: point.bearing ?? `${angle}° ${sector.shortLabel}`,
    band,
    bandIndex,
    quadrant,
    quadrantLabel: sector.label,
    quadrantSummary: sector.summary,
    scopeWord,
    styleWord,
    scopeShare,
    styleShare,
    dnaName: dna.name,
    dnaEmoji: dna.emoji,
    primaryChannel,
    secondChannel,
    why: `가로축(동네 ↔ 온라인)은 ${scopeWord} 쪽으로 ${scopeShare}%, 세로축(실력·검증 ↔ 분위기·감성)은 ${styleWord} 쪽으로 ${styleShare}% 기울어서 ${angle}°가 나왔어요. ${band.why}`,
    now: `${band.now} 지금 ${sector.label}(${sector.summary})에 1순위 주력 채널은 ${primaryChannel}, 2순위는 ${secondChannel}예요.`,
    next: band.next,
    nextAngle: (band.center + 45) % 360,
  };
}
