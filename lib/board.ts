import type {
  BoardChannelKey,
  BoardReview,
  BoardState,
} from "@/types";

// 실행 보드(/board): 이번 주 콘텐츠 발행 체크 · 주간 문의/매출 · 고객 후기 모음.
// 기기에 먼저 저장하고, Supabase(board_state)에 연결되면 함께 저장합니다.

export interface BoardChannelSpec {
  key: BoardChannelKey;
  label: string;
  short: string;
  emoji: string;
}

export const BOARD_CHANNELS: BoardChannelSpec[] = [
  { key: "instagram", label: "인스타그램 피드", short: "인스타", emoji: "📷" },
  { key: "reels", label: "릴스·숏폼", short: "릴스", emoji: "🎬" },
  { key: "threads", label: "스레드", short: "스레드", emoji: "🧵" },
  { key: "blog", label: "네이버 블로그", short: "블로그", emoji: "📝" },
  { key: "place", label: "네이버 플레이스", short: "플레이스", emoji: "📍" },
  { key: "daangn", label: "당근 비즈", short: "당근", emoji: "🥕" },
];

export const BOARD_CHANNEL_KEYS: BoardChannelKey[] = BOARD_CHANNELS.map(
  (c) => c.key,
);

export const BOARD_CHANNEL_LABEL: Record<BoardChannelKey, string> =
  Object.fromEntries(BOARD_CHANNELS.map((c) => [c.key, c.label])) as Record<
    BoardChannelKey,
    string
  >;

export const DAY_LABELS = ["월", "화", "수", "목", "금", "토", "일"];

const DAY_MS = 86_400_000;

/** 서울 기준 오늘 YYYY-MM-DD */
export function seoulToday(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
}

export function addDaysKey(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  return new Date(d.getTime() + n * DAY_MS).toISOString().slice(0, 10);
}

/** 그 날짜가 속한 주의 월요일 */
export function weekStartOf(key: string): string {
  const dow = new Date(`${key}T00:00:00Z`).getUTCDay(); // 0=일
  return addDaysKey(key, -((dow + 6) % 7));
}

export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysKey(monday, i));
}

export function weekRangeLabel(monday: string): string {
  const a = new Date(`${monday}T00:00:00Z`);
  const b = new Date(`${addDaysKey(monday, 6)}T00:00:00Z`);
  return `${a.getUTCMonth() + 1}월 ${a.getUTCDate()}일 ~ ${b.getUTCMonth() + 1}월 ${b.getUTCDate()}일`;
}

export function dayLabel(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

export function emptyBoardState(): BoardState {
  return { checks: {}, weeks: {}, reviews: [], updatedAt: "" };
}

const isChannel = (v: unknown): v is BoardChannelKey =>
  BOARD_CHANNEL_KEYS.includes(v as BoardChannelKey);

const toNumOrNull = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0
    ? Math.min(999_999_999, Math.round(v))
    : null;

/** 저장된 값(JSON)을 안전하게 읽습니다. */
export function normalizeBoardState(raw: unknown): BoardState {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = emptyBoardState();
  out.updatedAt = typeof o.updatedAt === "string" ? o.updatedAt : "";

  const checks = (o.checks && typeof o.checks === "object" ? o.checks : {}) as Record<
    string,
    unknown
  >;
  for (const [k, v] of Object.entries(checks)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !Array.isArray(v)) continue;
    const list = [...new Set(v.filter(isChannel))];
    if (list.length) out.checks[k] = list;
  }

  const weeks = (o.weeks && typeof o.weeks === "object" ? o.weeks : {}) as Record<
    string,
    unknown
  >;
  for (const [k, v] of Object.entries(weeks)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== "object") continue;
    const w = v as Record<string, unknown>;
    out.weeks[k] = {
      inquiries: toNumOrNull(w.inquiries),
      sales: toNumOrNull(w.sales),
      memo: typeof w.memo === "string" ? w.memo.slice(0, 120) : "",
    };
  }

  if (Array.isArray(o.reviews)) {
    out.reviews = o.reviews
      .map((r) => {
        const v = (r ?? {}) as Record<string, unknown>;
        const text = typeof v.text === "string" ? v.text.trim().slice(0, 500) : "";
        if (!text) return null;
        const rating =
          typeof v.rating === "number" && v.rating >= 1 && v.rating <= 5
            ? Math.round(v.rating)
            : null;
        return {
          id: typeof v.id === "string" && v.id ? v.id : `r-${Date.now()}`,
          customer:
            typeof v.customer === "string" ? v.customer.trim().slice(0, 30) : "",
          service:
            typeof v.service === "string" ? v.service.trim().slice(0, 40) : "",
          rating,
          text,
          createdAt:
            typeof v.createdAt === "string" ? v.createdAt : new Date().toISOString(),
        } satisfies BoardReview;
      })
      .filter((r): r is BoardReview => r !== null)
      .slice(0, 100);
  }
  return out;
}

/** 한 주에 올린 콘텐츠 수(칸 하나 = 그날 그 채널에 올림) */
export function weekUploadCount(state: BoardState, monday: string): number {
  return weekDays(monday).reduce(
    (sum, d) => sum + (state.checks[d]?.length ?? 0),
    0,
  );
}

export function channelWeekCount(
  state: BoardState,
  monday: string,
  channel: BoardChannelKey,
): number {
  return weekDays(monday).filter((d) => state.checks[d]?.includes(channel)).length;
}

/** 고객 후기 → 홍보 문구 3종(템플릿). 후기 글은 손대지 않고 그대로 인용합니다. */
export function buildReviewPromo(
  review: BoardReview,
  brandName: string,
): { insta: string; card: string; reply: string } {
  const brand = brandName.trim() || "우리 가게";
  const who = review.customer.trim() || "방문 손님";
  const stars = review.rating ? "★".repeat(review.rating) + "☆".repeat(5 - review.rating) : "";
  const meta = [who, review.service.trim()].filter(Boolean).join(" · ");
  const text = review.text.trim();

  const insta = [
    `${stars ? `${stars}\n` : ""}실제 손님 후기`,
    "",
    `"${text}"`,
    "",
    `— ${meta}`,
    "",
    `${brand}에서 정성껏 준비했습니다.`,
    "예약·문의는 프로필 링크·DM으로 편하게 남겨 주세요.",
  ].join("\n");

  const card = `${brand} 실제 후기 · ${meta}\n"${text}"`;

  const reply = [
    `${who}님, 소중한 후기 감사합니다.`,
    review.service.trim()
      ? `${review.service.trim()}에 만족하셨다니 저희도 큰 힘이 됩니다.`
      : "남겨 주신 말씀 덕분에 큰 힘이 됩니다.",
    "다음에 오실 때도 정성껏 준비해 기다리겠습니다.",
    `— ${brand}`,
  ].join(" ");

  return { insta, card, reply };
}

export type BoardDbStatus = boolean | null; // true=DB 저장, false=표 없음(기기만), null=연결 실패

export function earlierState(a: BoardState, b: BoardState): BoardState {
  if (!a.updatedAt) return b;
  if (!b.updatedAt) return a;
  return a.updatedAt >= b.updatedAt ? a : b;
}

export function weekNumberText(v: number | null, unit: string): string {
  return v === null ? "–" : `${v.toLocaleString("ko-KR")}${unit}`;
}
