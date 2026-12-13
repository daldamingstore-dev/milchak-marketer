import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { readRecommendedText } from "@/lib/diagnosis";
import { buildGrowthReport } from "@/lib/growthReport";
import { createServerSupabase } from "@/lib/supabase/server";

// 운영자 보드의 브랜드 상세(읽기 전용). 운영자(ADMIN_EMAILS)만.
// GET ?id=<brand uuid>
// → { ok, brand: { name, industry, area, tone, q1..q6, created_at },
//     latest: { statement, score, at } | null,
//     contents: { total, published, planned },
//     report: { channels, mainChannel, totals, scores } }  ← 1페이지 성장 리포트

const DB_TIMEOUT_MS = 5_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function GET(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated")
    return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden")
    return json({ ok: false, reason: "forbidden" }, 403);

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return json({ ok: false, reason: "bad_id" }, 400);

  const db = createServerSupabase();
  const signal = () => AbortSignal.timeout(DB_TIMEOUT_MS);
  try {
    const [brand, diag, total, published, planned] = await Promise.all([
      db
        .from("brands")
        .select(
          "name, industry, area, tone, q1, q2, q3, q4, q5, q6, created_at, user_id",
        )
        .eq("id", id)
        .abortSignal(signal())
        .maybeSingle(),
      db
        .from("diagnoses")
        .select("statement_json, score, created_at")
        .eq("brand_id", id)
        .order("created_at", { ascending: false })
        .limit(1)
        .abortSignal(signal()),
      db
        .from("contents")
        .select("id", { count: "exact", head: true })
        .eq("brand_id", id)
        .abortSignal(signal()),
      db
        .from("contents")
        .select("id", { count: "exact", head: true })
        .eq("brand_id", id)
        .in("status", ["발행됨", "게시중"])
        .abortSignal(signal()),
      db
        .from("contents")
        .select("id", { count: "exact", head: true })
        .eq("brand_id", id)
        .eq("status", "예정")
        .abortSignal(signal()),
    ]);
    for (const r of [brand, diag, total, published, planned]) {
      if (r.error)
        throw new Error(`${r.error.code ?? ""} ${r.error.message}`.trim());
    }
    if (!brand.data) return json({ ok: false, reason: "not_found" }, 404);

    const b = brand.data as Record<string, unknown>;
    const d = diag.data?.[0];
    const report = await buildGrowthReport(
      typeof b.user_id === "string" ? b.user_id : null,
      d?.statement_json,
    );
    return json({
      ok: true,
      report,
      brand: {
        name: str(b.name),
        industry: str(b.industry),
        area: str(b.area),
        tone: str(b.tone),
        q1: str(b.q1),
        q2: str(b.q2),
        q3: str(b.q3),
        q4: str(b.q4),
        q5: str(b.q5),
        q6: str(b.q6),
        created_at: str(b.created_at),
      },
      latest: d
        ? {
            statement: readRecommendedText(d.statement_json),
            score: typeof d.score === "number" ? d.score : null,
            at: str(d.created_at),
          }
        : null,
      contents: {
        total: total.count ?? 0,
        published: published.count ?? 0,
        planned: planned.count ?? 0,
      },
    });
  } catch (e) {
    console.log(
      `[admin/brand] 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, reason: "error" }, 503);
  }
}
