import { connection } from "next/server";
import { buildGuestInsertRow, sanitizeGuestSummary } from "@/lib/guestCheckup";
import { createServerSupabase } from "@/lib/supabase/server";

// 비회원 익명 진단 요약 저장 — 로그인 없이 /checkup 을 마친 비회원의 '비식별' 요약만 guest_checkups(016)에 쌓습니다.
// POST { timing, scores, industry?, inflowType?, strengthType?, dna? }
//  → 200 { ok: true, db: true }                 저장됨
//  → 200 { ok: false, db: false }               016_guest_checkups.sql 미실행(표 없음) — 화면은 그대로
//  → 400 { ok: false, db: true, message }       입력이 올바르지 않음
// 개인정보(상호명·지역·메모·문의 건수 등)는 받지도, 저장하지도 않습니다 — 허용한 필드만 골라 row 를 만듭니다.
// 쓰기는 서버 비밀 키(service role)로만 합니다(anon·authenticated 는 guest_checkups 접근 불가).

const DB_TIMEOUT_MS = 5_000;
// 표 자체가 없음 = 016 미실행
const MISSING_TABLE = new Set(["PGRST205", "42P01"]);

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  await connection();
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const parsed = sanitizeGuestSummary(body);
  if (!parsed.ok) {
    return json({ ok: false, db: true, message: parsed.reason }, 400);
  }
  const row = buildGuestInsertRow(parsed.value);

  try {
    const { error } = await createServerSupabase()
      .from("guest_checkups")
      .insert(row)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (error) {
      if (MISSING_TABLE.has(error.code ?? "")) {
        console.log(
          `[checkup/guest] guest_checkups 표 없음(016 미실행) reason="${error.code ?? ""}"`,
        );
        return json({ ok: false, db: false });
      }
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    return json({ ok: true, db: true });
  } catch (e) {
    console.log(
      `[checkup/guest] 저장 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, db: true });
  }
}
