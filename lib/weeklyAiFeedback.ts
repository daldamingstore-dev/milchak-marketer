"use client";

import { STORAGE_KEYS } from "@/lib/brand";

// 주간 AI 성과 피드백 리포트 (⑥ → ⑦ 연결)
// - POST /api/weekly-feedback 응답(report)을 이 기기에 저장합니다.
// - 저장한 결과는 다음 주 원고·글감 프롬프트의 [재진단 · 다음 전략 재설계] 블록으로 들어갑니다.

export const WEEKLY_AI_FEEDBACK_EVENT = "milchak:weekly-ai-feedback-changed";

export interface WeeklyAiFeedbackReport {
  summary: string;
  wins: string[];
  bottlenecks: string[];
  nextAction: string;
  redesignHint: string;
}

export interface StoredWeeklyAiFeedback extends WeeklyAiFeedbackReport {
  /** 그 주 월요일(YYYY-MM-DD) */
  weekOf: string;
  /** 저장 시각 ISO */
  at: string;
  /** ai = AI가 만든 리포트, rule = 실패 시 규칙 기반 요약 */
  source: "ai" | "rule";
}

function str(v: unknown, max = 600): string {
  return typeof v === "string" ? Array.from(v.trim()).slice(0, max).join("") : "";
}

function strList(v: unknown, maxItems = 5, max = 200): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => str(x, max))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function readWeeklyAiFeedbackReport(
  raw: unknown,
): WeeklyAiFeedbackReport | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const summary = str(o.summary);
  const nextAction = str(o.nextAction);
  const redesignHint = str(o.redesignHint);
  if (!summary && !nextAction && !redesignHint) return null;
  return {
    summary,
    wins: strList(o.wins),
    bottlenecks: strList(o.bottlenecks),
    nextAction,
    redesignHint,
  };
}

export function readStoredWeeklyAiFeedback(): StoredWeeklyAiFeedback | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.weeklyAiFeedback);
    if (!raw) return null;
    const o = JSON.parse(raw) as Record<string, unknown> | null;
    if (!o || typeof o !== "object") return null;
    const report = readWeeklyAiFeedbackReport(o);
    if (!report) return null;
    return {
      ...report,
      weekOf: typeof o.weekOf === "string" ? o.weekOf : "",
      at: typeof o.at === "string" ? o.at : "",
      source: o.source === "rule" ? "rule" : "ai",
    };
  } catch {
    return null;
  }
}

export function saveStoredWeeklyAiFeedback(
  input: WeeklyAiFeedbackReport & { weekOf: string; source: "ai" | "rule" },
): StoredWeeklyAiFeedback | null {
  if (typeof window === "undefined") return null;
  const report = readWeeklyAiFeedbackReport(input);
  if (!report) return null;
  const stored: StoredWeeklyAiFeedback = {
    ...report,
    weekOf: input.weekOf,
    at: new Date().toISOString(),
    source: input.source === "rule" ? "rule" : "ai",
  };
  try {
    localStorage.setItem(
      STORAGE_KEYS.weeklyAiFeedback,
      JSON.stringify(stored),
    );
  } catch {
    // 저장 공간이 없어도 화면은 그대로
  }
  window.dispatchEvent(new CustomEvent(WEEKLY_AI_FEEDBACK_EVENT));
  return stored;
}

/** 가장 최근 주간 AI 피드백 1건 (없으면 null) */
export function latestWeeklyAiFeedback(): StoredWeeklyAiFeedback | null {
  return readStoredWeeklyAiFeedback();
}
