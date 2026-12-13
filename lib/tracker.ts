"use client";

import { STORAGE_KEYS } from "@/lib/brand";
import { readChannelViews, type ChannelViews } from "@/lib/channels";
import { normalizeBrand } from "@/lib/questions";
import { authHeader } from "@/lib/supabase/client";

// 매일 성장 기록: 이 기기(localStorage)에 먼저 저장하고, DB(daily_logs)가 있으면 함께 저장합니다.
// 같은 날짜가 양쪽에 있으면 더 늦게 고친 쪽을 씁니다.

export interface DayLog {
  uploaded: boolean;
  views: number | null;
  inquiries: number | null;
  /** 올린 채널과 채널별 조회수(예전 기록에는 없음) */
  channels?: ChannelViews;
  updatedAt: string;
}
export type TrackerData = Record<string, DayLog>;
/** db: true = DB에 저장됨, false = 표가 없어 이 기기에만, null = 연결 실패(이 기기에는 저장됨) */
export type DbStatus = boolean | null;

const DAY_MS = 86_400_000;

/** 서울 기준 YYYY-MM-DD */
export function todayKey(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
}

export function addDays(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  return new Date(d.getTime() + n * DAY_MS).toISOString().slice(0, 10);
}

function isLog(v: unknown): v is DayLog {
  const o = v as DayLog | null;
  return !!o && typeof o.uploaded === "boolean";
}

export function readLocal(): TrackerData {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tracker);
    const obj = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const out: TrackerData = {};
    for (const [k, v] of Object.entries(obj)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isLog(v)) {
        out[k] = {
          uploaded: v.uploaded,
          views: typeof v.views === "number" ? v.views : null,
          inquiries: typeof v.inquiries === "number" ? v.inquiries : null,
          channels: readChannelViews(v.channels),
          updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : "",
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeLocal(data: TrackerData) {
  try {
    localStorage.setItem(STORAGE_KEYS.tracker, JSON.stringify(data));
  } catch {
    // 저장 공간이 없어도 화면은 그대로
  }
}

/** DB 기록을 읽어 이 기기 기록과 합칩니다. */
export async function syncFromDb(): Promise<{
  data: TrackerData;
  db: DbStatus;
}> {
  const local = readLocal();
  try {
    const res = await fetch("/api/tracker", {
      headers: await authHeader(),
      cache: "no-store",
    });
    const d = (await res.json()) as {
      ok?: boolean;
      db?: boolean;
      logs?: ({ date: string } & DayLog)[];
    };
    if (!d.ok) return { data: local, db: d.db === false ? false : null };
    const merged: TrackerData = { ...local };
    for (const r of d.logs ?? []) {
      const mine = merged[r.date];
      if (!mine || (r.updatedAt && r.updatedAt > mine.updatedAt)) {
        merged[r.date] = {
          uploaded: r.uploaded,
          views: r.views,
          inquiries: r.inquiries,
          // 009 SQL 전에는 DB에 채널 칸이 없으므로 이 기기 값을 지킵니다.
          channels: r.channels ? readChannelViews(r.channels) : mine?.channels,
          updatedAt: r.updatedAt,
        };
      }
    }
    writeLocal(merged);
    return { data: merged, db: true };
  } catch {
    return { data: local, db: null };
  }
}

export async function saveDay(
  date: string,
  log: Omit<DayLog, "updatedAt">,
): Promise<{ data: TrackerData; db: DbStatus }> {
  const data = {
    ...readLocal(),
    [date]: { ...log, updatedAt: new Date().toISOString() },
  };
  writeLocal(data);
  try {
    const res = await fetch("/api/tracker", {
      method: "PUT",
      headers: { "content-type": "application/json", ...(await authHeader()) },
      body: JSON.stringify({ date, ...log }),
    });
    const d = (await res.json()) as { ok?: boolean; db?: boolean };
    return { data, db: d.ok ? true : d.db === false ? false : null };
  } catch {
    return { data, db: null };
  }
}

export interface PeriodStats {
  days: number;
  /** 기록을 남긴 날 수 */
  logged: number;
  uploads: number;
  views: number;
  inquiries: number;
  /** 문의 ÷ 조회 (조회 0이면 null) */
  rate: number | null;
}

/** end(포함)에서 거슬러 days일 */
export function periodStats(
  data: TrackerData,
  days: number,
  end = todayKey(),
): PeriodStats {
  let logged = 0;
  let uploads = 0;
  let views = 0;
  let inquiries = 0;
  for (let i = 0; i < days; i += 1) {
    const log = data[addDays(end, -i)];
    if (!log) continue;
    logged += 1;
    if (log.uploaded) uploads += 1;
    views += log.views ?? 0;
    inquiries += log.inquiries ?? 0;
  }
  return {
    days,
    logged,
    uploads,
    views,
    inquiries,
    rate: views > 0 ? inquiries / views : null,
  };
}

/** 오늘부터 거꾸로 연속으로 업로드한 날 수(오늘 아직이면 어제부터) */
export function uploadStreak(data: TrackerData, end = todayKey()): number {
  let day = data[end]?.uploaded ? end : addDays(end, -1);
  let n = 0;
  while (data[day]?.uploaded) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

/** 진단 때 넣은 숫자(Before): 최근 1주 업로드·30일 조회·30일 문의 */
export interface Baseline {
  uploadsWeek: number | null;
  views30: number | null;
  inquiries30: number | null;
}

export function readBaseline(): Baseline {
  const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : null);
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    const b = raw ? normalizeBrand(JSON.parse(raw)) : null;
    return {
      uploadsWeek: b ? num(b.uploads_week) : null,
      views30: b ? num(b.views_30d) : null,
      inquiries30: b ? num(b.inquiries_30d) : null,
    };
  } catch {
    return { uploadsWeek: null, views30: null, inquiries30: null };
  }
}
