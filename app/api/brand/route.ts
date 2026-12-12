import { getUserFromRequest } from "@/lib/supabase/auth";
import { createServerSupabase } from "@/lib/supabase/server";

// 로그인한 사용자의 가게(brands 행).
// GET  → { brand: { id, name } | null, ok }   ok=false 면 확인 실패(화면은 막지 않음)
// POST → 인터뷰 답으로 가게 행을 만들거나 고칩니다.

const FIELDS = ["name", "industry", "area", "tone", "q1", "q2", "q3", "q4", "q5", "q6"] as const;
const MAX_FIELD_LENGTH = 500;
const DB_TIMEOUT_MS = 5_000;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ brand: null, ok: false }, 401);
  try {
    const { data, error } = await createServerSupabase()
      .from("brands")
      .select("id, name")
      .eq("user_id", user.id)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .maybeSingle();
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    return json({ brand: data ?? null, ok: true });
  } catch (e) {
    console.log(`[brand] 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ brand: null, ok: false });
  }
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false }, 401);

  let raw: Record<string, unknown> = {};
  try {
    const body = (await request.json()) as { brand?: unknown };
    if (body?.brand && typeof body.brand === "object") raw = body.brand as Record<string, unknown>;
  } catch {
    // 아래에서 400
  }
  const row: Record<string, string> = {};
  for (const k of FIELDS) {
    const v = raw[k];
    row[k] = typeof v === "string" ? v.trim().slice(0, MAX_FIELD_LENGTH) : "";
  }
  if (!row.name || !row.industry || !row.q1) return json({ ok: false }, 400);

  try {
    const { error } = await createServerSupabase()
      .from("brands")
      .upsert({ ...row, user_id: user.id }, { onConflict: "user_id" })
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    console.log(`[brand] 저장 ok`);
    return json({ ok: true });
  } catch (e) {
    console.log(`[brand] 저장 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false });
  }
}
