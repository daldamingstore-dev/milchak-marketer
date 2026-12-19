import { connection } from "next/server";
import { normalizeBoardState } from "@/lib/board";
import { createUserSupabase, getUserFromRequest } from "@/lib/supabase/auth";
import type { BoardState } from "@/types";

// 실행 보드(board_state): 사용자 한 명당 한 행(state jsonb)에
// 콘텐츠 발행 체크·주간 문의/매출·고객 후기를 함께 저장합니다.
// GET  → { ok, db, state: BoardState | null }
// POST { state } → { ok, db }
// 010_v2_board_checkups.sql 을 아직 실행하지 않았으면 db:false 로 답하고, 화면은 이 기기에만 저장합니다.

const DB_TIMEOUT_MS = 5_000;
const MAX_STATE_CHARS = 200_000;
const MISSING_TABLE = new Set(["PGRST205", "42P01"]);

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, db: false, state: null }, 401);
  try {
    const { data, error } = await createUserSupabase(user.token)
      .from("board_state")
      .select("state, updated_at")
      .eq("user_id", user.id)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .maybeSingle();
    if (error) {
      if (MISSING_TABLE.has(error.code ?? ""))
        return json({ ok: false, db: false, state: null });
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    if (!data) return json({ ok: true, db: true, state: null });
    const row = data as { state?: unknown; updated_at?: unknown };
    const state: BoardState = normalizeBoardState({
      ...((row.state && typeof row.state === "object" ? row.state : {}) as object),
      updatedAt:
        typeof row.updated_at === "string"
          ? row.updated_at
          : (row.state as { updatedAt?: unknown } | null)?.updatedAt ?? "",
    });
    return json({ ok: true, db: true, state });
  } catch (e) {
    console.log(
      `[board] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, db: true, state: null });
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
  const state = normalizeBoardState(body.state);
  state.updatedAt = new Date().toISOString();
  if (JSON.stringify(state).length > MAX_STATE_CHARS) {
    return json({ ok: false, db: true, message: "저장할 내용이 너무 많아요." }, 413);
  }

  try {
    const { error } = await createUserSupabase(user.token)
      .from("board_state")
      .upsert(
        { user_id: user.id, state, updated_at: state.updatedAt },
        { onConflict: "user_id" },
      )
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (error) {
      if (MISSING_TABLE.has(error.code ?? "")) return json({ ok: false, db: false });
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    return json({ ok: true, db: true });
  } catch (e) {
    console.log(
      `[board] 저장 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, db: true });
  }
}
