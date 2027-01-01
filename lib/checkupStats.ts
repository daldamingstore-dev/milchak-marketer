import {
  AREA_LABEL,
  CHECKUP_QUESTIONS,
  buildCheckup,
  normalizeCheckupProfile,
  normalizeScores,
} from "@/lib/checkup";
import {
  COMPASS_SECTORS,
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
import type { GuestCheckupStats } from "@/lib/guestCheckup";
import { storeIndustry } from "@/lib/storeInfo";
import type {
  BottleneckType,
  CheckupArea,
  CheckupDnaAnswers,
  CheckupDnaKey,
  CheckupProfileAnswers,
  CheckupQuestionId,
  CheckupScores,
  CheckupTiming,
} from "@/types";

// /admin '📊 진단 통계' 탭 — 100점 정밀 진단 기록(checkups) 집계·정리 공용 로직.
// 서버(API route)와 화면(예시 데이터 미리보기)이 같은 함수로 계산해 숫자가 어긋나지 않게 합니다.
// 전부 순수 함수라 클라이언트에서도 그대로 쓸 수 있습니다.

export type QuadrantKey = CompassSectorKey;

/** 진단 기록 1건(정리본) — 업체 상세의 나침반·16문항·Before/After에 그대로 씁니다. */
export interface AdminCheckupDetail {
  id: string;
  timing: CheckupTiming;
  createdAt: string;
  total: number;
  areas: Record<CheckupArea, number>;
  type: BottleneckType;
  lowest: CheckupQuestionId;
  scores: CheckupScores;
  dna: CheckupDnaAnswers | null;
  weeklyInquiries: number | null;
  memo: string;
  profile: CheckupProfileAnswers | null;
  storeName: string;
  industry: string;
  compassAngle: number;
  dnaTypeId: string;
  dnaTypeName: string;
  dnaTypeEmoji: string;
  quadrant: QuadrantKey;
}

/** 진단 기록 1건 + 소유 회원 id (서버 집계용) */
export interface AdminCheckupRow extends AdminCheckupDetail {
  userId: string;
}

/** 업체(사용자) 1곳 — 최신 진단 · 최신 Before · 최신 After */
export interface AdminCheckupUser {
  userId: string;
  emailMasked: string;
  storeName: string;
  industry: string;
  count: number;
  latest: AdminCheckupDetail;
  before: AdminCheckupDetail | null;
  after: AdminCheckupDetail | null;
}

export interface CheckupStatsDnaBar {
  id: string;
  emoji: string;
  name: string;
  center: number;
  count: number;
}

export interface CheckupStatsQuadrant {
  key: QuadrantKey;
  label: string;
  shortLabel: string;
  center: number;
  count: number;
}

export interface CheckupStatsWeakness {
  questionId: CheckupQuestionId;
  title: string;
  area: CheckupArea;
  areaLabel: string;
  /** 0~10점 평균 */
  avg: number;
  /** 5점 이하(보통 이하)로 답한 비율 % */
  lowPct: number;
}

export interface CheckupStatsSummary {
  totalCheckups: number;
  userCount: number;
  beforeCount: number;
  afterCount: number;
  /** 전체 진단 기록 평균 총점(0~100) */
  avgTotal: number | null;
  avgAreas: Record<CheckupArea, number | null>;
  beforeAvgTotal: number | null;
  afterAvgTotal: number | null;
  /** 비즈니스 DNA 16유형 분포 — 최신 진단 기준 · 업체 수 */
  dnaDistribution: CheckupStatsDnaBar[];
  /** 4분면 매트릭스 분포 — 최신 진단 기준 · 업체 수 */
  quadrants: CheckupStatsQuadrant[];
  /** 공통 약점 TOP 3 — 10문항 평균이 가장 낮은 항목 */
  weaknesses: CheckupStatsWeakness[];
}

export interface CheckupStatsPayload {
  ok: boolean;
  /** false = 010_v2_board_checkups.sql 미실행(회원 진단 표 checkups 가 아직 없음) */
  dbReady: boolean;
  /** 회원 진단(checkups) — 로그인한 회원이 저장한 진단 기록 */
  stats: CheckupStatsSummary;
  users: AdminCheckupUser[];
  /** false = 016_guest_checkups.sql 미실행(비회원 익명 진단 표 guest_checkups 가 아직 없음) */
  guestDbReady: boolean;
  /** 비회원 익명 진단(guest_checkups) — 개인정보 없이 쌓인 요약 집계 */
  guest: GuestCheckupStats;
  generatedAt?: string;
  message?: string;
}

const QUADRANT_ORDER: QuadrantKey[] = [
  "local-proof",
  "national-proof",
  "local-mood",
  "national-mood",
];

const round1 = (n: number): number => Math.round(n * 10) / 10;

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

const descCreatedAt = (a: { createdAt: string }, b: { createdAt: string }): number =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;

export function emptyCheckupStats(): CheckupStatsSummary {
  return {
    totalCheckups: 0,
    userCount: 0,
    beforeCount: 0,
    afterCount: 0,
    avgTotal: null,
    avgAreas: { inflow: null, trust: null, conversion: null },
    beforeAvgTotal: null,
    afterAvgTotal: null,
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
    weaknesses: [],
  };
}

/** DB 행·예시 원본 → 정리된 진단 기록 1건. 점수·영역·병목은 규칙으로 다시 계산해 화면과 기준을 맞춥니다. */
export function toAdminCheckupRow(input: {
  userId: string;
  id: string;
  timing: string;
  scores: unknown;
  weeklyInquiries: number | null;
  memo: string;
  createdAt: string;
  profile: unknown;
  fallbackStoreName?: string;
  fallbackIndustry?: string;
}): AdminCheckupRow | null {
  if (input.timing !== "before" && input.timing !== "after") return null;
  if (!input.userId) return null;
  if (typeof input.createdAt !== "string" || Number.isNaN(Date.parse(input.createdAt))) return null;

  const profile = normalizeCheckupProfile(input.profile);
  const rec = buildCheckup({
    id: input.id,
    timing: input.timing,
    scores: normalizeScores(input.scores),
    weeklyInquiries:
      typeof input.weeklyInquiries === "number" && Number.isFinite(input.weeklyInquiries)
        ? input.weeklyInquiries
        : null,
    memo: typeof input.memo === "string" ? input.memo : "",
    createdAt: input.createdAt,
    profile,
  });

  let compassAngle = 315;
  try {
    compassAngle = resolveCompassAngle(rec.profile, rec.scores);
  } catch {
    compassAngle = 315;
  }
  const dnaType = dnaTypeForAngle(compassAngle);
  const storeName = rec.profile?.store?.name?.trim() || input.fallbackStoreName?.trim() || "";
  const industry =
    storeIndustry(rec.profile?.store) ||
    rec.profile?.industry?.trim() ||
    input.fallbackIndustry?.trim() ||
    "";

  return {
    userId: input.userId,
    id: rec.id,
    timing: rec.timing,
    createdAt: rec.createdAt,
    total: rec.total,
    areas: rec.areas,
    type: rec.type,
    lowest: rec.lowest,
    scores: rec.scores,
    dna: rec.profile?.dna ?? null,
    weeklyInquiries: rec.weeklyInquiries,
    memo: rec.memo,
    profile: rec.profile ?? null,
    storeName,
    industry,
    compassAngle,
    dnaTypeId: dnaType.id,
    dnaTypeName: dnaType.name,
    dnaTypeEmoji: dnaType.emoji,
    quadrant: sectorForAngle(compassAngle),
  };
}

/** 회원 id별로 묶어 업체 목록(최신 진단 · 최신 Before · 최신 After)으로 만듭니다. */
export function groupCheckupUsers(
  rows: AdminCheckupRow[],
  identity: Map<string, { emailMasked: string; storeName?: string; industry?: string }>,
): AdminCheckupUser[] {
  const byUser = new Map<string, AdminCheckupRow[]>();
  for (const r of rows) {
    const list = byUser.get(r.userId);
    if (list) list.push(r);
    else byUser.set(r.userId, [r]);
  }
  const users: AdminCheckupUser[] = [];
  for (const [userId, list] of byUser) {
    const sorted = [...list].sort(descCreatedAt);
    const latest = sorted[0];
    const before = sorted.find((r) => r.timing === "before") ?? null;
    const after = sorted.find((r) => r.timing === "after") ?? null;
    const id = identity.get(userId);
    users.push({
      userId,
      emailMasked: id?.emailMasked || "회원",
      storeName: latest.storeName || id?.storeName || "",
      industry: latest.industry || id?.industry || "",
      count: sorted.length,
      latest,
      before,
      after,
    });
  }
  users.sort((a, b) => descCreatedAt(a.latest, b.latest));
  return users;
}

/** 전체 통계 — 진단 건수·평균·DNA 16유형 분포·4분면 분포·공통 약점 TOP 3 */
export function summarizeCheckups(rows: AdminCheckupRow[]): CheckupStatsSummary {
  const base = emptyCheckupStats();
  if (!rows.length) return base;

  // 분포(16유형·4분면)는 업체별 최신 진단 1건 기준 — 같은 업체의 Before/After를 두 번 세지 않습니다.
  const latestByUser = new Map<string, AdminCheckupRow>();
  for (const r of [...rows].sort(descCreatedAt)) {
    if (!latestByUser.has(r.userId)) latestByUser.set(r.userId, r);
  }
  const latest = [...latestByUser.values()];
  const before = rows.filter((r) => r.timing === "before");
  const after = rows.filter((r) => r.timing === "after");

  const dnaCount = new Map<string, number>();
  const quadCount = new Map<QuadrantKey, number>();
  for (const r of latest) {
    dnaCount.set(r.dnaTypeId, (dnaCount.get(r.dnaTypeId) ?? 0) + 1);
    quadCount.set(r.quadrant, (quadCount.get(r.quadrant) ?? 0) + 1);
  }

  const weaknesses: CheckupStatsWeakness[] = CHECKUP_QUESTIONS.map((q) => {
    const vals = rows.map((r) => r.scores[q.id]);
    const avg = mean(vals) ?? 0;
    const low = vals.filter((v) => v <= 5).length;
    return {
      questionId: q.id,
      title: q.title,
      area: q.area,
      areaLabel: AREA_LABEL[q.area],
      avg: round1(avg),
      lowPct: vals.length ? Math.round((low / vals.length) * 100) : 0,
    };
  })
    .sort((a, b) => a.avg - b.avg || b.lowPct - a.lowPct)
    .slice(0, 3);

  return {
    totalCheckups: rows.length,
    userCount: latest.length,
    beforeCount: before.length,
    afterCount: after.length,
    avgTotal: round1(mean(rows.map((r) => r.total)) ?? 0),
    avgAreas: {
      inflow: round1(mean(rows.map((r) => r.areas.inflow)) ?? 0),
      trust: round1(mean(rows.map((r) => r.areas.trust)) ?? 0),
      conversion: round1(mean(rows.map((r) => r.areas.conversion)) ?? 0),
    },
    beforeAvgTotal: before.length ? round1(mean(before.map((r) => r.total)) ?? 0) : null,
    afterAvgTotal: after.length ? round1(mean(after.map((r) => r.total)) ?? 0) : null,
    dnaDistribution: base.dnaDistribution.map((d) => ({
      ...d,
      count: dnaCount.get(d.id) ?? 0,
    })),
    quadrants: base.quadrants.map((q) => ({
      ...q,
      count: quadCount.get(q.key) ?? 0,
    })),
    weaknesses,
  };
}

// ── 예시 데이터 미리보기 (DB 저장 X · 화면 검수용) ─────────────────────

/** 0~359 각도에 맞는 비즈니스 DNA 16문항 응답(1~5)을 만듭니다. (예시용) */
function dnaAnswersForAngle(angle: number, radius = 0.72): CheckupDnaAnswers {
  const rad = (angle * Math.PI) / 180;
  const x = Math.sin(rad) * radius;
  const y = Math.cos(rad) * radius;
  const out = {} as CheckupDnaAnswers;
  const spread = (value: number, keys: CheckupDnaKey[]) => {
    const v = Math.min(5, Math.max(1, value));
    const base = Math.floor(v);
    const extra = Math.round((v - base) * keys.length);
    keys.forEach((k, i) => {
      out[k] = Math.min(5, base + (i < extra ? 1 : 0));
    });
  };
  spread(3 + 2 * x, DNA_SCOPE_KEYS);
  spread(3 - 2 * y, DNA_STYLE_KEYS);
  // 막대가 밋밋하지 않게 ±1을 짝으로만 살짝 섞습니다(평균·각도는 그대로).
  const jitter = (keys: CheckupDnaKey[]) => {
    for (let i = 0; i + 1 < keys.length; i += 2) {
      const a = keys[i];
      const b = keys[i + 1];
      const step = i % 4 === 0 ? 1 : 0;
      if (!step) continue;
      if (out[a] + 1 <= 5 && out[b] - 1 >= 1) {
        out[a] += 1;
        out[b] -= 1;
      }
    }
  };
  jitter(DNA_SCOPE_KEYS);
  jitter(DNA_STYLE_KEYS);
  return out;
}

interface SampleCheckupSeed {
  createdAt: string;
  scores: [number, number, number, number, number, number, number, number, number, number];
  inquiries: number | null;
  memo: string;
}

interface SampleUserSeed {
  userId: string;
  emailMasked: string;
  storeName: string;
  storeIndustryKey: string;
  area: string;
  tenure: string;
  staff: string;
  budget: string;
  profileIndustry: string;
  inflowType: "visit" | "reserve" | "online" | "expand";
  strengthType: "proof" | "mood" | "unsure";
  /** 나침반 각도(0~359) — 이 각도가 나오도록 DNA 16문항을 만듭니다. */
  angle: number;
  before?: SampleCheckupSeed;
  after?: SampleCheckupSeed;
}

const SAMPLE_USERS: SampleUserSeed[] = [
  {
    userId: "sample-1",
    emailMasked: "mo***@example.com",
    storeName: "모퉁이 베이커리",
    storeIndustryKey: "외식·카페",
    area: "구미 신평동",
    tenure: "3~5년",
    staff: "3~5명",
    budget: "10~30만 원",
    profileIndustry: "외식업·카페",
    inflowType: "visit",
    strengthType: "proof",
    angle: 315,
    before: {
      createdAt: "2026-12-02T01:20:00.000Z",
      scores: [6, 4, 5, 4, 3, 5, 4, 6, 6, 3],
      inquiries: 2,
      memo: "플레이스 소식은 가끔 올려요. 후기가 적어요.",
    },
    after: {
      createdAt: "2026-12-28T02:10:00.000Z",
      scores: [8, 7, 7, 7, 7, 6, 7, 8, 8, 6],
      inquiries: 7,
      memo: "후기 이벤트 후 주 2회 발행을 시작했어요.",
    },
  },
  {
    userId: "sample-2",
    emailMasked: "ha***@example.com",
    storeName: "하루 네일스튜디오",
    storeIndustryKey: "뷰티·네일",
    area: "대구 동성로",
    tenure: "1~3년",
    staff: "1명",
    budget: "10만 원 미만",
    profileIndustry: "뷰티·네일·스튜디오",
    inflowType: "reserve",
    strengthType: "mood",
    angle: 225,
    before: {
      createdAt: "2026-12-09T05:40:00.000Z",
      scores: [7, 5, 7, 5, 4, 4, 5, 5, 6, 4],
      inquiries: 3,
      memo: "인스타 감성은 좋다는 말을 들어요. 예약 동선이 복잡해요.",
    },
  },
  {
    userId: "sample-3",
    emailMasked: "mi***@example.com",
    storeName: "밍글 온라인 클래스",
    storeIndustryKey: "학원·교육",
    area: "온라인",
    tenure: "1~3년",
    staff: "2명",
    budget: "30~50만 원",
    profileIndustry: "교육·컨설팅",
    inflowType: "expand",
    strengthType: "proof",
    angle: 45,
    before: {
      createdAt: "2026-12-03T23:30:00.000Z",
      scores: [6, 5, 5, 6, 5, 6, 4, 5, 5, 4],
      inquiries: 4,
      memo: "블로그 글은 있는데 검색 상위 노출이 안 돼요.",
    },
    after: {
      createdAt: "2026-12-29T00:45:00.000Z",
      scores: [9, 8, 8, 9, 8, 8, 8, 8, 8, 6],
      inquiries: 14,
      memo: "사례 글 4편을 올렸더니 검색 문의가 늘었어요.",
    },
  },
  {
    userId: "sample-4",
    emailMasked: "fl***@example.com",
    storeName: "플로리스트 온도",
    storeIndustryKey: "소매·편집샵",
    area: "온라인 확장",
    tenure: "3~5년",
    staff: "2명",
    budget: "10~30만 원",
    profileIndustry: "기타",
    inflowType: "online",
    strengthType: "mood",
    angle: 135,
    before: {
      createdAt: "2026-12-05T06:00:00.000Z",
      scores: [8, 7, 8, 6, 5, 4, 4, 5, 4, 5],
      inquiries: 6,
      memo: "사진은 예쁜데 가격·배송 안내가 부족해요.",
    },
    after: {
      createdAt: "2026-12-30T03:15:00.000Z",
      scores: [9, 8, 9, 8, 7, 6, 7, 8, 7, 7],
      inquiries: 13,
      memo: "가격표와 예약 링크를 고정 게시물로 올렸어요.",
    },
  },
  {
    userId: "sample-5",
    emailMasked: "je***@example.com",
    storeName: "정성 한우 정육식당",
    storeIndustryKey: "외식·카페",
    area: "구미 인동",
    tenure: "10년 이상",
    staff: "6~10명",
    budget: "0원",
    profileIndustry: "외식업·카페",
    inflowType: "visit",
    strengthType: "proof",
    angle: 292.5,
    before: {
      createdAt: "2026-12-11T08:20:00.000Z",
      scores: [5, 3, 4, 5, 4, 6, 3, 4, 5, 3],
      inquiries: 1,
      memo: "단골은 많은데 젊은 손님이 안 들어와요.",
    },
  },
  {
    userId: "sample-6",
    emailMasked: "gu***@example.com",
    storeName: "구미 필라테스 스튜디오",
    storeIndustryKey: "전문서비스·병원",
    area: "구미 옥계동",
    tenure: "1~3년",
    staff: "3~5명",
    budget: "30~50만 원",
    profileIndustry: "교육·컨설팅",
    inflowType: "reserve",
    strengthType: "proof",
    angle: 22.5,
    before: {
      createdAt: "2026-12-04T02:05:00.000Z",
      scores: [5, 5, 5, 5, 5, 5, 4, 5, 5, 4],
      inquiries: 5,
      memo: "자격·경력은 좋은데 소개글에 잘 안 보여요.",
    },
    after: {
      createdAt: "2026-12-29T09:30:00.000Z",
      scores: [7, 7, 8, 8, 7, 8, 7, 8, 7, 6],
      inquiries: 10,
      memo: "자격·수강생 후기를 소개글 첫 줄에 넣었어요.",
    },
  },
  {
    userId: "sample-7",
    emailMasked: "da***@example.com",
    storeName: "달담 편집숍",
    storeIndustryKey: "소매·편집샵",
    area: "온라인 확장",
    tenure: "1년 미만",
    staff: "1명",
    budget: "10만 원 미만",
    profileIndustry: "의류·패션",
    inflowType: "online",
    strengthType: "mood",
    angle: 112.5,
    before: {
      createdAt: "2026-12-14T04:50:00.000Z",
      scores: [8, 7, 8, 5, 4, 4, 3, 4, 5, 4],
      inquiries: 8,
      memo: "팔로워는 느는데 문의로 이어지지 않아요.",
    },
  },
  {
    userId: "sample-8",
    emailMasked: "so***@example.com",
    storeName: "소소 공방",
    storeIndustryKey: "소매·편집숍",
    area: "대구 앞산",
    tenure: "1~3년",
    staff: "1명",
    budget: "10만 원 미만",
    profileIndustry: "기타",
    inflowType: "visit",
    strengthType: "proof",
    // 같은 '동네 신뢰 구축가' 유형이 2곳이 되도록 모퉁이 베이커리와 같은 315°로 둡니다(분포 막대 길이 차이 확인용).
    angle: 315,
    before: {
      createdAt: "2026-12-16T07:10:00.000Z",
      scores: [6, 5, 6, 5, 4, 5, 5, 4, 5, 4],
      inquiries: 2,
      memo: "원데이 클래스 소식이 잘 안 퍼져요.",
    },
  },
];

function scoresFromTuple(
  tuple: SampleCheckupSeed["scores"],
): CheckupScores {
  return {
    q1: tuple[0],
    q2: tuple[1],
    q3: tuple[2],
    q4: tuple[3],
    q5: tuple[4],
    q6: tuple[5],
    q7: tuple[6],
    q8: tuple[7],
    q9: tuple[8],
    q10: tuple[9],
  };
}

/** 예시 데이터 미리보기용 통계·업체 목록 (서버 응답과 같은 모양) */
export function sampleCheckupStats(): {
  stats: CheckupStatsSummary;
  users: AdminCheckupUser[];
} {
  const rows: AdminCheckupRow[] = [];
  const identity = new Map<string, { emailMasked: string }>();
  for (const u of SAMPLE_USERS) {
    identity.set(u.userId, { emailMasked: u.emailMasked });
    const dna = dnaAnswersForAngle(u.angle);
    const timings: { timing: "before" | "after"; seed: SampleCheckupSeed | undefined }[] = [
      { timing: "before", seed: u.before },
      { timing: "after", seed: u.after },
    ];
    for (const { timing, seed } of timings) {
      if (!seed) continue;
      const row = toAdminCheckupRow({
        userId: u.userId,
        id: `sample-${u.userId}-${timing}`,
        timing,
        scores: scoresFromTuple(seed.scores),
        weeklyInquiries: seed.inquiries,
        memo: seed.memo,
        createdAt: seed.createdAt,
        profile: {
          industry: u.profileIndustry,
          inflowType: u.inflowType,
          strengthType: u.strengthType,
          dna,
          store: {
            name: u.storeName,
            industryKey: u.storeIndustryKey,
            industryCustom: "",
            area: u.area,
            tenure: u.tenure,
            staff: u.staff,
            marketingBudget: u.budget,
          },
        },
      });
      if (row) rows.push(row);
    }
  }
  return {
    stats: summarizeCheckups(rows),
    users: groupCheckupUsers(rows, identity),
  };
}
