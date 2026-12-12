import { connection } from "next/server";
import { readRubric } from "@/lib/diagnosis";
import { getUserFromRequest } from "@/lib/supabase/auth";
import { createServerSupabase } from "@/lib/supabase/server";

// 대시보드 수치 보조 정보(읽기 전용).
// → { ok, rubric: {specific,voice,unique,actionable} | null, answers: {q1..q6} | null }
// rubric: 내 가게의 가장 최근 진단(diagnoses.rubric_json). 없으면 null.
// answers: 인터뷰 Q1~Q6 답(입력한 그대로). 실패하면 ok:false 로 답하고 화면은 빈 값으로 그립니다.

const DB_TIMEOUT_MS = 5_000;
const Q = ["q1", "q2", "q3", "q4", "q5", "q6"] as const;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, rubric: null, answers: null }, 401);

  const db = createServerSupabase();
  try {
    const brand = await db
      .from("brands")
      .select("id, q1, q2, q3, q4, q5, q6")
      .eq("user_id", user.id)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .maybeSingle();
    if (brand.error) throw new Error(`brands: ${brand.error.code ?? ""} ${brand.error.message}`.trim());
    if (!brand.data) return json({ ok: true, rubric: null, answers: null });

    const diag = await db
      .from("diagnoses")
      .select("rubric_json")
      .eq("brand_id", brand.data.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (diag.error) throw new Error(`diagnoses: ${diag.error.code ?? ""} ${diag.error.message}`.trim());

    const row = brand.data as Record<string, unknown>;
    const answers = Object.fromEntries(Q.map((k) => [k, typeof row[k] === "string" ? row[k] : ""]));
    return json({ ok: true, rubric: readRubric(diag.data?.[0]?.rubric_json), answers });
  } catch (e) {
    console.log(`[dashboard/insights] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, rubric: null, answers: null });
  }
}
