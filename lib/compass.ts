import { STORAGE_KEYS } from "@/lib/brand";
import type {
  CheckupProfileAnswers,
  CheckupScores,
  CompassPoint,
  CompassScope,
  CompassStyle,
  SavedCompass,
} from "@/types";

// 4방향 고객 나침반 (밀착 채널 매트릭스)
// 가로축: 동네 상권 ↔ 온라인 확장 / 세로축: 실력·검증 ↔ 분위기·감성
// 방위 각도는 0°(위) 기준 시계 방향: 315° 동네×실력 · 45° 온라인×실력 · 225° 동네×감성 · 135° 온라인×감성

type CompassKey = `${CompassScope}-${CompassStyle}`;

export const COMPASS_POINTS: Record<CompassKey, CompassPoint> = {
  "local-proof": {
    scope: "local",
    style: "proof",
    angle: 315,
    bearing: "315° 동네×실력",
    label: "동네 + 실력검증형",
    shortLabel: "동네×실력",
    summary: "근처 손님이 후기·전문성을 보고 고르는 가게",
    channels: ["네이버 플레이스", "당근 비즈프로필"],
    kitChannels: ["place", "daangn"],
    studioChannels: ["place", "daangn"],
  },
  "national-proof": {
    scope: "national",
    style: "proof",
    angle: 45,
    bearing: "45° 온라인×실력",
    label: "전국 + 실력검증형",
    shortLabel: "온라인×실력",
    summary: "멀리서도 실력·결과를 확인하고 찾아오는 업",
    channels: ["네이버 블로그", "인스타그램"],
    kitChannels: ["instagram", "place"],
    studioChannels: ["blog", "instagram"],
  },
  "local-mood": {
    scope: "local",
    style: "mood",
    angle: 225,
    bearing: "225° 동네×감성",
    label: "동네 + 분위기감성형",
    shortLabel: "동네×감성",
    summary: "근처 손님이 사진·분위기를 보고 들르는 가게",
    channels: ["인스타그램", "네이버 플레이스"],
    kitChannels: ["instagram", "place"],
    studioChannels: ["instagram", "place"],
  },
  "national-mood": {
    scope: "national",
    style: "mood",
    angle: 135,
    bearing: "135° 온라인×감성",
    label: "전국 + 분위기감성형",
    shortLabel: "온라인×감성",
    summary: "취향과 감성으로 전국에서 찾는 브랜드",
    channels: ["인스타그램", "스레드"],
    kitChannels: ["instagram", "place"],
    studioChannels: ["instagram", "threads"],
  },
};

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

/** 업종·유입 방식·강점 응답(+점수)으로 4방향 고객 나침반 위치를 정합니다. */
export function resolveCompassFromAnswers(
  profile: CheckupProfileAnswers | null | undefined,
  scores?: Partial<CheckupScores> | null,
): CompassPoint {
  const flow = CHECKUP_INFLOWS.find((f) => f.key === profile?.inflowType);
  const strength = CHECKUP_STRENGTHS.find((s) => s.key === profile?.strengthType);

  const scope: CompassScope =
    flow?.scope ?? (profile?.industry === "교육·컨설팅" ? "national" : "local");

  let style: CompassStyle;
  if (strength?.style) {
    style = strength.style;
  } else {
    // 답을 고르지 않았거나 '모르겠어요'면 점수로 추정(후기·차별 기준 vs 첫 3초·소개글)
    const proofScore = (scores?.q5 ?? 0) + (scores?.q6 ?? 0);
    const moodScore = (scores?.q3 ?? 0) + (scores?.q4 ?? 0);
    style = proofScore >= moodScore ? "proof" : "mood";
  }
  return compassPoint(scope, style);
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
    if (
      (o.scope !== "local" && o.scope !== "national") ||
      (o.style !== "proof" && o.style !== "mood")
    ) {
      return null;
    }
    const base = compassPoint(o.scope, o.style);
    return {
      ...base,
      source: o.source === "matrix" ? "matrix" : "checkup",
      savedAt: typeof o.savedAt === "string" ? o.savedAt : "",
    };
  } catch {
    return null;
  }
}
