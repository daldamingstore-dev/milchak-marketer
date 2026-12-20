import { ruleActions } from "@/lib/actions";
import statementMock from "@/data/statement.mock.json";
import reportMock from "@/data/report.mock.json";
import { buildBrief } from "@/lib/brief";
import {
  AREA_LABELS,
  findBannedWords,
  scoreBottleneck,
} from "@/lib/bottleneck";
import { buildMatrix } from "@/lib/matrix";
import type {
  AeoCheckItem,
  DiagnosisReport,
  ProfileCopy,
  Statement,
  StatementBrand,
  StatementResponse,
  StatementType,
  WeeklyTopic,
} from "@/types";
import type { LlmImage } from "./llm";
import { generateReport } from "./report";
import { suggestStatements } from "./statement";
import { exampleTopics, generateWeekly } from "./weekly";

// 한 번 진단 = AI 3번을 동시에 부릅니다(한 문장 3안 · 리포트 · 이번 주 글감).
// 실패한 칸은 예시로 채우고 report.examples 에 표시합니다(빈 칸 0개). 점수는 규칙으로 계산합니다.

export interface DiagnosisRun {
  response: StatementResponse;
  /** 한 문장 3안을 만든 모델(사용 기록용) */
  model: string;
  /** 세 호출 중 가장 오래 걸린 시간 */
  ms: number;
}

const EXAMPLE_STATEMENTS = {
  statements: statementMock.statements as Statement[],
  recommended: statementMock.recommended as StatementType,
  rubric: statementMock.rubric,
};

/** 글감 호출에 넘길 이번 주 초점: 숫자로만 먼저 매긴 단계별 점수(붙여 넣은 글 판정 전) */
export function weeklyFocus(brand: StatementBrand): string {
  const pre = scoreBottleneck(brand, null, null);
  return `${(["inflow", "trust", "conversion"] as const)
    .map((a) => `${AREA_LABELS[a]} ${pre.areas[a].score}/5`)
    .join(
      " · ",
    )} — 가장 약한 단계: ${AREA_LABELS[pre.top]}. 이번 달 목표: ${brand.q6 || "입력 없음"}`;
}

export async function runDiagnosis(
  brand: StatementBrand,
  captures: LlmImage[] = [],
  /** /checkup 결과 프롬프트 블록 (가게 정보 · 비즈니스 DNA · 비즈니스 캔버스) */
  checkupContext = "",
): Promise<DiagnosisRun> {
  const focus = weeklyFocus(brand);

  const [st, rp, wk] = await Promise.all([
    suggestStatements(brand),
    generateReport(brand, captures, checkupContext),
    generateWeekly(brand, focus, { context: checkupContext }),
  ]);

  const statementsFailed =
    st.response.fallback || st.response.statements.length === 0;
  const base: StatementResponse = statementsFailed
    ? { ...st.response, ...EXAMPLE_STATEMENTS, fallback: true }
    : st.response;

  const bottleneck = scoreBottleneck(
    brand,
    rp.value?.checks ?? null,
    rp.value?.prescriptions ?? null,
  );
  const profile: ProfileCopy = rp.value?.profile ?? reportMock.profile;
  const aeo: AeoCheckItem[] =
    rp.value?.aeo ?? (reportMock.aeo as AeoCheckItem[]);
  const weekly: WeeklyTopic[] = wk.value ?? exampleTopics();
  const toneRules = rp.value?.toneRules ?? reportMock.toneRules;
  const mm = reportMock.matrix;
  const matrix =
    rp.value?.matrix ??
    buildMatrix(
      mm.scope === "national" ? "national" : "local",
      mm.style === "mood" ? "mood" : "proof",
      mm.reason,
      mm.tips,
    );

  // AI가 실패하면 예시 가게의 글이 아니라, 고른 채널·시간에 맞춘 기본 처방을 씁니다.
  const actions = rp.value?.actions ?? ruleActions(brand, matrix);

  const recommended =
    base.statements.find((s) => s.type === base.recommended)?.text ??
    base.statements[0]?.text ??
    "";
  const brief = buildBrief({
    brand,
    statement: statementsFailed ? "" : recommended,
    bottleneck,
    toneRules,
    matrix: rp.value ? matrix : null,
    extra: checkupContext
      ? checkupContext
          .split("\n")
          .map((l) => l.replace(/^[-→]\s*/, "").trim())
          .filter((l) => l && !l.startsWith("["))
      : [],
  });

  // 금지어 검수: 화면에 나가는 AI 결과 전체
  const banned = findBannedWords(
    [
      ...base.statements.map((s) => s.text),
      profile.instagram,
      profile.naverPlace,
      ...weekly.flatMap((t) => [
        t.title,
        t.why,
        ...Object.values(t.posts).flatMap((p) =>
          p
            ? [
                p.title ?? "",
                p.text,
                ...(p.extras ?? []).flatMap((x) => x.items),
              ]
            : [],
        ),
        ...(t.cards ?? []).flatMap((c) => [c.title, c.body]),
      ]),
      ...aeo.map((a) => a.tip ?? ""),
      matrix.reason,
      ...matrix.channels.map((c) => c.tip),
      bottleneck.prescription,
      ...actions.flatMap((a) => [a.what, a.where, a.how]),
      rp.value?.account?.summary ?? "",
      ...(rp.value?.account?.problems ?? []),
    ].join("\n"),
  );

  const report: DiagnosisReport = {
    bottleneck,
    matrix,
    actions,
    account: rp.value?.account,
    banned: { count: banned.length, found: banned },
    profile,
    weekly,
    aeo,
    brief,
    examples: {
      statements: statementsFailed,
      profile: !rp.value,
      weekly: !wk.value,
      aeo: !rp.value,
      matrix: !rp.value,
      actions: !rp.value,
    },
  };

  const usage = {
    input: st.response.usage.input + rp.usage.input + wk.usage.input,
    output: st.response.usage.output + rp.usage.output + wk.usage.output,
  };
  return {
    response: { ...base, usage, report },
    model: st.model,
    ms: Math.max(st.ms, rp.ms, wk.ms),
  };
}
