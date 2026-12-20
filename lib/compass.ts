import { STORAGE_KEYS } from "@/lib/brand";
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
  /** 1순위 주력 채널 (4대 채널 key) */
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
      "첫 장·첫 줄이 스크롤을 멈추게 하는 인스타그램이 1순위예요. 프로필 바이오 첫 줄에 '누구를 위한 곳'을, 첫 게시물에 대표 비주얼을 두고 해시태그 8~10개와 카드뉴스 200종 템플릿으로 주 2~3회 발행하세요.",
    checklist: [
      "인스타그램 바이오 첫 줄에 '누구를 위한 곳' 넣기",
      "카드뉴스 200종 템플릿으로 감성 피드 주 2~3회 발행",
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

/** 예전 이름 유지: 4방향 고객 나침반 기본 4칸 */
export const COMPASS_POINTS: Record<CompassKey, CompassPoint> = Object.fromEntries(
  (Object.keys(COMPASS_SECTORS) as CompassSectorKey[]).map((k) => {
    const s = COMPASS_SECTORS[k];
    const point: CompassPoint = {
      scope: s.scope,
      style: s.style,
      angle: s.center,
      bearing: `${s.center}° ${s.shortLabel}`,
      label: s.label,
      shortLabel: s.shortLabel,
      summary: s.summary,
      channels: s.channels,
      kitChannels: s.kitChannels,
      studioChannels: s.studioChannels,
      primaryKey: s.primaryKey,
      primaryChannel: s.primaryChannel,
      prescription: s.prescription,
      sector: s.key,
    };
    return [k, point];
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

/** 0~360 각도 → 사분면(섹터) 키. 0°=위(실력·검증), 시계 방향. */
export function sectorForAngle(angle: number): CompassSectorKey {
  const a = ((angle % 360) + 360) % 360;
  if (a >= 270) return "local-proof";
  if (a < 90) return "national-proof";
  if (a < 180) return "national-mood";
  return "local-mood";
}

/** 각도(0~360)로 나침반 위치·1순위 채널·처방을 만듭니다. */
export function compassPointAtAngle(angle: number): CompassPoint {
  const a = Math.round(((angle % 360) + 360) % 360);
  const sector = COMPASS_SECTORS[sectorForAngle(a)];
  // 같은 사분면 안에서도 각도만큼 세부 위치를 그대로 보여 줍니다(예: 318°).
  const bearing = `${a}° ${sector.shortLabel}`;
  return {
    scope: sector.scope,
    style: sector.style,
    angle: a,
    bearing,
    label: sector.label,
    shortLabel: sector.shortLabel,
    summary: sector.summary,
    channels: sector.channels,
    kitChannels: sector.kitChannels,
    studioChannels: sector.studioChannels,
    primaryKey: sector.primaryKey,
    primaryChannel: sector.primaryChannel,
    prescription: sector.prescription,
    sector: sector.key,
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
 * 고객 진단 답변(업종·유입·강점) + 10문항 점수(0~10)로 나침반 세부 각도(0~360°)를 계산합니다.
 * - 가로(동네↔온라인): 유입 방식이 기준, Q8(문의 동선)·Q10(온라인 문의 성과)과 Q2(지역 검색 노출)가 미세 조정
 * - 세로(실력·검증↔분위기·감성): 강점 방식이 기준, Q5·Q6·Q9(근거·숫자)와 Q3·Q4(첫인상·소개글)가 미세 조정
 */
export function resolveCompassAngle(
  profile: CheckupProfileAnswers | null | undefined,
  scores?: Partial<CheckupScores> | null,
): number {
  const flow = CHECKUP_INFLOWS.find((f) => f.key === profile?.inflowType);
  const strength = CHECKUP_STRENGTHS.find((s) => s.key === profile?.strengthType);
  const sc = scores ?? {};

  // 가로축: +1 = 온라인 확장, -1 = 동네 상권
  let x: number;
  if (flow) x = flow.scope === "national" ? 1 : -1;
  else if (profile?.industry === "교육·컨설팅") x = 0.5;
  else x = -0.6;

  // 세로축: +1 = 실력·검증, -1 = 분위기·감성
  let y: number;
  if (strength?.style) {
    y = strength.style === "proof" ? 1 : -1;
  } else {
    const proofScore = clampNum(sc.q5, 5) + clampNum(sc.q6, 5) + clampNum(sc.q9, 5);
    const moodScore = clampNum(sc.q3, 5) + clampNum(sc.q4, 5);
    y = proofScore / 30 >= moodScore / 20 ? 1 : -1;
  }

  // 점수에 따른 미세 조정(±0.45) — 답만 같아도 점수에 따라 각도가 달라집니다.
  const onlinePull =
    (clampNum(sc.q8, 5) + clampNum(sc.q10, 5)) / 20 - clampNum(sc.q2, 5) / 10; // -1..1
  const proofPull =
    (clampNum(sc.q5, 5) + clampNum(sc.q6, 5) + clampNum(sc.q9, 5)) / 30 -
    (clampNum(sc.q3, 5) + clampNum(sc.q4, 5)) / 20; // -1..1
  x += onlinePull * 0.45;
  y += proofPull * 0.45;

  // 0에 가까우면 방향이 흔들리므로 최소 크기를 보장
  if (Math.hypot(x, y) < 0.25) {
    x = x < 0 ? -0.4 : 0.4;
    y = y < 0 ? -0.4 : 0.4;
  }
  const deg = (Math.atan2(x, y) * 180) / Math.PI;
  return Math.round((deg + 360) % 360);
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
  return [
    `업종 ${profile?.industry || "선택 안 함"}`,
    `유입 ${flow?.label ?? "선택 안 함"}`,
    `강점 ${strength?.label ?? "선택 안 함"}`,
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
