import {
  leanCanvasLines,
  normalizeLeanCanvas,
} from "@/lib/leanCanvas";
import { storeSummaryText } from "@/lib/storeInfo";
import { dnaTypeForAngle, type DnaType } from "@/lib/dna";
import { compassPointAtAngle, resolveCompassAngle } from "@/lib/compass";
import {
  AREA_LABEL,
  AREA_MAX,
  BOTTLENECK_TYPES,
  areaScores,
  judgeBottleneck,
  normalizeScores,
  weakestAreaOf,
} from "@/lib/checkup";
import type {
  BottleneckType,
  CheckupArea,
  CheckupProfileAnswers,
  CheckupScores,
} from "@/types";

// /checkup 결과(가게 정보 · 비즈니스 DNA · 비즈니스 캔버스 · 100점 진단 점수)를
// 결과 리포트(/api/statement) · 5대 채널 세팅(/api/channel-kit) · 주간 글감(/api/weekly) ·
// 밀착코치(/api/chat) 프롬프트에 넣는 공용 문장으로 조립합니다. (순수 함수, 서버·브라우저 공용)

export interface CheckupScoreSummary {
  /** 0~100 */
  total: number;
  max: number;
  inflow: number;
  trust: number;
  conversion: number;
  bottleneck: BottleneckType;
  bottleneckLabel: string;
  bottleneckEmoji: string;
  bottleneckTagline: string;
  weakest: CheckupArea;
  weakestLabel: string;
  /** 이번 주 1순위 처방 1문장 */
  prescription: string;
}

export interface CheckupContext {
  /** 가게 기본 정보 한 줄 */
  storeLine: string;
  /** 비즈니스 DNA 유형 · 각도 */
  dnaLine: string;
  /** 1순위 주력 채널 */
  channelLine: string;
  /** 비즈니스 캔버스 4줄 */
  leanLines: string[];
  /** 100점 진단 점수 한 줄 (점수 없으면 "") */
  scoreLine: string;
  /** [진단 점수 · 병목] 블록 (점수 없으면 "") */
  scoreBlock: string;
  /** 점수 요약 (점수 없으면 null) */
  scores: CheckupScoreSummary | null;
  /** 프롬프트에 그대로 넣는 텍스트 블록 (비었으면 "") */
  text: string;
  dnaType: DnaType | null;
  angle: number | null;
}

/** 점수 객체에 실제 숫자가 하나라도 있는지 (빈 객체·null 제외) */
function hasAnyScore(scores: Partial<CheckupScores> | null | undefined): boolean {
  if (!scores || typeof scores !== "object") return false;
  return Object.values(scores).some((v) => typeof v === "number" && Number.isFinite(v));
}

/** 부분 점수(0~10)를 안전하게 정리해 100점 요약을 만듭니다. 숫자가 없으면 null */
export function summarizeCheckupScores(
  scores: Partial<CheckupScores> | null | undefined,
): CheckupScoreSummary | null {
  if (!hasAnyScore(scores)) return null;
  const normalized = normalizeScores(scores);
  const areas = areaScores(normalized);
  const total = areas.inflow + areas.trust + areas.conversion;
  const bottleneck = judgeBottleneck(areas);
  const weakest = weakestAreaOf(areas);
  const info = BOTTLENECK_TYPES[bottleneck];
  return {
    total,
    max: 100,
    inflow: areas.inflow,
    trust: areas.trust,
    conversion: areas.conversion,
    bottleneck,
    bottleneckLabel: info.label,
    bottleneckEmoji: info.emoji,
    bottleneckTagline: info.tagline,
    weakest,
    weakestLabel: AREA_LABEL[weakest],
    prescription: info.prescription,
  };
}

/** [진단 점수 · 병목] 프롬프트 블록 (점수 없으면 "") */
export function buildScoreBlock(score: CheckupScoreSummary | null): string {
  if (!score) return "";
  return [
    "[진단 점수 · 병목]",
    `- 100점 정밀 진단: ${score.total}점 / ${score.max}점 (유입 ${score.inflow}/${AREA_MAX.inflow} · 신뢰 ${score.trust}/${AREA_MAX.trust} · 전환 ${score.conversion}/${AREA_MAX.conversion})`,
    `- 병목 유형: ${score.bottleneckEmoji} ${score.bottleneckLabel} · ${score.bottleneckTagline}`,
    `- 가장 약한 영역: ${score.weakestLabel} · 이번 주 1순위 처방: ${score.prescription}`,
    `→ 글·문구·처방은 이 진단 점수와 병목(${score.weakestLabel} 영역)을 먼저 보완하는 방향으로 쓰세요.`,
  ].join("\n");
}

export function buildCheckupContext(
  profile: CheckupProfileAnswers | null | undefined,
  scores?: Partial<CheckupScores> | null,
): CheckupContext {
  const score = summarizeCheckupScores(scores);
  const scoreBlock = buildScoreBlock(score);
  const scoreLine = score
    ? `${score.total}점/100 (유입 ${score.inflow} · 신뢰 ${score.trust} · 전환 ${score.conversion}) · 병목 ${score.bottleneckLabel} · 약한 영역 ${score.weakestLabel}`
    : "";

  const empty: CheckupContext = {
    storeLine: "",
    dnaLine: "",
    channelLine: "",
    leanLines: [],
    scoreLine,
    scoreBlock,
    scores: score,
    text: scoreBlock,
    dnaType: null,
    angle: null,
  };
  if (!profile) return empty;

  const safeProfile: CheckupProfileAnswers = {
    ...profile,
    leanCanvas: normalizeLeanCanvas(profile.leanCanvas),
  };
  const storeLine = storeSummaryText(safeProfile.store);
  const hasDna = !!safeProfile.dna && Object.values(safeProfile.dna).some((v) => v !== 3);
  const angle = resolveCompassAngle(safeProfile, scores ?? null);
  const dnaType = dnaTypeForAngle(angle);
  const dnaLine = `${dnaType.emoji} ${dnaType.name} (${angle}°) — ${dnaType.tagline}`;
  const point = compassPointAtAngle(angle);
  const channelLine = `1순위 주력 채널 ${point.primaryChannel ?? point.channels[0]} · 2순위 ${point.channels[1]}`;
  const leanLines = leanCanvasLines(safeProfile.leanCanvas);

  const lines: string[] = [];
  if (storeLine) lines.push(`- 가게 기본 정보: ${storeLine}`);
  if (hasDna) {
    lines.push(`- 비즈니스 DNA: ${dnaLine}`);
    lines.push(`- ${channelLine}`);
  }
  for (const l of leanLines) lines.push(`- ${l}`);

  const hasLean = leanLines.length > 0;
  const mainBlock = lines.length
    ? [
        "[우리 가게 진단 결과 — 가게 기본 정보 · 비즈니스 DNA · 비즈니스 캔버스]",
        ...lines,
        hasLean
          ? "→ 글·문구·처방은 이 비즈니스 캔버스(고객의 아픈 고민 · 원하는 결과 · 한 끗 차별점 · 재방문 장치)를 손님의 언어로 녹이세요."
          : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  const text = [scoreBlock, mainBlock].filter(Boolean).join("\n\n");

  return {
    storeLine,
    dnaLine: hasDna ? dnaLine : "",
    channelLine: hasDna ? channelLine : "",
    leanLines,
    scoreLine,
    scoreBlock,
    scores: score,
    text,
    dnaType,
    angle,
  };
}

/** 비즈니스 캔버스만 간단히 꺼낼 때 (밀착코치 등) */
export function leanCanvasPromptText(profile: CheckupProfileAnswers | null | undefined): string {
  const lines = leanCanvasLines(normalizeLeanCanvas(profile?.leanCanvas));
  if (!lines.length) return "";
  return ["[우리 가게 비즈니스 캔버스 · 고객 가치 설계]", ...lines.map((l) => `- ${l}`)].join("\n");
}
