import { checkAdmin } from "@/lib/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  FEEDBACK_SOURCES,
  FEEDBACK_STATUSES,
  type FeedbackItem,
  type FeedbackSource,
  type FeedbackStatus,
} from "@/lib/feedback";

// 운영자 전용. 전체 의견은 서버(비밀 키)가 읽고, 운영자인지 먼저 확인합니다.
// GET   ?source=&status=  → { items: FeedbackItem[], ok }   (최신순, 최대 500건)
// PATCH { id, status }    → { ok }                          (상태 바꾸기)

const LIST_LIMIT = 500;
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

function denied(check: "unauthenticated" | "forbidden") {
  return check === "unauthenticated"
    ? json({ ok: false, reason: "login" }, 401)
    : json({ ok: false, reason: "forbidden" }, 403);
}

export async function GET(request: Request) {
  const check = await checkAdmin(request);
  if (check !== "ok") return denied(check);

  const params = new URL(request.url).searchParams;
  const source = params.get("source") ?? "";
  const status = params.get("status") ?? "";

  let query = createServerSupabase()
    .from("feedback")
    .select("id, content, source, status, created_at, user_id")
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (FEEDBACK_SOURCES.includes(source as FeedbackSource)) query = query.eq("source", source);
  if (FEEDBACK_STATUSES.includes(status as FeedbackStatus)) query = query.eq("status", status);

  try {
    const { data, error } = await query.abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    // 누가 썼는지(user_id)는 내보내지 않고, 회원 여부만 알려 줍니다.
    const items: FeedbackItem[] = (data ?? []).map((r) => ({
      id: Number(r.id),
      content: String(r.content ?? ""),
      source: r.source as FeedbackSource,
      status: r.status as FeedbackStatus,
      created_at: String(r.created_at ?? ""),
      member: !!r.user_id,
    }));
    return json({ ok: true, items });
  } catch (e) {
    console.log(`[admin/feedback] 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, items: [] }, 503);
  }
}

export async function PATCH(request: Request) {
  const check = await checkAdmin(request);
  if (check !== "ok") return denied(check);

  let id = 0;
  let status = "";
  try {
    const body = (await request.json()) as { id?: unknown; status?: unknown };
    id = Number(body.id);
    status = typeof body.status === "string" ? body.status : "";
  } catch {
    // 아래에서 400
  }
  if (!Number.isInteger(id) || id < 1 || !FEEDBACK_STATUSES.includes(status as FeedbackStatus)) {
    return json({ ok: false }, 400);
  }

  try {
    const { error } = await createServerSupabase()
      .from("feedback")
      .update({ status })
      .eq("id", id)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    return json({ ok: true });
  } catch (e) {
    console.log(`[admin/feedback] 상태 변경 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false }, 503);
  }
}
