import {
  AREA_LABEL,
  AREA_MAX,
  BOTTLENECK_TYPES,
  weakestAreaOf,
} from "@/lib/checkup";
import type {
  BottleneckType,
  CheckupArea,
  CheckupRecord,
} from "@/types";

// 다음 전략 재설계 루프 (⑦ ↻) · 순수 함수 모음 (서버·브라우저 공용)
// - Before/After 100점 진단 2건(또는 최근 캡처 수치 변화 · 주간 AI 피드백)을 비교해
//   [재진단 · 다음 전략 재설계] 프롬프트 블록과 "지난주 대비 바뀐 우선순위 1줄" 배지를 만듭니다.
// - 이 블록이 /api/weekly · /api/photo-copy 프롬프트에 들어가 다음 주 원고·전략이 실제로 바뀝니다.

export const REDESIGN_ACTION: Record<CheckupArea, string> = {
  inflow: "발행 횟수와 대표 키워드로 발견되는 힘부터 올리기",
  trust: "3초 소개글·최신 후기·차별 숫자로 믿을 근거 채우기",
  conversion: "가격·예약 1클릭 동선과 마지막 CTA를 분명히 하기",
};

const AREAS: CheckupArea[] = ["inflow", "trust", "conversion"];

export interface RedesignMetricsDiff {
  label: string;
  before: number;
  after: number;
  diff: number;
  unit?: string;
}

export interface WeeklyAiFeedbackLite {
  weekOf?: string;
  at?: string;
  summary?: string;
  nextAction?: string;
  redesignHint?: string;
}

export interface RedesignAreaDiff {
  area: CheckupArea;
  label: string;
  max: number;
  before: number;
  after: number;
  diff: number;
}

export interface RedesignComparison {
  /** Before 와 After 진단 기록이 둘 다 있을 때 true */
  hasCheckupChange: boolean;
  totalBefore: number | null;
  totalAfter: number | null;
  totalDiff: number | null;
  areas: RedesignAreaDiff[];
  bottleneckBefore: BottleneckType | null;
  bottleneckAfter: BottleneckType | null;
  weakestBefore: CheckupArea | null;
  weakestAfter: CheckupArea | null;
  /** "지난주 대비 바뀐 우선순위 1줄" (배지용, 없으면 "") */
  priorityLine: string;
  /** [재진단 · 다음 전략 재설계] 프롬프트 블록 (자료 없으면 "") */
  block: string;
  /** block 이 비어 있지 않으면 true */
  hasData: boolean;
}

const sig = (n: number): string => (n > 0 ? `+${n}` : `${n}`);
const num = (n: number): string => n.toLocaleString("ko-KR");

function bottleneckText(type: BottleneckType | null): string {
  if (!type) return "";
  const info = BOTTLENECK_TYPES[type];
  return `${info.emoji} ${info.label}`;
}

function weakestOf(rec: CheckupRecord | null | undefined): CheckupArea | null {
  if (!rec || !rec.areas) return null;
  return weakestAreaOf(rec.areas);
}

/** 지난주 대비 바뀐 우선순위 1줄 (예: "신뢰 → 전환 · 이번 주 1순위는 전환(...)") */
export function redesignPriorityLine(
  before: CheckupRecord | null | undefined,
  after: CheckupRecord | null | undefined,
): string {
  const b = before ?? null;
  const a = after ?? null;
  const weakBefore = weakestOf(b);
  const weakAfter = weakestOf(a);
  if (b && a && weakBefore && weakAfter) {
    if (weakBefore !== weakAfter) {
      return `${AREA_LABEL[weakBefore]} → ${AREA_LABEL[weakAfter]} · 이번 주 1순위는 ${AREA_LABEL[weakAfter]}(${REDESIGN_ACTION[weakAfter]})`;
    }
    const diff = a.areas[weakAfter] - b.areas[weakBefore];
    return diff > 0
      ? `${AREA_LABEL[weakAfter]} ${sig(diff)}점 · 이번 주도 ${AREA_LABEL[weakAfter]} 1순위(${REDESIGN_ACTION[weakAfter]})`
      : `이번 주 1순위는 ${AREA_LABEL[weakAfter]}(${REDESIGN_ACTION[weakAfter]})`;
  }
  const only = weakAfter ?? weakBefore;
  if (only) {
    return `이번 주 1순위는 ${AREA_LABEL[only]}(${REDESIGN_ACTION[only]})`;
  }
  return "";
}

/** Before/After 진단 + 캡처 수치 변화 + 주간 AI 피드백 → 재설계 비교 요약 */
export function compareRedesign(
  before?: CheckupRecord | null,
  after?: CheckupRecord | null,
  metricsDiff?: RedesignMetricsDiff[] | null,
  weeklyAiFeedback?: WeeklyAiFeedbackLite | null,
): RedesignComparison {
  const b = before ?? null;
  const a = after ?? null;
  const areas: RedesignAreaDiff[] = b && a
    ? AREAS.map((area) => ({
        area,
        label: AREA_LABEL[area],
        max: AREA_MAX[area],
        before: b.areas[area],
        after: a.areas[area],
        diff: a.areas[area] - b.areas[area],
      }))
    : [];
  const priorityLine = redesignPriorityLine(b, a);
  const block = buildRedesignBlock(b, a, metricsDiff, weeklyAiFeedback);
  return {
    hasCheckupChange: !!b && !!a,
    totalBefore: b ? b.total : null,
    totalAfter: a ? a.total : null,
    totalDiff: b && a ? a.total - b.total : null,
    areas,
    bottleneckBefore: b ? b.type : null,
    bottleneckAfter: a ? a.type : null,
    weakestBefore: weakestOf(b),
    weakestAfter: weakestOf(a),
    priorityLine,
    block,
    hasData: block.length > 0,
  };
}

/** [재진단 · 다음 전략 재설계] 프롬프트 블록 (자료가 전혀 없으면 "") */
export function buildRedesignBlock(
  before?: CheckupRecord | null,
  after?: CheckupRecord | null,
  metricsDiff?: RedesignMetricsDiff[] | null,
  weeklyAiFeedback?: WeeklyAiFeedbackLite | null,
): string {
  const b = before ?? null;
  const a = after ?? null;
  const lines: string[] = [];

  if (b && a) {
    lines.push(
      `- 100점 진단 변화: ${b.total}점 → ${a.total}점 (${sig(a.total - b.total)}) · 유입 ${b.areas.inflow}→${a.areas.inflow} · 신뢰 ${b.areas.trust}→${a.areas.trust} · 전환 ${b.areas.conversion}→${a.areas.conversion} (만점 유입 30 · 신뢰 40 · 전환 30)`,
    );
    if (b.type !== a.type) {
      lines.push(
        `- 병목 유형 변화: ${bottleneckText(b.type)} → ${bottleneckText(a.type)}`,
      );
    } else {
      lines.push(`- 병목 유형: ${bottleneckText(a.type)} (유지)`);
    }
    const wb = weakestOf(b);
    const wa = weakestOf(a);
    if (wb && wa) {
      if (wb !== wa) {
        lines.push(
          `- 가장 약한 영역 변화: ${AREA_LABEL[wb]} → ${AREA_LABEL[wa]} · 이번 주 처방: ${REDESIGN_ACTION[wa]}`,
        );
      } else {
        lines.push(
          `- 가장 약한 영역: ${AREA_LABEL[wa]} (유지) · 이번 주 처방: ${REDESIGN_ACTION[wa]}`,
        );
      }
    }
    const priority = redesignPriorityLine(b, a);
    if (priority) lines.push(`- 지난주 대비 바뀐 우선순위: ${priority}`);
  } else if (a || b) {
    const r = (a ?? b) as CheckupRecord;
    const w = weakestOf(r);
    lines.push(
      `- 최신 100점 진단: ${r.total}점 (유입 ${r.areas.inflow}/30 · 신뢰 ${r.areas.trust}/40 · 전환 ${r.areas.conversion}/30) · 병목 ${bottleneckText(r.type)}${w ? ` · 가장 약한 영역 ${AREA_LABEL[w]}` : ""}`,
    );
    if (w) lines.push(`- 이번 주 처방: ${REDESIGN_ACTION[w]}`);
  }

  const moved = (metricsDiff ?? []).filter((m) => m.diff !== 0).slice(0, 6);
  if (moved.length > 0) {
    lines.push(
      `- 최근 캡처 수치 변화: ${moved
        .map(
          (m) =>
            `${m.label} ${num(m.before)}→${num(m.after)} (${sig(m.diff)})`,
        )
        .join(" · ")}`,
    );
  }

  if (weeklyAiFeedback) {
    const fb = [
      weeklyAiFeedback.summary?.trim(),
      (weeklyAiFeedback.nextAction || weeklyAiFeedback.redesignHint || "").trim(),
    ]
      .filter(Boolean)
      .join(" / ");
    if (fb) lines.push(`- 지난주 AI 성과 피드백: ${fb}`);
  }

  if (lines.length === 0) return "";
  return [
    "[재진단 · 다음 전략 재설계]",
    ...lines,
    "→ 이번 주 원고·글감·처방은 지난주와 같은 처방을 반복하지 말고, 위에서 바뀐 우선순위(가장 약한 영역·병목·수치 변화)를 첫 훅과 마지막 CTA에 먼저 반영하세요.",
  ].join("\n");
}
