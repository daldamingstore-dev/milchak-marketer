// 전환 퍼널 집계 (GET /api/admin/funnel · /admin '📈 전환 퍼널' 카드, 2027-01-01 P6)
// ① 유입 → ② 진단 시작 → ③ 진단 완료 → ④ 쿠폰 클릭 → ⑤ 회원가입 → ⑥ 결제 신청 → ⑦ 유료 확정
// - ①~⑥: 019_funnel_events.sql 의 public.funnel_events 를 session_id DISTINCT 로 셉니다(익명 방문자 수).
// - ⑦: 기존 결제·이용권 기록(member_entitlements 의 light/pro/vip · payment_orders paid)의 서로 다른 회원 수.
// - 단계별 전환율(%) = 이번 단계 ÷ 이전 단계 × 100 (소수 첫째 자리).
// - 전환율이 가장 낮은 구간의 도착 단계에 '병목 #1' 배지를 답니다.
// - 표가 없으면(dbReady:false) 수치는 모두 null - 가짜 수치를 만들지 않습니다.

import type { FunnelEvent } from "./funnelEvents";

export type FunnelRange = "7d" | "30d" | "all";

export const FUNNEL_RANGES: { key: FunnelRange; label: string; days: number | null }[] = [
  { key: "7d", label: "최근 7일", days: 7 },
  { key: "30d", label: "최근 30일", days: 30 },
  { key: "all", label: "전체", days: null },
];

export function isFunnelRange(v: unknown): v is FunnelRange {
  return v === "7d" || v === "30d" || v === "all";
}

export type FunnelStepKey = FunnelEvent | "paid";

export const FUNNEL_STEP_DEFS: {
  key: FunnelStepKey;
  no: number;
  label: string;
  hint: string;
}[] = [
  { key: "visit", no: 1, label: "유입", hint: "랜딩 · /checkup · /pricing 첫 방문" },
  { key: "checkup_start", no: 2, label: "진단 시작", hint: "가게 정보 입력 후 100점 진단 첫 문항" },
  { key: "checkup_complete", no: 3, label: "진단 완료", hint: "진단 결과 화면 도달" },
  { key: "coupon_click", no: 4, label: "쿠폰 클릭", hint: "7일 무료 버튼 · 쿠폰 복사" },
  { key: "signup_complete", no: 5, label: "회원가입", hint: "간편 회원가입 성공" },
  { key: "payment_request", no: 6, label: "결제 신청", hint: "요금제 결제 신청 접수" },
  { key: "paid", no: 7, label: "유료 확정", hint: "라이트 · 프로 · VIP 이용권 회원 수" },
];

export interface FunnelStep {
  key: FunnelStepKey;
  no: number;
  label: string;
  hint: string;
  /** ①~⑥ = 서로 다른 session_id 수, ⑦ = 서로 다른 유료 회원 수. 집계 불가면 null */
  count: number | null;
  /** 이전 단계 대비 전환율(%). 첫 단계이거나 이전 단계가 0이면 null */
  rate: number | null;
  /** 가장 전환율이 낮은 구간의 도착 단계 - '병목 #1' 배지 */
  bottleneck: boolean;
}

export interface FunnelPayload {
  ok: boolean;
  /** false = 019_funnel_events.sql 미실행(표 없음) → ①~⑥ 집계 불가, 수치는 null */
  dbReady: boolean;
  /** false = 결제·이용권 표를 읽지 못해 ⑦ 집계 불가 */
  paidDbReady: boolean;
  range: FunnelRange;
  rangeLabel: string;
  since: string | null;
  steps: FunnelStep[];
  bottleneck: { fromNo: number; toNo: number; fromLabel: string; toLabel: string; rate: number } | null;
  generatedAt: string;
}

/** 0~100 소수 첫째 자리. 이전 단계가 0 이하면 null */
export function funnelRate(cur: number | null, prev: number | null): number | null {
  if (cur === null || prev === null || prev <= 0) return null;
  return Math.round((cur / prev) * 1000) / 10;
}

/**
 * 단계별 건수로 전환율·병목을 계산합니다.
 * counts[0] = 유입 ... counts[6] = 유료 확정. null 이 들어오면 그 구간의 전환율은 null.
 */
export function buildFunnelSteps(
  counts: Partial<Record<FunnelStepKey, number | null>>,
): { steps: FunnelStep[]; bottleneck: FunnelPayload["bottleneck"] } {
  const raw = FUNNEL_STEP_DEFS.map((d) => {
    const c = counts[d.key];
    return typeof c === "number" && Number.isFinite(c) ? c : null;
  });

  let bottleneckNo: number | null = null;
  let lowest: number | null = null;
  for (let i = 1; i < raw.length; i += 1) {
    const r = funnelRate(raw[i], raw[i - 1]);
    if (r === null) continue;
    if (lowest === null || r < lowest) {
      lowest = r;
      bottleneckNo = FUNNEL_STEP_DEFS[i].no;
    }
  }

  const steps: FunnelStep[] = FUNNEL_STEP_DEFS.map((d, i) => ({
    key: d.key,
    no: d.no,
    label: d.label,
    hint: d.hint,
    count: raw[i],
    rate: i === 0 ? null : funnelRate(raw[i], raw[i - 1]),
    bottleneck: i > 0 && bottleneckNo === d.no,
  }));

  const bIdx = bottleneckNo === null ? -1 : bottleneckNo - 1;
  const bottleneck: FunnelPayload["bottleneck"] =
    bIdx >= 1 && lowest !== null
      ? {
          fromNo: FUNNEL_STEP_DEFS[bIdx - 1].no,
          toNo: FUNNEL_STEP_DEFS[bIdx].no,
          fromLabel: FUNNEL_STEP_DEFS[bIdx - 1].label,
          toLabel: FUNNEL_STEP_DEFS[bIdx].label,
          rate: lowest,
        }
      : null;

  return { steps, bottleneck };
}

/** range → days(7·30·null) */
export function rangeDays(range: FunnelRange): number | null {
  return FUNNEL_RANGES.find((r) => r.key === range)?.days ?? null;
}

export function rangeLabelOf(range: FunnelRange): string {
  return FUNNEL_RANGES.find((r) => r.key === range)?.label ?? "최근 7일";
}
