import {
  leanCanvasLines,
  normalizeLeanCanvas,
} from "@/lib/leanCanvas";
import { storeSummaryText } from "@/lib/storeInfo";
import { dnaTypeForAngle, type DnaType } from "@/lib/dna";
import { compassPointAtAngle, resolveCompassAngle } from "@/lib/compass";
import type { CheckupProfileAnswers, CheckupScores } from "@/types";

// /checkup 결과(가게 정보 · 비즈니스 DNA · 비즈니스 캔버스)를
// 결과 리포트(/api/statement) · 4대 채널 세팅(/api/channel-kit) · 주간 글감(/api/weekly) ·
// 밀착코치(/api/chat) 프롬프트에 넣는 공용 문장으로 조립합니다. (순수 함수, 서버·브라우저 공용)

export interface CheckupContext {
  /** 가게 기본 정보 한 줄 */
  storeLine: string;
  /** 비즈니스 DNA 유형 · 각도 */
  dnaLine: string;
  /** 1순위 주력 채널 */
  channelLine: string;
  /** 비즈니스 캔버스 4줄 */
  leanLines: string[];
  /** 프롬프트에 그대로 넣는 텍스트 블록 (비었으면 "") */
  text: string;
  dnaType: DnaType | null;
  angle: number | null;
}

export function buildCheckupContext(
  profile: CheckupProfileAnswers | null | undefined,
  scores?: Partial<CheckupScores> | null,
): CheckupContext {
  const empty: CheckupContext = {
    storeLine: "",
    dnaLine: "",
    channelLine: "",
    leanLines: [],
    text: "",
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
  const text = lines.length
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

  return {
    storeLine,
    dnaLine: hasDna ? dnaLine : "",
    channelLine: hasDna ? channelLine : "",
    leanLines,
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
