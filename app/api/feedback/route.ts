import { createServerSupabase } from "@/lib/supabase/server";
import { FEEDBACK_MAX_LENGTH, FEEDBACK_SOURCES, type FeedbackSource } from "@/lib/feedback";

// 의견 저장. 로그인했으면 그 사용자로, 아니면 user_id 없이 저장합니다(쓰기는 서버만).
// → { ok: boolean, message: string }

const json = (body: { ok: boolean; message: string }, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

async function userIdFrom(request: Request): Promise<string | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  try {
    const { data } = await createServerSupabase().auth.getUser(token);
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  let content = "";
  let source = "";
  try {
    const body = (await request.json()) as { content?: unknown; source?: unknown };
    content = typeof body.content === "string" ? body.content.trim() : "";
    source = typeof body.source === "string" ? body.source : "";
  } catch {
    // 아래에서 400
  }

  const length = Array.from(content).length;
  if (length < 1 || length > FEEDBACK_MAX_LENGTH) {
    return json({ ok: false, message: `의견은 1~${FEEDBACK_MAX_LENGTH}자로 적어 주세요.` }, 400);
  }
  if (!FEEDBACK_SOURCES.includes(source as FeedbackSource)) {
    return json({ ok: false, message: "잘못된 요청이에요." }, 400);
  }

  const userId = await userIdFrom(request);
  try {
    const { error } = await createServerSupabase()
      .from("feedback")
      .insert({ content, source, user_id: userId, status: "new" })
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    console.log(`[feedback] 저장 ok source=${source} member=${userId ? "y" : "n"} length=${length}`);
    return json({ ok: true, message: "의견을 받았어요. 고맙습니다." });
  } catch (e) {
    console.log(`[feedback] 저장 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, message: "지금은 저장하지 못했어요. 잠시 뒤 다시 보내 주세요." });
  }
}
