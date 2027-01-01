"use client";

import { STORAGE_KEYS } from "@/lib/brand";
import {
  latestOf,
  readCheckupRecord,
  sortCheckups,
} from "@/lib/checkup";
import { diffMetrics, readMetrics } from "@/lib/metrics";
import {
  compareRedesign,
  type RedesignComparison,
  type RedesignMetricsDiff,
} from "@/lib/redesign";
import { latestWeeklyAiFeedback } from "@/lib/weeklyAiFeedback";
import type { CheckupRecord } from "@/types";

// 브라우저(localStorage)에서 재설계 재료를 모으는 헬퍼 (⑦ ↻)
// - 진단 기록(milchak:checkups-v1)의 Before/After
// - 최근 캡처 수치 변화(milchak:metrics-v1)
// - 주간 AI 성과 피드백 마지막 결과(milchak:weekly-ai-feedback-v1)
// 서버로 보내는 [재진단 · 다음 전략 재설계] 블록과 화면 배지에 같이 씁니다.

export const REDESIGN_LOCAL_EVENT = "milchak:redesign-local-changed";

export function readLocalCheckups(): CheckupRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.checkups);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(list)) return [];
    return sortCheckups(
      list
        .map(readCheckupRecord)
        .filter((r): r is CheckupRecord => r !== null),
    );
  } catch {
    return [];
  }
}

/** 최근 캡처 2건의 숫자 변화 (2건 미만이면 빈 배열) */
export function latestMetricsDiff(): RedesignMetricsDiff[] {
  const list = readMetrics();
  if (list.length < 2) return [];
  const prev = list[list.length - 2];
  const last = list[list.length - 1];
  return diffMetrics(prev, last).map((c) => ({
    label: c.label,
    before: c.before,
    after: c.after,
    diff: c.diff,
    unit: c.unit,
  }));
}

/** 기기에 있는 재료로 만든 재설계 비교 요약 (재료가 전혀 없으면 null) */
export function readLocalRedesign(): RedesignComparison | null {
  if (typeof window === "undefined") return null;
  const records = readLocalCheckups();
  const before = latestOf(records, "before");
  const after = latestOf(records, "after");
  const metrics = latestMetricsDiff();
  const fb = latestWeeklyAiFeedback();
  if (!before && !after && metrics.length === 0 && !fb) return null;
  const result = compareRedesign(before, after, metrics, fb);
  return result;
}

/** 서버 프롬프트로 보낼 [재진단 · 다음 전략 재설계] 블록 (없으면 "") */
export function localRedesignBlock(): string {
  return readLocalRedesign()?.block ?? "";
}
