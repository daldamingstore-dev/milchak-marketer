"use client";

import { STORAGE_KEYS } from "@/lib/brand";
import { readSavedCompass } from "@/lib/compass";
import { matrixPlanForAngle, type MatrixPlan } from "@/lib/matrixPlan";
import { currentWeekKey } from "@/lib/weeklyFeedback";

// 밀착 매트릭스(④ 이번 주 실행표) 실행 체크 저장
// - 항목마다 체크박스로 완료 표시 → localStorage `milchak:matrix-checks-v1` 에 그 주(월요일 기준)만 저장
// - 완료율은 ⑥ 주간 AI 성과 피드백 · ⑦ 다음 전략 재설계 입력(matrixCheckSummary)으로 전달됩니다.
// - id = `${분면}|${채널}|${항목번호}` 라서 나침반 분면이 바뀌면 새 항목으로 시작합니다.

export const MATRIX_CHECKS_KEY = STORAGE_KEYS.matrixChecks;
export const MATRIX_CHECKS_EVENT = "milchak:matrix-checks-changed";

export interface MatrixCheckState {
  /** 그 주 월요일 YYYY-MM-DD */
  weekOf: string;
  /** 체크된 항목 id 목록 */
  checked: string[];
  updatedAt: string;
}

interface StoredShape {
  weekOf: string;
  checked: Record<string, true>;
  updatedAt: string;
}

export function matrixItemId(
  quadrant: string,
  channelKey: string,
  index: number,
): string {
  return `${quadrant}|${channelKey}|${index}`;
}

/** 이번 주(월요일 기준) 체크 상태. 지난주에 체크한 값은 자동으로 비웁니다. */
export function readMatrixChecks(weekOf: string = currentWeekKey()): MatrixCheckState {
  if (typeof window === "undefined") {
    return { weekOf, checked: [], updatedAt: "" };
  }
  try {
    const raw = localStorage.getItem(MATRIX_CHECKS_KEY);
    if (!raw) return { weekOf, checked: [], updatedAt: "" };
    const o = JSON.parse(raw) as Partial<StoredShape> | null;
    if (!o || o.weekOf !== weekOf || !o.checked || typeof o.checked !== "object") {
      return { weekOf, checked: [], updatedAt: "" };
    }
    const checked = Object.keys(o.checked).filter(
      (k) => (o.checked as Record<string, unknown>)[k] === true,
    );
    return {
      weekOf,
      checked,
      updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : "",
    };
  } catch {
    return { weekOf, checked: [], updatedAt: "" };
  }
}

export function setMatrixCheck(id: string, on: boolean): MatrixCheckState {
  const weekOf = currentWeekKey();
  const cur = readMatrixChecks(weekOf);
  const set = new Set(cur.checked);
  if (on) set.add(id);
  else set.delete(id);
  const checked = [...set].sort();
  const updatedAt = new Date().toISOString();
  if (typeof window !== "undefined") {
    const stored: StoredShape = {
      weekOf,
      checked: Object.fromEntries(checked.map((k) => [k, true as const])),
      updatedAt,
    };
    try {
      localStorage.setItem(MATRIX_CHECKS_KEY, JSON.stringify(stored));
    } catch {
      // 저장 공간이 없어도 화면은 그대로
    }
    window.dispatchEvent(new CustomEvent(MATRIX_CHECKS_EVENT));
  }
  return { weekOf, checked, updatedAt };
}

export interface MatrixCheckSummary {
  weekOf: string;
  done: number;
  total: number;
  /** 0~100 정수 */
  rate: number;
  doneItems: string[];
  remainingItems: string[];
}

/** 이번 주 매트릭스 실행표의 완료 수·완료율·완료/남은 항목 */
export function matrixCheckSummary(
  plan: MatrixPlan,
  state?: MatrixCheckState,
): MatrixCheckSummary {
  const st = state ?? readMatrixChecks();
  const set = new Set(st.checked);
  const doneItems: string[] = [];
  const remainingItems: string[] = [];
  let total = 0;
  for (const ch of plan.channels) {
    ch.fills.forEach((f, i) => {
      total += 1;
      const id = matrixItemId(plan.quadrant, ch.key, i);
      const label = `${ch.label}: ${f}`;
      if (set.has(id)) doneItems.push(label);
      else remainingItems.push(label);
    });
  }
  const done = doneItems.length;
  return {
    weekOf: st.weekOf,
    done,
    total,
    rate: total > 0 ? Math.round((done / total) * 100) : 0,
    doneItems,
    remainingItems,
  };
}

/** ⑥·⑦ 프롬프트로 보낼 텍스트 (완료율 + 완료/남음 항목) */
export function matrixSummaryText(
  plan: MatrixPlan,
  state?: MatrixCheckState,
): string {
  const s = matrixCheckSummary(plan, state);
  const lines = [
    `이번 주 밀착 매트릭스 실행 체크: ${s.done}/${s.total} 완료 (${s.rate}%)`,
  ];
  if (s.doneItems.length > 0) {
    lines.push(`- 완료한 실행: ${s.doneItems.slice(0, 6).join(" / ")}`);
  }
  if (s.remainingItems.length > 0) {
    lines.push(`- 아직 남은 실행: ${s.remainingItems.slice(0, 6).join(" / ")}`);
  }
  return lines.join("\n");
}

/** 저장된 나침반 각도 기준 이번 주 매트릭스 요약 텍스트 (나침반이 없으면 "") */
export function currentMatrixSummaryText(): string {
  const compass = readSavedCompass();
  if (!compass) return "";
  return matrixSummaryText(matrixPlanForAngle(compass.angle));
}

/** ⑥ 주간 AI 성과 피드백 body 로 보내는 구조화 요약 */
export function currentMatrixSummaryPayload(): {
  text: string;
  done: number;
  total: number;
  rate: number;
  remaining: string[];
} | null {
  const compass = readSavedCompass();
  if (!compass) return null;
  const plan = matrixPlanForAngle(compass.angle);
  const s = matrixCheckSummary(plan);
  return {
    text: matrixSummaryText(plan),
    done: s.done,
    total: s.total,
    rate: s.rate,
    remaining: s.remainingItems.slice(0, 5),
  };
}

/** 매트릭스 체크가 바뀌거나 다른 탭에서 저장되면 다시 읽도록 구독합니다. */
export function subscribeMatrixChecks(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => cb();
  window.addEventListener(MATRIX_CHECKS_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(MATRIX_CHECKS_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
