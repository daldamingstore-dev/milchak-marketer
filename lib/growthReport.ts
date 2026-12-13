import "server-only";
import {
  CHANNEL_FIELDS,
  CHANNEL_LABELS,
  channelLink,
  readChannels,
} from "@/lib/channels";
import { readMatrix } from "@/lib/matrix";
import { createServerSupabase } from "@/lib/supabase/server";

// 운영자 보드의 가게별 1페이지 성장 리포트(서버 전용, 읽기만).
// 한 부분을 못 읽어도 나머지는 보여 줍니다(못 읽은 칸은 null).

const DB_TIMEOUT_MS = 5_000;
const DAY_MS = 86_400_000;

export interface Totals {
  uploads: number;
  views: number;
  inquiries: number;
}

export interface GrowthReport {
  channels: { label: string; href: string; value: string }[] | null;
  mainChannel: string;
  /** 누적(전체 기간)·최근 30일·그 전 30일 */
  totals: { all: Totals; recent: Totals; previous: Totals } | null;
  scores: { inflow: number; trust: number; conversion: number } | null;
}

const signal = () => AbortSignal.timeout(DB_TIMEOUT_MS);

async function readAccounts(userId: string): Promise<GrowthReport["channels"]> {
  const { data, error } =
    await createServerSupabase().auth.admin.getUserById(userId);
  if (error) throw new Error(error.message);
  const accounts = readChannels(data.user?.user_metadata?.channels);
  return CHANNEL_FIELDS.flatMap(({ key }) => {
    const href = channelLink(key, accounts[key]);
    return href
      ? [{ label: CHANNEL_LABELS[key], href, value: accounts[key] }]
      : [];
  });
}

async function readTotals(userId: string): Promise<GrowthReport["totals"]> {
  const { data, error } = await createServerSupabase()
    .from("daily_logs")
    .select("log_date, uploaded, views, inquiries")
    .eq("user_id", userId)
    .order("log_date", { ascending: false })
    .limit(1000)
    .abortSignal(signal());
  if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
  const since = (days: number) =>
    new Date(Date.now() - days * DAY_MS).toLocaleDateString("en-CA", {
      timeZone: "Asia/Seoul",
    });
  const sum = (rows: Record<string, unknown>[]): Totals => ({
    uploads: rows.filter((r) => r.uploaded === true).length,
    views: rows.reduce(
      (a, r) => a + (typeof r.views === "number" ? r.views : 0),
      0,
    ),
    inquiries: rows.reduce(
      (a, r) => a + (typeof r.inquiries === "number" ? r.inquiries : 0),
      0,
    ),
  });
  const rows = (data ?? []) as Record<string, unknown>[];
  const d30 = since(30);
  const d60 = since(60);
  return {
    all: sum(rows),
    recent: sum(rows.filter((r) => String(r.log_date) > d30)),
    previous: sum(
      rows.filter((r) => String(r.log_date) > d60 && String(r.log_date) <= d30),
    ),
  };
}

function readScores(statementJson: unknown): GrowthReport["scores"] {
  const areas = (
    statementJson as {
      bottleneck?: { areas?: Record<string, { score?: unknown }> };
    } | null
  )?.bottleneck?.areas;
  const n = (k: string) =>
    typeof areas?.[k]?.score === "number" ? (areas[k].score as number) : null;
  const [inflow, trust, conversion] = [
    n("inflow"),
    n("trust"),
    n("conversion"),
  ];
  return inflow === null || trust === null || conversion === null
    ? null
    : { inflow, trust, conversion };
}

async function safe<T>(label: string, p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    console.log(
      `[admin/report] ${label} 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return null;
  }
}

/** userId 가 없는 브랜드(예시 데이터)는 계정·기록이 비어 있습니다. */
export async function buildGrowthReport(
  userId: string | null,
  statementJson: unknown,
): Promise<GrowthReport> {
  const [channels, totals] = userId
    ? await Promise.all([
        safe("accounts", readAccounts(userId)),
        safe("totals", readTotals(userId)),
      ])
    : [null, null];
  const matrix = readMatrix(
    (statementJson as { matrix?: unknown } | null)?.matrix,
  );
  return {
    channels,
    mainChannel: matrix?.channels[0]?.channel ?? "",
    totals,
    scores: readScores(statementJson),
  };
}
