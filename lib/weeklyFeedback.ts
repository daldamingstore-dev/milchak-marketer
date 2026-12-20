import { STORAGE_KEYS } from "@/lib/brand";
import type { WeeklyFeedback, WeeklyTrend } from "@/types";

// 기록 탭 성과 피드백 루프: "이번 주 문의·저장·방문 변화 10초 체크"
// - 증가/유지/감소 + 잘된 글감 1줄을 그 주(월요일 기준)에 저장합니다.
// - 저장된 성과는 다음 콘텐츠 추천(/studio → /api/weekly)의 프롬프트에 반영됩니다.
// - 서버(route)에서는 readWeeklyFeedback(raw) 로 요청 본문의 값을 안전하게 읽습니다(순수 함수).

const DAY_MS = 86_400_000;

export const WEEKLY_TREND_LABEL: Record<WeeklyTrend, string> = {
  up: "증가",
  same: "유지",
  down: "감소",
};

export const WEEKLY_TREND_EMOJI: Record<WeeklyTrend, string> = {
  up: "📈",
  same: "➡️",
  down: "📉",
};

/** 서울 기준 오늘 YYYY-MM-DD (tracker.ts와 같은 규칙, 여기서는 server import 없이 계산) */
function todaySeoul(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
}

export function addDaysKey(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  return new Date(d.getTime() + n * DAY_MS).toISOString().slice(0, 10);
}

/** 그 날짜가 속한 주의 월요일(YYYY-MM-DD) */
export function mondayOfKey(dateKey: string = todaySeoul()): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateKey;
  const dow = d.getUTCDay(); // 0 일 ~ 6 토
  const diff = dow === 0 ? -6 : 1 - dow;
  return addDaysKey(dateKey, diff);
}

export function currentWeekKey(): string {
  return mondayOfKey(todaySeoul());
}

/** 요청 본문·저장값을 안전하게 정리. 모양이 틀리면 null */
export function readWeeklyFeedback(raw: unknown): WeeklyFeedback | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const trend: WeeklyTrend | null =
    o.trend === "up" || o.trend === "same" || o.trend === "down" ? o.trend : null;
  const weekOf = typeof o.weekOf === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.weekOf) ? o.weekOf : "";
  if (!trend || !weekOf) return null;
  const bestTopic =
    typeof o.bestTopic === "string" ? Array.from(o.bestTopic.trim()).slice(0, 80).join("") : "";
  return {
    weekOf,
    trend,
    bestTopic,
    savedAt: typeof o.savedAt === "string" ? o.savedAt : new Date().toISOString(),
  };
}

export type WeeklyFeedbackMap = Record<string, WeeklyFeedback>;

export function readWeeklyFeedbacks(): WeeklyFeedbackMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.weeklyFeedback);
    const obj = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const out: WeeklyFeedbackMap = {};
    if (!obj || typeof obj !== "object") return out;
    for (const [k, v] of Object.entries(obj)) {
      const fb = readWeeklyFeedback({ ...(v as object), weekOf: k });
      if (fb) out[k] = fb;
    }
    return out;
  } catch {
    return {};
  }
}

/** 가장 최근 주(월요일) 기준 성과 체크 1건 */
export function latestWeeklyFeedback(): WeeklyFeedback | null {
  const all = readWeeklyFeedbacks();
  const keys = Object.keys(all).sort();
  if (!keys.length) return null;
  return all[keys[keys.length - 1]] ?? null;
}

export function saveWeeklyFeedback(input: {
  weekOf: string;
  trend: WeeklyTrend;
  bestTopic: string;
}): WeeklyFeedback {
  const fb: WeeklyFeedback = {
    weekOf: input.weekOf,
    trend: input.trend,
    bestTopic: Array.from(input.bestTopic.trim()).slice(0, 80).join(""),
    savedAt: new Date().toISOString(),
  };
  try {
    const all = readWeeklyFeedbacks();
    all[fb.weekOf] = fb;
    localStorage.setItem(STORAGE_KEYS.weeklyFeedback, JSON.stringify(all));
  } catch {
    // 저장 공간이 없어도 화면은 그대로
  }
  return fb;
}

/** 프롬프트·화면 안내용 한 줄 */
export function weeklyFeedbackLine(fb: WeeklyFeedback | null | undefined): string {
  if (!fb) return "";
  const trend = WEEKLY_TREND_LABEL[fb.trend];
  return fb.bestTopic
    ? `이번 주 문의·저장·방문 흐름: ${trend} · 잘된 글감: "${fb.bestTopic}"`
    : `이번 주 문의·저장·방문 흐름: ${trend}`;
}
