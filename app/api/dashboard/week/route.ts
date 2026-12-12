import { connection } from "next/server";
import { getUserFromRequest } from "@/lib/supabase/auth";
import { createServerSupabase } from "@/lib/supabase/server";

// 이번 주(한국 시간 월~일) 발행 달력. 읽기 전용.
// → { ok, days: [{ date: "YYYY-MM-DD", published: n, planned: n }] × 7, today: "YYYY-MM-DD" }
// 로그인한 사람의 가게(user_id) 콘텐츠(brand_id)만 셉니다. 실패하면 ok:false(화면은 빈 달력).

const DB_TIMEOUT_MS = 5_000;
const SCAN_LIMIT = 300;

interface WeekDay {
  date: string;
  published: number;
  planned: number;
}

const json = (body: { ok: boolean; days: WeekDay[]; today: string }, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** 한국 시간 기준 YYYY-MM-DD */
function kstDate(d: Date): string {
  return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

function weekDates(today: string): string[] {
  const base = new Date(`${today}T00:00:00Z`);
  const mondayOffset = (base.getUTCDay() + 6) % 7; // 월=0
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() - mondayOffset + i);
    return d.toISOString().slice(0, 10);
  });
}

export async function GET(request: Request) {
  await connection();
  const today = kstDate(new Date());
  const dates = weekDates(today);
  const empty = dates.map((date) => ({ date, published: 0, planned: 0 }));

  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, days: empty, today }, 401);

  const db = createServerSupabase();
  try {
    const brand = await db
      .from("brands")
      .select("id")
      .eq("user_id", user.id)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .maybeSingle();
    if (brand.error) throw new Error(`brands: ${brand.error.code ?? ""} ${brand.error.message}`.trim());
    if (!brand.data) return json({ ok: true, days: empty, today });

    const rows = await db
      .from("contents")
      .select("status, planned_at, published_at")
      .eq("brand_id", brand.data.id)
      .order("created_at", { ascending: false })
      .limit(SCAN_LIMIT)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (rows.error) throw new Error(`contents: ${rows.error.code ?? ""} ${rows.error.message}`.trim());

    const byDate = new Map(empty.map((d) => [d.date, { ...d }]));
    for (const r of rows.data ?? []) {
      const done = r.status === "발행됨" || r.status === "게시중";
      const at =
        done && typeof r.published_at === "string"
          ? kstDate(new Date(r.published_at))
          : typeof r.planned_at === "string"
            ? r.planned_at.slice(0, 10)
            : "";
      const day = byDate.get(at);
      if (!day) continue;
      if (done) day.published += 1;
      else day.planned += 1;
    }
    return json({ ok: true, days: dates.map((d) => byDate.get(d)!), today });
  } catch (e) {
    console.log(`[dashboard/week] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, days: empty, today });
  }
}
