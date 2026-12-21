import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { daysLeftUntil, isMissingTable, planLabel } from "@/lib/entitlement";
import { PLAN_CARDS, isPaidPlan, type PlanKey } from "@/lib/plans";
import { attachPendingSignupBonus } from "@/lib/referral";
import { createServerSupabase } from "@/lib/supabase/server";

// 대표 전용 /admin — 요금제 결제 신청 목록과 1클릭 승인.
// GET  → { ok, dbReady, requests: AdminRequest[] }
// POST { id, action: "approve" | "reject" } → { ok, dbReady, message }
// 승인하면 member_entitlements 에 그 요금제로 30일 이용권을 열어 줍니다(추천인 대기 보너스도 현재 기간에 붙임).

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

function maskEmail(v: string): string {
  const [id, domain] = v.split("@");
  if (!id || !domain) return "";
  return `${id.slice(0, 2)}***@${domain}`;
}

interface AdminRequest {
  id: number;
  userId: string;
  email: string;
  plan: PlanKey;
  planLabel: string;
  price: number;
  note: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  processedAt: string | null;
}

const PRICE: Record<PlanKey, number> = {
  light: PLAN_CARDS.light.priceNumber,
  pro: PLAN_CARDS.pro.priceNumber,
  vip: PLAN_CARDS.vip.priceNumber,
};

function planOf(v: unknown): PlanKey {
  return isPaidPlan(v) ? v : "light";
}

export async function GET(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  try {
    const { data, error } = await createServerSupabase()
      .from("subscription_requests")
      .select("id, user_id, email, plan, note, status, created_at, processed_at")
      .order("created_at", { ascending: false })
      .limit(200)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) {
      if (isMissingTable(error.code)) return json({ ok: true, dbReady: false, requests: [] });
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    const requests: AdminRequest[] = (data ?? []).map((r) => {
      const plan = planOf(r.plan);
      return {
        id: Number(r.id),
        userId: String(r.user_id ?? ""),
        email: maskEmail(String(r.email ?? "")),
        plan,
        planLabel: planLabel(plan),
        price: PRICE[plan],
        note: String(r.note ?? ""),
        status: r.status === "approved" ? "approved" : r.status === "rejected" ? "rejected" : "pending",
        createdAt: String(r.created_at ?? ""),
        processedAt: typeof r.processed_at === "string" ? r.processed_at : null,
      };
    });
    return json({ ok: true, dbReady: true, requests });
  } catch (e) {
    console.log(`[admin/requests] 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, dbReady: true, requests: [] });
  }
}

export async function POST(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 400
  }
  const id = Number(body.id);
  const action = body.action;
  if (!Number.isFinite(id) || !["approve", "reject"].includes(String(action))) {
    return json({ ok: false, message: "요청이 올바르지 않아요." }, 400);
  }
  const db = createServerSupabase();
  const now = new Date();
  const nowIso = now.toISOString();
  try {
    const { data: req, error: rErr } = await db
      .from("subscription_requests")
      .select("id, user_id, plan, status")
      .eq("id", id)
      .abortSignal(AbortSignal.timeout(5_000))
      .maybeSingle();
    if (rErr) throw new Error(`${rErr.code ?? ""} ${rErr.message}`.trim());
    if (!req) return json({ ok: false, message: "신청을 찾을 수 없어요." }, 404);
    if (req.status !== "pending") {
      return json({ ok: true, dbReady: true, message: "이미 처리한 신청이에요." });
    }

    if (action === "reject") {
      const { error } = await db
        .from("subscription_requests")
        .update({ status: "rejected", processed_at: nowIso })
        .eq("id", id)
        .abortSignal(AbortSignal.timeout(5_000));
      if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
      return json({ ok: true, dbReady: true, message: "신청을 거절 처리했어요." });
    }

    const plan = planOf(req.plan);
    const expiresAt = new Date(now.getTime() + 30 * 86_400_000).toISOString();
    const { error: entErr } = await db
      .from("member_entitlements")
      .upsert(
        {
          user_id: req.user_id,
          plan,
          status: "active",
          source: "manual",
          started_at: nowIso,
          expires_at: expiresAt,
          memo: `결제 신청 #${id} 승인 · ${planLabel(plan)} 30일`,
          updated_at: nowIso,
        },
        { onConflict: "user_id" },
      )
      .abortSignal(AbortSignal.timeout(5_000));
    if (entErr) throw new Error(`${entErr.code ?? ""} ${entErr.message}`.trim());

    // 추천인 코드로 가입해 대기 중이던 첫 AI +10회 보너스를 이번 구독 기간에 붙입니다.
    const kst = new Date(now.getTime() + 9 * 3_600_000);
    await attachPendingSignupBonus(
      req.user_id,
      `month:${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, "0")}`,
    );

    const { error: upErr } = await db
      .from("subscription_requests")
      .update({ status: "approved", processed_at: nowIso })
      .eq("id", id)
      .abortSignal(AbortSignal.timeout(5_000));
    if (upErr) throw new Error(`${upErr.code ?? ""} ${upErr.message}`.trim());

    return json({
      ok: true,
      dbReady: true,
      message: `${planLabel(plan)} 30일 이용권을 열었어요. (${daysLeftUntil(expiresAt)}일 남음)`,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (isMissingTable(msg.split(" ")[0])) {
      return json({
        ok: false,
        dbReady: false,
        message: "결제 신청 표가 아직 없어요. 011 SQL 마이그레이션을 먼저 실행해 주세요.",
      });
    }
    console.log(`[admin/requests] 처리 실패 reason="${msg}"`);
    return json({ ok: false, message: "처리하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
  }
}
