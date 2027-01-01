import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { isMissingTable } from "@/lib/entitlement";
import { createServerSupabase } from "@/lib/supabase/server";

// 대표(ADMIN_EMAILS) 전용 · 고객 PDF 리포트 발행 기록.
// GET          → { ok, dbReady, reports: ReportLogRow[] }              (최신순, 최대 100건 · snapshot 제외)
// GET ?id=123  → { ok, dbReady, report: ReportLogRow & { snapshot } }  (같은 리포트 다시 열기)
// - 회원 이메일은 /api/admin/members 와 같은 방식으로 가려서(앞 2글자만) 돌려줍니다.
// - 018_report_logs.sql 전이어도 크래시 없이 dbReady:false 로 답합니다.

const LIST_LIMIT = 100;
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

function maskEmail(v: string): string {
  const [id, domain] = v.split("@");
  if (!id || !domain) return "";
  return `${id.slice(0, 2)}***@${domain}`;
}

interface ReportLogRow {
  id: number;
  email: string;
  plan: string;
  reportType: string;
  variant: "summary" | "full";
  storeName: string;
  createdAt: string;
}

function toRow(r: Record<string, unknown>, withSnapshot: boolean) {
  const base: ReportLogRow = {
    id: Number(r.id),
    email: maskEmail(String(r.email ?? "")) || "(이메일 없음)",
    plan: String(r.plan ?? ""),
    reportType: String(r.report_type ?? ""),
    variant: r.variant === "full" ? "full" : "summary",
    storeName: typeof r.store_name === "string" ? r.store_name : "",
    createdAt: typeof r.created_at === "string" ? r.created_at : "",
  };
  return withSnapshot ? { ...base, snapshot: r.snapshot ?? null } : base;
}

export async function GET(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  const params = new URL(request.url).searchParams;
  const id = Number(params.get("id") ?? "0");
  const db = createServerSupabase();

  try {
    if (Number.isInteger(id) && id > 0) {
      const { data, error } = await db
        .from("report_logs")
        .select("id, email, plan, report_type, variant, store_name, snapshot, created_at")
        .eq("id", id)
        .abortSignal(AbortSignal.timeout(6_000))
        .maybeSingle();
      if (error) {
        if (isMissingTable(error.code)) return json({ ok: true, dbReady: false, report: null });
        throw new Error(`${error.code ?? ""} ${error.message}`.trim());
      }
      if (!data) {
        return json({ ok: false, dbReady: true, message: "리포트 기록을 찾을 수 없어요." }, 404);
      }
      return json({ ok: true, dbReady: true, report: toRow(data as Record<string, unknown>, true) });
    }

    const { data, error } = await db
      .from("report_logs")
      .select("id, email, plan, report_type, variant, store_name, created_at")
      .order("created_at", { ascending: false })
      .limit(LIST_LIMIT)
      .abortSignal(AbortSignal.timeout(6_000));
    if (error) {
      if (isMissingTable(error.code)) return json({ ok: true, dbReady: false, reports: [] });
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    const reports = ((data ?? []) as Record<string, unknown>[]).map((r) => toRow(r, false));
    return json({ ok: true, dbReady: true, reports });
  } catch (e) {
    console.log(`[admin/reports] 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json(
      { ok: false, dbReady: true, reports: [], message: "발행 기록을 불러오지 못했어요." },
      503,
    );
  }
}
