import { connection } from "next/server";
import { getEntitlementForUser, isMissingTable } from "@/lib/entitlement";
import { getUserFromRequest } from "@/lib/supabase/auth";
import { createServerSupabase } from "@/lib/supabase/server";

// 고객 PDF 리포트 발행 기록 · 고객이 'PDF 받기'를 누르면 1행 쌓입니다.
// POST { snapshot: FeedbackReportPdfInput } → { ok, logged, dbReady, id, reportType, variant, message? }
// - 로그인 세션(Bearer) 필수 · 프로(pro) · VIP(vip) · 대표(admin)만 기록할 수 있습니다.
// - 리포트 종류는 서버가 플랜으로 정합니다: 프로 = summary(2쪽 요약) · VIP/대표 = full(5쪽 풀 컨설팅).
// - 018_report_logs.sql 전이어도 크래시 없이 { ok:true, logged:false, dbReady:false } 로 답합니다(PDF는 그대로 열림).

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const MAX_SNAPSHOT_CHARS = 120_000;

function planReport(plan: string | null): {
  variant: "summary" | "full";
  reportType: "pro_summary" | "vip_full";
} | null {
  if (plan === "pro") return { variant: "summary", reportType: "pro_summary" };
  if (plan === "vip" || plan === "admin") return { variant: "full", reportType: "vip_full" };
  return null;
}

export async function POST(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, locked: true, message: "로그인이 필요해요." }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래에서 400
  }
  const snapshot = body.snapshot;
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    return json({ ok: false, dbReady: true, message: "리포트 내용이 비어 있어요." }, 400);
  }
  let serialized = "";
  try {
    serialized = JSON.stringify(snapshot);
  } catch {
    serialized = "";
  }
  if (!serialized || serialized.length > MAX_SNAPSHOT_CHARS) {
    return json({ ok: false, dbReady: true, message: "리포트 내용을 읽지 못했어요." }, 400);
  }

  const entitlement = await getEntitlementForUser(user.id, user.email);
  if (entitlement.status !== "active") {
    return json(
      {
        ok: false,
        locked: true,
        expired: entitlement.expired,
        dbReady: entitlement.dbReady,
        message: entitlement.expired
          ? "이용권이 끝나 PDF 리포트를 받을 수 없어요. 요금제를 확인해 주세요."
          : "PDF 리포트는 프로·VIP 전용 혜택이에요. 요금제를 확인해 주세요.",
      },
      403,
    );
  }
  const mapped = planReport(entitlement.plan);
  if (!mapped) {
    return json(
      {
        ok: false,
        locked: true,
        dbReady: entitlement.dbReady,
        message: "PDF 리포트는 프로·VIP 전용 혜택이에요. 요금제를 확인해 주세요.",
      },
      403,
    );
  }

  try {
    const snapshotObj = JSON.parse(serialized) as Record<string, unknown>;
    const storeName =
      typeof snapshotObj.storeName === "string" ? snapshotObj.storeName.slice(0, 120) : "";
    const { data, error } = await createServerSupabase()
      .from("report_logs")
      .insert({
        user_id: user.id,
        email: user.email ?? null,
        plan: entitlement.plan,
        report_type: mapped.reportType,
        variant: mapped.variant,
        store_name: storeName,
        snapshot: snapshotObj,
      })
      .select("id")
      .abortSignal(AbortSignal.timeout(6_000))
      .maybeSingle();
    if (error) {
      if (isMissingTable(error.code)) {
        return json({
          ok: true,
          logged: false,
          dbReady: false,
          reportType: mapped.reportType,
          variant: mapped.variant,
          message: "발행 기록 표가 아직 준비되지 않았어요.",
        });
      }
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    return json({
      ok: true,
      logged: true,
      dbReady: true,
      id: data?.id ?? null,
      reportType: mapped.reportType,
      variant: mapped.variant,
    });
  } catch (e) {
    console.log(`[report/log] 저장 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json(
      {
        ok: false,
        logged: false,
        dbReady: true,
        reportType: mapped.reportType,
        variant: mapped.variant,
        message: "발행 기록을 남기지 못했어요.",
      },
      503,
    );
  }
}
