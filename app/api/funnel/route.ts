import { connection } from "next/server";
import { FUNNEL_EVENTS } from "@/lib/funnelEvents";
import { createServerSupabase } from "@/lib/supabase/server";

// 익명 전환 퍼널 이벤트 접수 - 비로그인 호출 허용(가볍게).
// POST { event, session_id, path?, ref?, utm_source? }
//   → 200 { ok: true, db: true }            저장됨
//   → 200 { ok: false, db: false }          019_funnel_events.sql 미실행(표 없음) - 화면은 그대로
//   → 202 { ok: false, db: true }           그 밖의 저장 실패 - 조용히 넘어감(고객 동선 영향 0)
//   → 202 { ok: false, ignored: true }      허용되지 않은 이벤트·session_id 형식
// 개인정보 0건: 화이트리스트 4개 필드(event·session_id·path·ref·utm_source)만 저장합니다.
// 이메일·전화·IP·이름은 읽지도 저장하지도 않습니다.

const ALLOWED_EVENTS: Set<string> = new Set(FUNNEL_EVENTS);
// session_id: 브라우저 랜덤 UUID(localStorage). UUID 와 비슷한 영문·숫자·-·_ 만 허용.
const SESSION_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const MISSING_TABLE = new Set(["PGRST205", "42P01"]);

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** 제어문자를 지우고 길이만 잘라 저장합니다. 값이 비면 null. */
function cleanText(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
  return s.length > 0 ? s : null;
}

export async function POST(request: Request) {
  await connection();

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return json({ ok: false, ignored: true }, 202);
  }

  const event = typeof body.event === "string" ? body.event.trim() : "";
  if (!ALLOWED_EVENTS.has(event)) return json({ ok: false, ignored: true }, 202);

  const sessionId = typeof body.session_id === "string" ? body.session_id.trim() : "";
  if (!SESSION_ID_RE.test(sessionId)) return json({ ok: false, ignored: true }, 202);

  const path = cleanText(body.path, 200);
  const ref = cleanText(body.ref, 120);
  const utmSource = cleanText(body.utm_source, 60);

  try {
    const db = createServerSupabase();
    const { error } = await db
      .from("funnel_events")
      .insert({
        session_id: sessionId,
        event,
        path,
        ref,
        utm_source: utmSource,
      })
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) {
      if (MISSING_TABLE.has(error.code ?? "")) {
        return json({ ok: false, db: false });
      }
      console.log(
        `[funnel] 저장 실패 reason="${error.code ?? ""} ${error.message}"`,
      );
      return json({ ok: false, db: true }, 202);
    }
    return json({ ok: true, db: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (MISSING_TABLE.has(msg.split(" ")[0] ?? "")) {
      return json({ ok: false, db: false });
    }
    console.log(`[funnel] 저장 실패 reason="${msg}"`);
    return json({ ok: false, db: true }, 202);
  }
}
