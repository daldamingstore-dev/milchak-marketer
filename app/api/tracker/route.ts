import { connection } from "next/server";
import { readChannelViews } from "@/lib/channels";
import { createUserSupabase, getUserFromRequest } from "@/lib/supabase/auth";

// 매일 성장 기록(daily_logs). 로그인한 사용자의 토큰으로 접속하므로 RLS가 그대로 적용됩니다(자기 기록만).
// GET → { ok, db, logs: [{date, uploaded, views, inquiries, updatedAt}] } (최근 120일)
// PUT {date, uploaded, views, inquiries} → { ok, db }
// 008_daily_logs.sql 을 아직 실행하지 않았으면 db:false 로 답하고, 화면은 이 기기에만 저장합니다.

const DB_TIMEOUT_MS = 5_000;
const MAX_COUNT = 9_999_999;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const MISSING_TABLE = new Set(["PGRST205", "42P01"]);
// 009_daily_log_channels.sql 전이면 channels 열이 없습니다.
const MISSING_COLUMN = new Set(["PGRST204", "42703"]);
const COLUMNS = "log_date, uploaded, views, inquiries, updated_at";

function seoulDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
}

function toCount(v: unknown): number | null | undefined {
  if (v === null || v === "") return null;
  if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_COUNT)
    return v;
  return undefined; // 잘못된 값
}

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, db: false, logs: [] }, 401);
  try {
    const read = (columns: string) =>
      createUserSupabase(user.token)
        .from("daily_logs")
        .select(columns)
        .gte("log_date", seoulDate(-120))
        .order("log_date", { ascending: true })
        .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    let { data, error } = await read(`${COLUMNS}, channels`);
    if (error && MISSING_COLUMN.has(error.code ?? ""))
      ({ data, error } = await read(COLUMNS));
    if (error) {
      if (MISSING_TABLE.has(error.code ?? ""))
        return json({ ok: false, db: false, logs: [] });
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    const logs = ((data ?? []) as unknown as Record<string, unknown>[]).map(
      (r) => ({
        date: String(r.log_date),
        uploaded: r.uploaded === true,
        views: typeof r.views === "number" ? r.views : null,
        inquiries: typeof r.inquiries === "number" ? r.inquiries : null,
        channels: r.channels ? readChannelViews(r.channels) : null,
        updatedAt: typeof r.updated_at === "string" ? r.updated_at : "",
      }),
    );
    return json({ ok: true, db: true, logs });
  } catch (e) {
    console.log(
      `[tracker] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, db: true, logs: [] });
  }
}

export async function PUT(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, db: false }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래에서 400
  }
  const date = typeof body.date === "string" ? body.date : "";
  const views = toCount(body.views);
  const inquiries = toCount(body.inquiries);
  // 날짜는 오늘(서울)부터 1년 전까지만
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date > seoulDate() ||
    date < seoulDate(-366)
  ) {
    return json(
      { ok: false, db: true, message: "날짜가 올바르지 않아요." },
      400,
    );
  }
  if (
    typeof body.uploaded !== "boolean" ||
    views === undefined ||
    inquiries === undefined
  ) {
    return json(
      { ok: false, db: true, message: "숫자는 0 이상으로 적어 주세요." },
      400,
    );
  }

  try {
    const row = {
      user_id: user.id,
      log_date: date,
      uploaded: body.uploaded,
      views,
      inquiries,
      updated_at: new Date().toISOString(),
    };
    const write = (value: Record<string, unknown>) =>
      createUserSupabase(user.token)
        .from("daily_logs")
        .upsert(value, { onConflict: "user_id,log_date" })
        .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    let { error } = await write({
      ...row,
      channels: readChannelViews(body.channels),
    });
    if (error && MISSING_COLUMN.has(error.code ?? ""))
      ({ error } = await write(row));
    if (error) {
      if (MISSING_TABLE.has(error.code ?? ""))
        return json({ ok: false, db: false });
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    return json({ ok: true, db: true });
  } catch (e) {
    console.log(
      `[tracker] 저장 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, db: true });
  }
}
