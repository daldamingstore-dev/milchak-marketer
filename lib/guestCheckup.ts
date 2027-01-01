import {
  CHECKUP_QUESTIONS,
  areaScores,
  buildCheckup,
  normalizeCheckupProfile,
  normalizeScores,
} from "@/lib/checkup";
import {
  CHECKUP_INFLOWS,
  CHECKUP_STRENGTHS,
  COMPASS_SECTORS,
  compassPointAtAngle,
  resolveCompassAngle,
  sectorForAngle,
  type CompassSectorKey,
} from "@/lib/compass";
import {
  DNA_SCOPE_KEYS,
  DNA_STYLE_KEYS,
  DNA_TYPES,
  dnaTypeForAngle,
} from "@/lib/dna";
import { STORE_INDUSTRIES, STORE_INDUSTRY_ETC } from "@/lib/storeInfo";
import type {
  BottleneckType,
  CheckupArea,
  CheckupDnaAnswers,
  CheckupDnaKey,
  CheckupQuestionId,
  CheckupScores,
  CheckupTiming,
} from "@/types";

// 비회원 익명 진단(guest_checkups, 016) — 개인식별정보 없는 요약만 다룹니다.
// - 클라이언트(CheckupView)는 점수·업종 카테고리·유입/강점 선택·DNA 16문항 응답만 보냅니다.
//   (상호명·지역·전화·이메일·메모·캔버스 직접 입력은 보내지도, 받지도, 저장하지도 않습니다.)
// - 서버(POST /api/checkup/guest)가 같은 규칙 함수로 총점·나침반 각도·DNA 유형·4분면·주력 채널을 계산해 저장합니다.
// - /admin '📊 진단 통계' 는 이 표를 읽어 회원(checkups)과 나눠 집계합니다.

/** 비회원이 보낼 수 있는 업종 카테고리 (직접 입력값은 절대 받지 않습니다 → '기타') */
export const GUEST_INDUSTRY_OPTIONS = [
  ...STORE_INDUSTRIES.filter((v) => v !== STORE_INDUSTRY_ETC),
  "기타",
] as const;

const GUEST_INDUSTRY_SET = new Set<string>(GUEST_INDUSTRY_OPTIONS);
const INFLOW_SET = new Set<string>(CHECKUP_INFLOWS.map((f) => f.key));
const STRENGTH_SET = new Set<string>(CHECKUP_STRENGTHS.map((s) => s.key));
const DNA_KEYS: CheckupDnaKey[] = [...DNA_SCOPE_KEYS, ...DNA_STYLE_KEYS];
const DNA_TYPE_IDS = new Set<string>(DNA_TYPES.map((t) => t.id));

const QUADRANT_ORDER: CompassSectorKey[] = [
  "local-proof",
  "national-proof",
  "local-mood",
  "national-mood",
];
const QUADRANT_SET = new Set<string>(QUADRANT_ORDER);

const round1 = (n: number): number => Math.round(n * 10) / 10;
const mean = (values: number[]): number | null =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

// ── 입력 검증 (POST /api/checkup/guest) ──────────────────────────────

export interface GuestSummaryInput {
  timing: CheckupTiming;
  scores: CheckupScores;
  industry: string;
  inflowType: string;
  strengthType: string;
  dna: CheckupDnaAnswers | null;
}

export type GuestSummaryCheck =
  | { ok: true; value: GuestSummaryInput }
  | { ok: false; reason: string };

/** 요청 본문에서 비식별 필드만 골라 검증합니다. 허용하지 않은 필드는 버립니다. */
export function sanitizeGuestSummary(raw: unknown): GuestSummaryCheck {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, reason: "본문이 올바르지 않아요." };
  }
  const o = raw as Record<string, unknown>;

  const timing = o.timing === "before" || o.timing === "after" ? o.timing : null;
  if (!timing) return { ok: false, reason: "timing 값이 올바르지 않아요." };

  if (!o.scores || typeof o.scores !== "object" || Array.isArray(o.scores)) {
    return { ok: false, reason: "scores 값이 올바르지 않아요." };
  }
  const rawScores = o.scores as Record<string, unknown>;
  const scores = {} as CheckupScores;
  for (const q of CHECKUP_QUESTIONS) {
    const v = rawScores[q.id];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 10) {
      return { ok: false, reason: "점수는 0~10 사이 숫자여야 해요." };
    }
    scores[q.id] = Math.round(v);
  }

  const optString = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
  const industryRaw = optString(o.industry);
  if (industryRaw && !GUEST_INDUSTRY_SET.has(industryRaw)) {
    return { ok: false, reason: "업종 값이 올바르지 않아요." };
  }
  const inflowType = optString(o.inflowType);
  if (inflowType && !INFLOW_SET.has(inflowType)) {
    return { ok: false, reason: "유입 방식 값이 올바르지 않아요." };
  }
  const strengthType = optString(o.strengthType);
  if (strengthType && !STRENGTH_SET.has(strengthType)) {
    return { ok: false, reason: "강점 값이 올바르지 않아요." };
  }

  let dna: CheckupDnaAnswers | null = null;
  if (o.dna !== null && o.dna !== undefined) {
    if (typeof o.dna !== "object" || Array.isArray(o.dna)) {
      return { ok: false, reason: "DNA 응답이 올바르지 않아요." };
    }
    const rawDna = o.dna as Record<string, unknown>;
    const out = {} as CheckupDnaAnswers;
    for (const k of DNA_KEYS) {
      const v = rawDna[k];
      if (typeof v !== "number" || !Number.isFinite(v) || v < 1 || v > 5) {
        return { ok: false, reason: "DNA 응답은 1~5 사이 숫자여야 해요." };
      }
      out[k] = Math.round(v);
    }
    dna = out;
  }

  return {
    ok: true,
    value: { timing, scores, industry: industryRaw, inflowType, strengthType, dna },
  };
}

/** DB(guest_checkups)에 넣을 행 — 비식별 파생값까지 서버에서 계산합니다. */
export interface GuestInsertRow {
  timing: CheckupTiming;
  scores: CheckupScores;
  total_score: number;
  areas: Record<CheckupArea, number>;
  bottleneck_type: BottleneckType;
  lowest: CheckupQuestionId;
  industry: string;
  inflow_type: string;
  strength_type: string;
  dna_angle: number;
  dna_type: string;
  quadrant: CompassSectorKey;
  main_channel: string;
}

export function buildGuestInsertRow(input: GuestSummaryInput): GuestInsertRow {
  const profile = normalizeCheckupProfile({
    industry: input.industry,
    inflowType: input.inflowType,
    strengthType: input.strengthType,
    dna: input.dna ?? undefined,
  });
  const rec = buildCheckup({
    timing: input.timing,
    scores: input.scores,
    weeklyInquiries: null,
    memo: "",
    profile,
  });
  const angle = resolveCompassAngle(rec.profile, rec.scores);
  const point = compassPointAtAngle(angle);
  return {
    timing: rec.timing,
    scores: rec.scores,
    total_score: rec.total,
    areas: rec.areas,
    bottleneck_type: rec.type,
    lowest: rec.lowest,
    industry: input.industry,
    inflow_type: input.inflowType,
    strength_type: input.strengthType,
    dna_angle: angle,
    dna_type: dnaTypeForAngle(angle).id,
    quadrant: sectorForAngle(angle),
    main_channel: point.primaryChannel ?? point.channels[0] ?? "",
  };
}

// ── 집계 (/admin 📊 진단 통계) ────────────────────────────────────────

export interface GuestCheckupRow {
  id: string;
  timing: CheckupTiming;
  createdAt: string;
  total: number;
  areas: Record<CheckupArea, number>;
  /** 16유형 id — 각도를 못 읽으면 "" */
  dnaTypeId: string;
  /** 4분면 키 — 각도를 못 읽으면 null */
  quadrant: CompassSectorKey | null;
  mainChannel: string;
  industry: string;
}

export interface GuestCountBar {
  label: string;
  count: number;
  /** 전체 대비 % */
  pct: number;
}

export interface GuestCheckupStats {
  total: number;
  beforeCount: number;
  afterCount: number;
  avgTotal: number | null;
  avgAreas: Record<CheckupArea, number | null>;
  dnaDistribution: {
    id: string;
    emoji: string;
    name: string;
    center: number;
    count: number;
  }[];
  quadrants: {
    key: CompassSectorKey;
    label: string;
    shortLabel: string;
    center: number;
    count: number;
  }[];
  channels: GuestCountBar[];
  industries: GuestCountBar[];
}

export function emptyGuestStats(): GuestCheckupStats {
  return {
    total: 0,
    beforeCount: 0,
    afterCount: 0,
    avgTotal: null,
    avgAreas: { inflow: null, trust: null, conversion: null },
    dnaDistribution: DNA_TYPES.map((t) => ({
      id: t.id,
      emoji: t.emoji,
      name: t.name,
      center: t.center,
      count: 0,
    })),
    quadrants: QUADRANT_ORDER.map((key) => ({
      key,
      label: COMPASS_SECTORS[key].label,
      shortLabel: COMPASS_SECTORS[key].shortLabel,
      center: COMPASS_SECTORS[key].center,
      count: 0,
    })),
    channels: [],
    industries: [],
  };
}

/** DB 행 → 집계용 행. 점수·영역은 규칙으로 다시 계산해 화면과 기준을 맞춥니다. */
export function toGuestCheckupRow(r: Record<string, unknown>): GuestCheckupRow | null {
  const timing = r.timing === "before" || r.timing === "after" ? r.timing : null;
  if (!timing) return null;
  const createdAt = typeof r.created_at === "string" ? r.created_at : "";
  if (!createdAt || Number.isNaN(Date.parse(createdAt))) return null;
  if (!r.scores || typeof r.scores !== "object") return null;

  const scores = normalizeScores(r.scores);
  const areas = areaScores(scores);
  const total = areas.inflow + areas.trust + areas.conversion;

  const angleNum = typeof r.dna_angle === "number" ? r.dna_angle : Number(r.dna_angle);
  const angle =
    Number.isFinite(angleNum) && angleNum >= 0 && angleNum <= 359
      ? Math.round(angleNum)
      : null;

  const storedType = typeof r.dna_type === "string" ? r.dna_type : "";
  const dnaTypeId =
    storedType && DNA_TYPE_IDS.has(storedType)
      ? storedType
      : angle !== null
        ? dnaTypeForAngle(angle).id
        : "";

  const storedQuad = typeof r.quadrant === "string" ? r.quadrant : "";
  const quadrant: CompassSectorKey | null = QUADRANT_SET.has(storedQuad)
    ? (storedQuad as CompassSectorKey)
    : angle !== null
      ? sectorForAngle(angle)
      : null;

  const text = (v: unknown): string => (typeof v === "string" ? v.trim().slice(0, 40) : "");

  return {
    id: `guest-${String(r.id ?? "")}`,
    timing,
    createdAt,
    total,
    areas,
    dnaTypeId,
    quadrant,
    mainChannel: text(r.main_channel),
    industry: text(r.industry),
  };
}

function countBars(values: string[], total: number): GuestCountBar[] {
  const map = new Map<string, number>();
  for (const v of values) {
    if (!v) continue;
    map.set(v, (map.get(v) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([label, count]) => ({
      label,
      count,
      pct: total ? Math.round((count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ko"));
}

/** 비회원 익명 진단 요약 — 건수·평균 총점·영역 평균·DNA 16유형·4분면·주력 채널·업종 분포 */
export function summarizeGuestCheckups(rows: GuestCheckupRow[]): GuestCheckupStats {
  const base = emptyGuestStats();
  if (!rows.length) return base;

  const dnaCount = new Map<string, number>();
  const quadCount = new Map<CompassSectorKey, number>();
  for (const r of rows) {
    if (r.dnaTypeId) dnaCount.set(r.dnaTypeId, (dnaCount.get(r.dnaTypeId) ?? 0) + 1);
    if (r.quadrant) quadCount.set(r.quadrant, (quadCount.get(r.quadrant) ?? 0) + 1);
  }

  return {
    total: rows.length,
    beforeCount: rows.filter((r) => r.timing === "before").length,
    afterCount: rows.filter((r) => r.timing === "after").length,
    avgTotal: round1(mean(rows.map((r) => r.total)) ?? 0),
    avgAreas: {
      inflow: round1(mean(rows.map((r) => r.areas.inflow)) ?? 0),
      trust: round1(mean(rows.map((r) => r.areas.trust)) ?? 0),
      conversion: round1(mean(rows.map((r) => r.areas.conversion)) ?? 0),
    },
    dnaDistribution: base.dnaDistribution.map((d) => ({
      ...d,
      count: dnaCount.get(d.id) ?? 0,
    })),
    quadrants: base.quadrants.map((q) => ({
      ...q,
      count: quadCount.get(q.key) ?? 0,
    })),
    channels: countBars(
      rows.map((r) => r.mainChannel),
      rows.length,
    ),
    industries: countBars(
      rows.map((r) => r.industry),
      rows.length,
    ),
  };
}

// ── 예시 데이터 미리보기 (DB 저장 X · 화면 검수용) ─────────────────────

type GuestScoreTuple = [number, number, number, number, number, number, number, number, number, number];

const SAMPLE_GUEST_SEEDS: {
  timing: CheckupTiming;
  scores: GuestScoreTuple;
  angle: number;
  industry: string;
}[] = [
  { timing: "before", scores: [4, 3, 5, 4, 3, 4, 2, 3, 4, 2], angle: 292, industry: "외식·카페" },
  { timing: "before", scores: [6, 5, 6, 5, 4, 5, 4, 5, 5, 4], angle: 315, industry: "뷰티·네일" },
  { timing: "before", scores: [7, 5, 6, 5, 4, 4, 5, 6, 5, 4], angle: 315, industry: "외식·카페" },
  { timing: "before", scores: [5, 4, 4, 4, 5, 4, 5, 4, 5, 3], angle: 22, industry: "학원·교육" },
  { timing: "before", scores: [8, 7, 7, 8, 7, 7, 6, 7, 8, 6], angle: 45, industry: "학원·교육" },
  { timing: "before", scores: [6, 6, 7, 5, 4, 5, 4, 5, 6, 5], angle: 67, industry: "전문서비스·병원" },
  { timing: "before", scores: [7, 8, 7, 6, 5, 5, 4, 6, 7, 6], angle: 90, industry: "소매·편집샵" },
  { timing: "before", scores: [8, 7, 8, 6, 5, 4, 5, 5, 6, 5], angle: 112, industry: "소매·편집샵" },
  { timing: "before", scores: [8, 7, 8, 6, 4, 4, 4, 5, 5, 5], angle: 135, industry: "기타" },
  { timing: "before", scores: [6, 6, 7, 5, 4, 4, 3, 5, 5, 4], angle: 157, industry: "뷰티·네일" },
  { timing: "before", scores: [7, 6, 7, 6, 5, 5, 4, 5, 6, 4], angle: 180, industry: "기타" },
  { timing: "before", scores: [5, 5, 6, 5, 4, 5, 4, 4, 5, 4], angle: 202, industry: "외식·카페" },
  { timing: "before", scores: [6, 5, 6, 5, 5, 4, 5, 5, 5, 4], angle: 225, industry: "뷰티·네일" },
  { timing: "before", scores: [5, 4, 5, 4, 4, 5, 4, 4, 4, 3], angle: 247, industry: "소매·편집샵" },
  { timing: "after", scores: [8, 7, 8, 7, 7, 7, 6, 7, 7, 6], angle: 45, industry: "학원·교육" },
  { timing: "after", scores: [7, 6, 7, 6, 6, 5, 6, 6, 6, 5], angle: 315, industry: "외식·카페" },
];

/** 예시 데이터 미리보기용 비회원 통계 (서버 응답과 같은 모양) */
export function sampleGuestCheckupStats(): GuestCheckupStats {
  const rows: GuestCheckupRow[] = SAMPLE_GUEST_SEEDS.map((seed, i) => {
    const scores = {
      q1: seed.scores[0],
      q2: seed.scores[1],
      q3: seed.scores[2],
      q4: seed.scores[3],
      q5: seed.scores[4],
      q6: seed.scores[5],
      q7: seed.scores[6],
      q8: seed.scores[7],
      q9: seed.scores[8],
      q10: seed.scores[9],
    } as CheckupScores;
    const rec = buildCheckup({
      timing: seed.timing,
      scores,
      weeklyInquiries: null,
      memo: "",
    });
    const day = String(((i * 2) % 28) + 1).padStart(2, "0");
    const point = compassPointAtAngle(seed.angle);
    return {
      id: `sample-guest-${i + 1}`,
      timing: seed.timing,
      createdAt: `2026-12-${day}T03:00:00.000Z`,
      total: rec.total,
      areas: rec.areas,
      dnaTypeId: dnaTypeForAngle(seed.angle).id,
      quadrant: sectorForAngle(seed.angle),
      mainChannel: point.primaryChannel ?? point.channels[0] ?? "",
      industry: seed.industry,
    };
  });
  return summarizeGuestCheckups(rows);
}
