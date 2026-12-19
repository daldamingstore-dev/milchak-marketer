import { connection } from "next/server";
import { readCheckupRecord } from "@/lib/checkup";
import { createUserSupabase, getUserFromRequest } from "@/lib/supabase/auth";
import type { CheckupRecord } from "@/types";

// 100점 정밀 진단 기록(checkups). 로그인한 사용자의 토큰으로 접속하므로 RLS가 그대로 적용됩니다(자기 기록만).
// GET  → { ok, db, checkups: CheckupRecord[] } (최근 40건)
// POST { checkup } → { ok, db, checkup }
// 010_v2_board_checkups.sql 을 아직 실행하지 않았으면 db:false 로 답하고, 화면은 이 기기에만 저장합니다.

const DB_TIMEOUT_MS = 5_000;
const MAX_ROWS = 40;
const MISSING_TABLE = new Set(["PGRST205", "42P01"]);
// profile 열이 생기기 전 스키마면 profile 없이 읽는다.
const MISSING_COLUMN = new Set(["PGRST204", "42703"]);
const BASE_COLUMNS = "id, timing, scores, weekly_inquiries, memo, created_at";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

function fromRow(r: Record<string, unknown>): CheckupRecord | null {
  return readCheckupRecord({
    id: `db-${String(r.id)}`,
    timing: r.timing,
    scores: r.scores,
    weeklyInquiries:
      typeof r.weekly_inquiries === "number" ? r.weekly_inquiries : null,
    memo: typeof r.memo === "string" ? r.memo : "",
    createdAt: typeof r.created_at === "string" ? r.created_at : "",
    profile: r.profile ?? null,
  });
}

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, db: false, checkups: [] }, 401);
  try {
    const read = (columns: string) =>
      createUserSupabase(user.token)
        .from("checkups")
        .select(columns)
        .order("created_at", { ascending: false })
        .limit(MAX_ROWS)
        .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    let { data, error } = await read(`${BASE_COLUMNS}, profile`);
    if (error && MISSING_COLUMN.has(error.code ?? ""))
      ({ data, error } = await read(BASE_COLUMNS));
    if (error) {
      if (MISSING_TABLE.has(error.code ?? ""))
        return json({ ok: false, db: false, checkups: [] });
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    const checkups = ((data ?? []) as unknown as Record<string, unknown>[])
      .map(fromRow)
      .filter((c): c is CheckupRecord => c !== null);
    return json({ ok: true, db: true, checkups });
  } catch (e) {
    console.log(
      `[checkup] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, db: true, checkups: [] });
  }
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, db: false }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래에서 400
  }
  const record = readCheckupRecord(body.checkup);
  if (!record) {
    return json({ ok: false, db: true, message: "진단 기록이 올바르지 않아요." }, 400);
  }

  try {
    const row = {
      user_id: user.id,
      timing: record.timing,
      scores: record.scores,
      weekly_inquiries: record.weeklyInquiries,
      memo: record.memo,
      total: record.total,
      areas: record.areas,
      bottleneck_type: record.type,
      lowest: record.lowest,
      created_at: record.createdAt,
    };
    const write = (value: Record<string, unknown>) =>
      createUserSupabase(user.token)
        .from("checkups")
        .insert(value)
        .select("id")
        .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
        .single();
    let { data, error } = await write({ ...row, profile: record.profile ?? null });
    if (error && MISSING_COLUMN.has(error.code ?? "")) {
      ({ data, error } = await write(row));
    }
    if (error) {
      if (MISSING_TABLE.has(error.code ?? "")) return json({ ok: false, db: false });
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    const saved: CheckupRecord = {
      ...record,
      id: `db-${String((data as { id?: unknown })?.id ?? "")}`,
    };
    return json({ ok: true, db: true, checkup: saved });
  } catch (e) {
    console.log(
      `[checkup] 저장 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, db: true });
  }
}
