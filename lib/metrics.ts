"use client";

import { activeStoreId } from "@/lib/stores";

// 캡처 1장 → 숫자 자동 읽기 결과 누적 (2027-01-01)
// - /api/metrics/parse 가 뽑아 준 JSON 을 [맞아요 · 저장] 1탭으로 매장별 metrics[] 에 쌓습니다.
// - 보이지 않는 항목은 null 그대로 둡니다(없는 숫자를 지어내지 않음).
// - 최근 캡처 수치는 다음 글 생성의 {{recent_metrics}} 슬롯에 들어가 반영됩니다.

export const METRICS_KEY = "milchak:metrics-v1";
export const METRICS_CHANGED_EVENT = "milchak:metrics-changed";

export type MetricPlatform =
  | "instagram"
  | "naver_place"
  | "carrot"
  | "google"
  | "threads"
  | "blog"
  | "unknown";

export interface MetricEntry {
  id: string;
  /** 캡처에서 읽은 날(저장 시각) ISO */
  at: string;
  platform: MetricPlatform;
  views: number | null;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  shares: number | null;
  reach: number | null;
  inquiries_or_clicks: number | null;
  /** 후기 캡처의 핵심 칭찬 1줄(없으면 null) */
  note_quote: string | null;
  confidence: "high" | "medium" | "low" | null;
}

export type MetricNumberKey =
  | "views"
  | "likes"
  | "comments"
  | "saves"
  | "shares"
  | "reach"
  | "inquiries_or_clicks";

export const METRIC_FIELDS: { key: MetricNumberKey; label: string; unit: string }[] = [
  { key: "views", label: "조회수", unit: "회" },
  { key: "likes", label: "좋아요", unit: "개" },
  { key: "comments", label: "댓글", unit: "개" },
  { key: "saves", label: "저장", unit: "개" },
  { key: "shares", label: "공유", unit: "개" },
  { key: "reach", label: "도달", unit: "명" },
  { key: "inquiries_or_clicks", label: "문의·클릭", unit: "건" },
];

export const PLATFORM_LABELS: Record<MetricPlatform, string> = {
  instagram: "인스타그램",
  naver_place: "네이버 플레이스",
  carrot: "당근 비즈프로필",
  google: "구글 비즈니스",
  threads: "스레드",
  blog: "네이버 블로그",
  unknown: "채널 모름",
};

export type ParsedMetrics = {
  platform?: string | null;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  saves?: number | null;
  shares?: number | null;
  reach?: number | null;
  inquiries_or_clicks?: number | null;
  note_quote?: string | null;
  confidence?: string | null;
};

const numOrNull = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 9_999_999
    ? Math.round(v)
    : null;

function platformOf(v: unknown): MetricPlatform {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (s in PLATFORM_LABELS) return s as MetricPlatform;
  if (s === "naver" || s === "place" || s === "naver_place") return "naver_place";
  if (s === "daangn" || s === "karrot") return "carrot";
  if (s === "google_business" || s === "gbp") return "google";
  return "unknown";
}

export function normalizeMetric(raw: unknown): MetricEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const entry: MetricEntry = {
    id: typeof o.id === "string" && o.id ? o.id : `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: typeof o.at === "string" && o.at ? o.at : new Date().toISOString(),
    platform: platformOf(o.platform),
    views: numOrNull(o.views),
    likes: numOrNull(o.likes),
    comments: numOrNull(o.comments),
    saves: numOrNull(o.saves),
    shares: numOrNull(o.shares),
    reach: numOrNull(o.reach),
    inquiries_or_clicks: numOrNull(o.inquiries_or_clicks),
    note_quote:
      typeof o.note_quote === "string" && o.note_quote.trim()
        ? o.note_quote.trim().slice(0, 160)
        : null,
    confidence:
      o.confidence === "high" || o.confidence === "medium" || o.confidence === "low"
        ? o.confidence
        : null,
  };
  const hasAny = METRIC_FIELDS.some((f) => entry[f.key] !== null) || !!entry.note_quote;
  return hasAny ? entry : null;
}

type MetricsMap = Record<string, MetricEntry[]>;

function readMap(): MetricsMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(METRICS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const map: MetricsMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(v)) continue;
      map[k] = v
        .map(normalizeMetric)
        .filter((x): x is MetricEntry => x !== null);
    }
    return map;
  } catch {
    return {};
  }
}

function writeMap(map: MetricsMap) {
  try {
    localStorage.setItem(METRICS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(METRICS_CHANGED_EVENT, { detail: map }));
  }
}

/** 매장 하나의 캡처 수치 목록 (오래된 순) */
export function readMetrics(storeId?: string): MetricEntry[] {
  const id = storeId ?? activeStoreId();
  return readMap()[id] ?? [];
}

/** 캡처 수치 1건 저장 */
export function addMetric(
  input: ParsedMetrics,
  storeId?: string,
): { entry: MetricEntry | null; list: MetricEntry[] } {
  const id = storeId ?? activeStoreId();
  const entry = normalizeMetric({
    ...input,
    id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
  });
  const map = readMap();
  const cur = map[id] ?? [];
  if (!entry) return { entry: null, list: cur };
  const list = [...cur, entry].slice(-100);
  map[id] = list;
  writeMap(map);
  return { entry, list };
}

export function removeMetric(entryId: string, storeId?: string): MetricEntry[] {
  const id = storeId ?? activeStoreId();
  const map = readMap();
  const list = (map[id] ?? []).filter((m) => m.id !== entryId);
  map[id] = list;
  writeMap(map);
  return list;
}

/** 전체 매장의 캡처 수치 건수 합계 (락인 바 집계용) */
export function totalMetricsCount(): number {
  const map = readMap();
  return Object.values(map).reduce((sum, list) => sum + list.length, 0);
}

/** 두 캡처 사이 숫자 변화 (값이 둘 다 있을 때만 계산) */
export interface MetricChange {
  key: MetricNumberKey;
  label: string;
  unit: string;
  before: number;
  after: number;
  diff: number;
}

export function diffMetrics(before: MetricEntry, after: MetricEntry): MetricChange[] {
  const out: MetricChange[] = [];
  for (const f of METRIC_FIELDS) {
    const a = before[f.key];
    const b = after[f.key];
    if (a === null || b === null) continue;
    out.push({ key: f.key, label: f.label, unit: f.unit, before: a, after: b, diff: b - a });
  }
  return out;
}

/** 작은 성공 배지 문구: "저장 +12 · 좋아요 +8" (변화가 있는 항목만, 최대 3개)
 *  대표 예시처럼 저장·좋아요·댓글·공유·문의 같은 '반응' 숫자를 먼저 보여 줍니다. */
const BADGE_PRIORITY: MetricNumberKey[] = [
  "saves",
  "likes",
  "comments",
  "shares",
  "inquiries_or_clicks",
  "views",
  "reach",
];
export function successBadgeText(changes: MetricChange[]): string {
  const moved = changes
    .filter((c) => c.diff !== 0)
    .sort((a, b) => BADGE_PRIORITY.indexOf(a.key) - BADGE_PRIORITY.indexOf(b.key))
    .slice(0, 3);
  return moved
    .map((c) => `${c.label} ${c.diff > 0 ? "+" : ""}${c.diff.toLocaleString("ko-KR")}`)
    .join(" · ");
}

/** 서버 AI 로 보낼 {{recent_metrics}} 텍스트 (최근 3건 + 직전 대비 변화) */
export function metricsPromptText(list: MetricEntry[]): string {
  if (list.length === 0) return "(아직 캡처 수치 기록 없음)";
  const recent = list.slice(-3);
  const lines: string[] = [];
  recent.forEach((m, i) => {
    const parts: string[] = [];
    for (const f of METRIC_FIELDS) {
      const v = m[f.key];
      if (v !== null) parts.push(`${f.label} ${v.toLocaleString("ko-KR")}${f.unit}`);
    }
    if (m.note_quote) parts.push(`후기 인용 "${m.note_quote}"`);
    lines.push(`- 캡처 ${i + 1} (${PLATFORM_LABELS[m.platform]}): ${parts.join(" · ") || "숫자 없음"}`);
  });
  if (recent.length >= 2) {
    const prev = recent[recent.length - 2];
    const last = recent[recent.length - 1];
    const changes = diffMetrics(prev, last);
    if (changes.length) {
      lines.push(
        `- 직전 캡처 대비: ${changes
          .map((c) => `${c.label} ${c.diff > 0 ? "+" : ""}${c.diff.toLocaleString("ko-KR")}`)
          .join(" · ")}`,
      );
    }
  }
  return lines.join("\n");
}

export function subscribeMetricsChange(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => cb();
  window.addEventListener("milchak:store-changed", onChange);
  window.addEventListener(METRICS_CHANGED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("milchak:store-changed", onChange);
    window.removeEventListener(METRICS_CHANGED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** "12,340" 같은 표시용 */
export function fmtMetric(n: number | null): string {
  return n === null ? "–" : n.toLocaleString("ko-KR");
}
