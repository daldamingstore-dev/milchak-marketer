import { connection } from "next/server";
import { getUserFromRequest } from "@/lib/supabase/auth";
import { createServerSupabase } from "@/lib/supabase/server";

// 대시보드 화면 보조 정보(읽기 전용). GET /api/dashboard 의 응답 모양은 그대로 두고 따로 둡니다.
// → { ok, brand: { industry, area } | null, recent: [{ title, channel, status, at }] }
// 로그인한 사람의 가게(user_id)와 그 가게의 콘텐츠(brand_id)만 읽습니다.
// 실패해도 ok:false 로 답하고, 화면은 GET /api/dashboard 값만으로 그립니다.

const RECENT_LIMIT = 8;
const DB_TIMEOUT_MS = 5_000;

interface OverviewRecentItem {
  title: string;
  channel: string;
  status: string;
  /** YYYY-MM-DD 또는 ISO 날짜 */
  at: string;
}

interface OverviewData {
  ok: boolean;
  brand: { industry: string; area: string } | null;
  recent: OverviewRecentItem[];
}

const EMPTY: OverviewData = { ok: false, brand: null, recent: [] };

const json = (body: OverviewData, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) return json(EMPTY, 401);

  const db = createServerSupabase();
  try {
    const brand = await db
      .from("brands")
      .select("id, industry, area")
      .eq("user_id", user.id)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .maybeSingle();
    if (brand.error) throw new Error(`brands: ${brand.error.code ?? ""} ${brand.error.message}`.trim());
    if (!brand.data) return json({ ok: true, brand: null, recent: [] });

    const contents = await db
      .from("contents")
      .select("title, channel, status, planned_at, published_at, created_at")
      .eq("brand_id", brand.data.id)
      .order("created_at", { ascending: false })
      .limit(RECENT_LIMIT)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (contents.error) {
      throw new Error(`contents: ${contents.error.code ?? ""} ${contents.error.message}`.trim());
    }

    const recent = (contents.data ?? []).map((r) => ({
      title: str(r.title),
      channel: str(r.channel),
      status: str(r.status),
      at: str(r.published_at) || str(r.planned_at) || str(r.created_at),
    }));
    return json({
      ok: true,
      brand: { industry: str(brand.data.industry), area: str(brand.data.area) },
      recent,
    });
  } catch (e) {
    console.log(`[dashboard/overview] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json(EMPTY);
  }
}
