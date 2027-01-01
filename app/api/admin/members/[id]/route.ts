import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { isMissingTable } from "@/lib/entitlement";
import { createServerSupabase } from "@/lib/supabase/server";

// 대표(ADMIN_EMAILS) 전용 · 회원 1명 360° 상세 서랍 데이터 (2027-01-01 P4)
// GET /api/admin/members/[id] → {
//   ok, dbReady, id,
//   intake: 심층 23문항 응답(매장별 맵 중 가장 최근 1개) | null, intakeStoreId,
//   checkups: 최근 진단 기록 [{ id, timing, total, createdAt }],
//   reports: report_logs PDF 발행 이력 [{ id, plan, reportType, variant, storeName, createdAt }],
//   reportsDbReady
// }
// 없는 표(017·018 전)는 크래시 없이 빈 배열·null 로 답합니다. 거짓 수치는 만들지 않습니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const DB_TIMEOUT_MS = 6_000;

function timeOf(v: unknown): number {
  if (typeof v !== "string" || !v) return 0;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : 0;
}

/** 매장별 deep_intake 맵에서 가장 최근에 제출·수정한 1개를 고릅니다. */
function pickIntake(
  deep: unknown,
): { storeId: string; intake: Record<string, unknown> } | null {
  if (!deep || typeof deep !== "object" || Array.isArray(deep)) return null;
  let best: { storeId: string; intake: Record<string, unknown>; at: number } | null = null;
  for (const [storeId, v] of Object.entries(deep as Record<string, unknown>)) {
    if (!v || typeof v !== "object" || Array.isArray(v)) continue;
    const rec = v as Record<string, unknown>;
    const at = Math.max(timeOf(rec.updatedAt), timeOf(rec.submittedAt));
    if (!best || at > best.at) best = { storeId, intake: rec, at };
  }
  return best ? { storeId: best.storeId, intake: best.intake } : null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  const { id } = await params;
  const userId = (id ?? "").trim();
  if (!/^[0-9a-fA-F-]{16,40}$/.test(userId)) {
    return json({ ok: false, message: "회원을 찾을 수 없어요." }, 400);
  }

  const db = createServerSupabase();
  let dbReady = true;
  let reportsDbReady = true;

  // 1) 심층 23문항 (member_client_state.deep_intake · 매장별 맵)
  let intake: Record<string, unknown> | null = null;
  let intakeStoreId = "";
  try {
    const { data, error } = await db
      .from("member_client_state")
      .select("deep_intake, updated_at")
      .eq("user_id", userId)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .maybeSingle();
    if (error) {
      if (isMissingTable(error.code)) dbReady = false;
      else console.log(`[admin/members/[id]] deep_intake 조회 실패 reason="${error.code ?? ""} ${error.message}"`);
    } else if (data) {
      const picked = pickIntake(data.deep_intake);
      if (picked) {
        intake = picked.intake;
        intakeStoreId = picked.storeId;
      }
    }
  } catch (e) {
    console.log(`[admin/members/[id]] deep_intake 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  // 2) 진단 이력 (checkups)
  const checkups: { id: string; timing: string; total: number | null; createdAt: string }[] = [];
  try {
    const { data, error } = await db
      .from("checkups")
      .select("id, timing, total, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (error) {
      if (!isMissingTable(error.code)) {
        console.log(`[admin/members/[id]] checkups 조회 실패 reason="${error.code ?? ""} ${error.message}"`);
      }
    } else {
      for (const r of (data ?? []) as Record<string, unknown>[]) {
        checkups.push({
          id: String(r.id ?? ""),
          timing: String(r.timing ?? "before"),
          total: typeof r.total === "number" ? r.total : null,
          createdAt: String(r.created_at ?? ""),
        });
      }
    }
  } catch (e) {
    console.log(`[admin/members/[id]] checkups 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  // 3) PDF 리포트 발행 이력 (report_logs)
  const reports: {
    id: number;
    plan: string;
    reportType: string;
    variant: string;
    storeName: string;
    createdAt: string;
  }[] = [];
  try {
    const { data, error } = await db
      .from("report_logs")
      .select("id, plan, report_type, variant, store_name, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (error) {
      if (isMissingTable(error.code)) reportsDbReady = false;
      else console.log(`[admin/members/[id]] report_logs 조회 실패 reason="${error.code ?? ""} ${error.message}"`);
    } else {
      for (const r of (data ?? []) as Record<string, unknown>[]) {
        reports.push({
          id: Number(r.id ?? 0),
          plan: String(r.plan ?? ""),
          reportType: String(r.report_type ?? ""),
          variant: r.variant === "full" ? "full" : "summary",
          storeName: typeof r.store_name === "string" ? r.store_name : "",
          createdAt: String(r.created_at ?? ""),
        });
      }
    }
  } catch (e) {
    console.log(`[admin/members/[id]] report_logs 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  return json({
    ok: true,
    dbReady,
    id: userId,
    intake,
    intakeStoreId,
    checkups,
    reports,
    reportsDbReady,
  });
}
