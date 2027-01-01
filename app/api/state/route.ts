import { connection } from "next/server";
import { ensureBrandForUser } from "@/lib/ensureBrand";
import { getUserFromRequest } from "@/lib/supabase/auth";
import { createServerSupabase } from "@/lib/supabase/server";

// 폰↔PC 핵심 자산 동기화 (017_member_state.sql · member_client_state 1인 1행)
// GET  → { ok, dbReady, state: { deep_intake?, store_memory?, stores?, metrics? } | null, updatedAt }
// POST { state: { deep_intake?, store_memory?, stores?, metrics? } } → { ok, dbReady, saved[], updatedAt, brandId }
// - 로그인 세션(Bearer) 필수. 본인 행만 읽고 씁니다.
// - 저장할 수 있는 키는 화이트리스트 4개뿐입니다(그 밖의 키는 무시).
// - 017 SQL 전이어도 크래시 없이 dbReady:false 로 답합니다(화면은 로컬 저장으로 그대로 동작).

const COLUMNS = ["deep_intake", "store_memory", "stores", "metrics"] as const;
type StateColumn = (typeof COLUMNS)[number];

const MAX_KEY_CHARS = 240_000;
const DB_TIMEOUT_MS = 5_000;
const MISSING_TABLE = new Set(["PGRST205", "42P01", "PGRST204", "42703"]);

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function isMissingTable(e: { code?: string | null; message?: string } | null): boolean {
  if (!e) return false;
  if (MISSING_TABLE.has(e.code ?? "")) return true;
  const m = (e.message ?? "").toLowerCase();
  return m.includes("member_client_state") && m.includes("does not exist");
}

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, message: "로그인이 필요해요." }, 401);

  try {
    const { data, error } = await createServerSupabase()
      .from("member_client_state")
      .select("deep_intake, store_memory, stores, metrics, updated_at")
      .eq("user_id", user.id)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .maybeSingle();
    if (error) {
      if (isMissingTable(error)) {
        return json({ ok: true, dbReady: false, state: null, updatedAt: null });
      }
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    if (!data) return json({ ok: true, dbReady: true, state: null, updatedAt: null });

    const row = data as Record<string, unknown>;
    const state: Record<string, unknown> = {};
    for (const c of COLUMNS) {
      if (row[c] !== null && row[c] !== undefined) state[c] = row[c];
    }
    const updatedAt = typeof row.updated_at === "string" ? row.updated_at : null;
    return json({ ok: true, dbReady: true, state, updatedAt });
  } catch (e) {
    console.log(`[state] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, message: "지금은 서버 상태를 읽지 못했어요." }, 503);
  }
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, message: "로그인이 필요해요." }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return json({ ok: false, message: "요청을 읽지 못했어요." }, 400);
  }
  const raw = body.state;
  if (!isPlainObject(raw)) return json({ ok: false, message: "보낼 상태가 없어요." }, 400);

  const patch: Partial<Record<StateColumn, unknown>> = {};
  for (const c of COLUMNS) {
    if (!(c in raw)) continue;
    const v = raw[c];
    if (v === null) {
      patch[c] = null;
      continue;
    }
    if (typeof v !== "object") {
      return json({ ok: false, message: "상태 형식이 올바르지 않아요." }, 400);
    }
    if (JSON.stringify(v).length > MAX_KEY_CHARS) {
      return json({ ok: false, message: "저장할 수 있는 크기를 넘었어요." }, 413);
    }
    patch[c] = v;
  }
  const keys = Object.keys(patch) as StateColumn[];
  if (keys.length === 0) return json({ ok: false, message: "보낼 상태가 없어요." }, 400);

  const db = createServerSupabase();
  try {
    // 다른 키를 지우지 않도록 지금 행을 읽어 합칩니다(보낸 키만 바꿈).
    const cur = await db
      .from("member_client_state")
      .select("deep_intake, store_memory, stores, metrics")
      .eq("user_id", user.id)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .maybeSingle();
    if (cur.error && !isMissingTable(cur.error)) {
      throw new Error(`${cur.error.code ?? ""} ${cur.error.message}`.trim());
    }
    const curRow = (cur.data ?? null) as Record<string, unknown> | null;

    const nowIso = new Date().toISOString();
    const row: Record<string, unknown> = { user_id: user.id, updated_at: nowIso };
    for (const c of COLUMNS) {
      if (c in patch) row[c] = patch[c];
      else if (curRow && curRow[c] !== undefined) row[c] = curRow[c];
    }

    const { error } = await db
      .from("member_client_state")
      .upsert(row, { onConflict: "user_id" })
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (error) {
      if (isMissingTable(error)) {
        return json({
          ok: true,
          dbReady: false,
          saved: [],
          updatedAt: null,
          message: "서버 저장 표를 준비 중이에요. 이 기기에만 저장돼요.",
        });
      }
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }

    // 쿠폰 체험 회원이 /interview 를 거치지 않아도 AI 기능이 열리도록 brands 기본 행을 확인합니다.
    const brandId = await ensureBrandForUser(user.id);
    console.log(`[state] 저장 ok keys=${keys.join(",")} brand=${brandId ? "y" : "n"}`);
    return json({ ok: true, dbReady: true, saved: keys, updatedAt: nowIso, brandId });
  } catch (e) {
    console.log(`[state] 저장 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, message: "지금은 서버에 저장하지 못했어요." }, 503);
  }
}
