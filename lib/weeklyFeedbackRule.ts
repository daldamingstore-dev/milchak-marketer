import { REDESIGN_ACTION } from "@/lib/redesign";
import type { CheckupArea, WeeklyTrend } from "@/types";

// ⑥ 주간 AI 성과 피드백 리포트 · 입력 정리 · 프롬프트 문장 · 규칙 기반 폴백 (순수 함수, 서버·브라우저 공용)
// AI 호출이 실패하면 이 규칙 기반 요약을 돌려주고 한도는 차감하지 않습니다.

export interface WeeklyFeedbackMetricLite {
  /** 채널 표시 이름 (예: 인스타그램) */
  platform: string;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  saves?: number | null;
  shares?: number | null;
  reach?: number | null;
  inquiries_or_clicks?: number | null;
  note_quote?: string | null;
  at?: string;
}

export interface WeeklyFeedbackDiffLite {
  label: string;
  before: number;
  after: number;
  diff: number;
  unit?: string;
}

export interface WeeklyFeedbackInput {
  weekOf: string;
  metrics: WeeklyFeedbackMetricLite[];
  diffMetrics: WeeklyFeedbackDiffLite[];
  /** 매트릭스 실행 체크 요약 텍스트 (완료율·완료/남음 항목) */
  matrixCheckSummary: string;
  matrixDone: number | null;
  matrixTotal: number | null;
  matrixRemaining: string[];
  trend: WeeklyTrend | null;
  bestTopic: string;
  /** 최신 100점 진단 요약 (점수·병목·약한 영역) */
  checkupSummary: string;
  weakestArea: CheckupArea | null;
  weakestLabel: string;
}

export interface WeeklyFeedbackReport {
  summary: string;
  wins: string[];
  bottlenecks: string[];
  nextAction: string;
  redesignHint: string;
}

const TREND_WORD: Record<WeeklyTrend, string> = {
  up: "증가",
  same: "유지",
  down: "감소",
};

const METRIC_LABELS: { key: keyof WeeklyFeedbackMetricLite; label: string; unit: string }[] = [
  { key: "views", label: "조회수", unit: "회" },
  { key: "likes", label: "좋아요", unit: "개" },
  { key: "comments", label: "댓글", unit: "개" },
  { key: "saves", label: "저장", unit: "개" },
  { key: "shares", label: "공유", unit: "개" },
  { key: "reach", label: "도달", unit: "명" },
  { key: "inquiries_or_clicks", label: "문의·클릭", unit: "건" },
];

const num = (n: number): string => n.toLocaleString("ko-KR");
const signed = (n: number): string => (n > 0 ? `+${num(n)}` : num(n));

function metricLine(m: WeeklyFeedbackMetricLite): string {
  const parts = METRIC_LABELS.filter(
    (f) => typeof m[f.key] === "number" && Number.isFinite(m[f.key] as number),
  ).map((f) => `${f.label} ${num(m[f.key] as number)}${f.unit}`);
  if (m.note_quote) parts.push(`후기 인용 "${m.note_quote}"`);
  return `${m.platform}: ${parts.join(" · ") || "숫자 없음"}`;
}

/** AI 프롬프트로 보낼 [이번 주 성과 데이터] 블록 */
export function weeklyFeedbackUserPrompt(input: WeeklyFeedbackInput): string {
  const lines: string[] = ["[이번 주 성과 데이터]"];
  lines.push(`- 주간 체감(문의·저장·방문): ${input.trend ? TREND_WORD[input.trend] : "아직 체크 전"}`);
  if (input.bestTopic) lines.push(`- 잘된 글감: "${input.bestTopic}"`);
  if (input.checkupSummary) lines.push(`- 최신 100점 진단: ${input.checkupSummary}`);
  if (input.metrics.length > 0) {
    lines.push(`- 최근 캡처 수치 ${input.metrics.length}건:`);
    input.metrics.forEach((m, i) => lines.push(`  ${i + 1}) ${metricLine(m)}`));
  } else {
    lines.push("- 최근 캡처 수치: 아직 기록 없음");
  }
  const moved = input.diffMetrics.filter((d) => d.diff !== 0);
  if (moved.length > 0) {
    lines.push(
      `- 직전 캡처 대비 변화: ${moved
        .map(
          (d) =>
            `${d.label} ${num(d.before)}→${num(d.after)} (${signed(d.diff)}${d.unit ?? ""})`,
        )
        .join(" · ")}`,
    );
  } else {
    lines.push("- 직전 캡처 대비 변화: 비교할 캡처 2건이 아직 없음");
  }
  lines.push(
    input.matrixCheckSummary
      ? `- 밀착 매트릭스 실행 체크: ${input.matrixCheckSummary.replace(/\n/g, " / ")}`
      : "- 밀착 매트릭스 실행 체크: 아직 체크 기록 없음",
  );
  lines.push(
    "",
    "위 데이터만으로 이번 주 성과 피드백 리포트(JSON)를 써 주세요. summary 1~2문장, wins 2~4개, bottlenecks 1~3개, nextAction 1문장, redesignHint 1문장.",
  );
  return lines.join("\n");
}

/** AI가 실패했을 때 쓰는 규칙 기반 요약. 숫자·체크·진단을 그대로 인용합니다. */
export function buildRuleBasedWeeklyFeedback(
  input: WeeklyFeedbackInput,
): WeeklyFeedbackReport {
  const wins: string[] = [];
  const bottlenecks: string[] = [];
  const positives = input.diffMetrics.filter((d) => d.diff > 0).slice(0, 3);
  const negatives = input.diffMetrics.filter((d) => d.diff < 0).slice(0, 2);

  for (const p of positives) {
    wins.push(
      `${p.label} ${num(p.before)}→${num(p.after)} (${signed(p.diff)}${p.unit ?? ""})`,
    );
  }
  const quote = [...input.metrics]
    .reverse()
    .find((m) => typeof m.note_quote === "string" && m.note_quote.trim())
    ?.note_quote;
  if (quote) wins.push(`손님 후기 인용: "${quote.trim()}"`);
  if (input.bestTopic.trim()) wins.push(`잘된 글감: ${input.bestTopic.trim()}`);
  if (input.matrixDone !== null && input.matrixTotal && input.matrixDone > 0) {
    wins.push(`매트릭스 실행 ${input.matrixDone}/${input.matrixTotal} 완료`);
  }

  for (const n of negatives) {
    bottlenecks.push(
      `${n.label} ${num(n.before)}→${num(n.after)} (${signed(n.diff)}${n.unit ?? ""})`,
    );
  }
  const remainingMatrix =
    input.matrixDone !== null && input.matrixTotal
      ? input.matrixTotal - input.matrixDone
      : 0;
  if (remainingMatrix > 0) {
    bottlenecks.push(
      `매트릭스 실행 ${remainingMatrix}개 남음 (${input.matrixDone}/${input.matrixTotal} 완료)`,
    );
  }
  if (input.trend === "down") bottlenecks.push("주간 문의·저장·방문 흐름이 줄었어요");
  if (input.weakestLabel) bottlenecks.push(`진단 약한 영역: ${input.weakestLabel}`);

  if (wins.length === 0) {
    wins.push(
      input.metrics.length > 0
        ? `이번 주 저장한 캡처 ${input.metrics.length}건이 새 기준선이 됐어요`
        : "아직 캡처 기록 전이에요. 다음 글부터 수치를 남겨 보세요",
    );
  }
  if (bottlenecks.length === 0) {
    bottlenecks.push(
      input.metrics.length > 1
        ? "뚜렷하게 줄어든 수치는 없어요. 다음 캡처에서 변화를 확인해요"
        : "비교할 캡처가 아직 부족해 병목을 단정하지 않았어요",
    );
  }

  const summaryParts: string[] = [];
  if (positives.length > 0) {
    summaryParts.push(
      `직전 캡처보다 ${positives.map((p) => `${p.label} ${signed(p.diff)}${p.unit ?? ""}`).join(", ")} 늘었어요`,
    );
  } else if (negatives.length > 0) {
    summaryParts.push(
      `${negatives.map((n) => `${n.label} ${signed(n.diff)}${n.unit ?? ""}`).join(", ")} 줄었어요`,
    );
  } else if (input.metrics.length > 0) {
    summaryParts.push(`이번 주 캡처 ${input.metrics.length}건을 기준선으로 잡았어요`);
  } else {
    summaryParts.push("이번 주에는 아직 성과 캡처가 없어요");
  }
  if (input.matrixDone !== null && input.matrixTotal) {
    summaryParts.push(`매트릭스 실행은 ${input.matrixDone}/${input.matrixTotal} 완료예요`);
  }
  if (input.checkupSummary) summaryParts.push(`최신 진단은 ${input.checkupSummary}`);
  const summary = `${summaryParts.join(". ")}.`;

  let nextAction: string;
  if (remainingMatrix > 0 && input.matrixRemaining.length > 0) {
    nextAction = `밀착 매트릭스 남은 실행 1개부터 끝내 보세요: ${input.matrixRemaining[0]}`;
  } else if (input.weakestArea) {
    nextAction = `${input.weakestLabel} 영역부터 보완하세요. ${REDESIGN_ACTION[input.weakestArea]}.`;
  } else if (negatives.length > 0) {
    nextAction = `줄어든 ${negatives[0].label}을(를) 되돌리려면 이번 주 글의 첫 훅과 마지막 CTA를 바꿔 한 편 더 올려 보세요.`;
  } else if (input.bestTopic.trim()) {
    nextAction = `잘된 글감 "${input.bestTopic.trim()}"의 결을 살려 같은 주제로 후속 글감 1편을 더 써 보세요.`;
  } else {
    nextAction = "이번 주 올린 글 중 반응이 좋았던 1개를 골라 첫 훅과 마지막 CTA만 바꿔 다시 올려 보세요.";
  }

  const redesignHint = input.weakestArea
    ? `${input.weakestLabel} 영역을 이번 주 1순위로 두고, 다음 원고의 첫 훅과 마지막 CTA에 반영하세요.`
    : "이번 주 잘된 글감의 결을 다음 주 첫 글감으로 이어가세요.";

  return { summary, wins: wins.slice(0, 4), bottlenecks: bottlenecks.slice(0, 3), nextAction, redesignHint };
}

function str(v: unknown, max: number): string {
  return typeof v === "string"
    ? Array.from(v.replace(/[ \t]+/g, " ").trim()).slice(0, max).join("")
    : "";
}

function strList(v: unknown, maxItems: number, max: number): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => str(x, max))
    .filter(Boolean)
    .slice(0, maxItems);
}

/** AI 응답(JSON)을 안전하게 읽어 리포트 모양으로 정리. 핵심 칸이 비면 null */
export function readWeeklyFeedbackReport(raw: unknown): WeeklyFeedbackReport | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const summary = str(o.summary, 400);
  const nextAction = str(o.nextAction, 300);
  const redesignHint = str(o.redesignHint, 300);
  if (!summary || !nextAction || !redesignHint) return null;
  const wins = strList(o.wins, 4, 200);
  const bottlenecks = strList(o.bottlenecks, 3, 200);
  if (wins.length === 0 || bottlenecks.length === 0) return null;
  return { summary, wins, bottlenecks, nextAction, redesignHint };
}
