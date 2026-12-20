import { connection } from "next/server";
import { PLANS, type PlanKey } from "@/lib/entitlement";
import { isPaidPlan } from "@/lib/plans";
import { tossConfigured } from "@/lib/billing/toss";
import { createServerSupabase } from "@/lib/supabase/server";
import { getUserFromRequest } from "@/lib/supabase/auth";

// 요금제 결제 신청 (라이트 월 29,000원 · 프로 월 59,000원 · VIP 올인원 월 129,000원).
// POST { plan: "light" | "pro" | "vip", note? } → { ok, message, dbReady?, id? }
// 지금은 신청 → /admin 1클릭 승인으로 이용권이 열립니다.
// 토스 정기결제(빌링키) 연동 루트는 lib/billing/toss.ts 뼈대를 그대로 이어서 붙이면 됩니다.
// 결제·카드 등록은 일어나지 않습니다(자동 결제 0원). 승인 전까지 비용이 나가지 않아요.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const MISSING = new Set(["PGRST205", "42P01"]);

export async function POST(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, message: "로그인이 필요해요." }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래에서 400
  }
  const plan = isPaidPlan(body.plan) ? (body.plan as PlanKey) : null;
  if (!plan) return json({ ok: false, message: "요금제를 먼저 골라 주세요." }, 400);
  const note =
    typeof body.note === "string"
      ? Array.from(body.note.replace(/\s+/g, " ").trim()).slice(0, 200).join("")
      : "";

  try {
    const db = createServerSupabase();
    // 같은 요금제 대기 신청이 이미 있으면 중복으로 넣지 않습니다.
    const { data: pending, error: pErr } = await db
      .from("subscription_requests")
      .select("id, plan, status, created_at")
      .eq("user_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .abortSignal(AbortSignal.timeout(5_000));
    if (pErr) throw new Error(`${pErr.code ?? ""} ${pErr.message}`.trim());
    const existing = (pending ?? [])[0];
    if (existing && existing.plan === plan) {
      return json({
        ok: true,
        dbReady: true,
        id: existing.id,
        message: `${PLANS[plan].label} 플랜 결제 신청이 이미 접수되어 있어요. 대표가 확인하면 바로 열려요.`,
        tossReady: tossConfigured(),
      });
    }

    const { data, error } = await db
      .from("subscription_requests")
      .insert({ user_id: user.id, email: user.email, plan, note, status: "pending" })
      .select("id")
      .abortSignal(AbortSignal.timeout(5_000))
      .single();
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());

    return json({
      ok: true,
      dbReady: true,
      id: (data as { id?: unknown })?.id,
      message: `${PLANS[plan].label} ${PLANS[plan].priceLabel} 플랜 신청을 접수했어요. 카드 등록·자동 결제는 없고, 대표가 확인하면 이용권이 열려요.`,
      tossReady: tossConfigured(),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (MISSING.has(msg.split(" ")[0] ?? "")) {
      return json({
        ok: false,
        dbReady: false,
        message:
          "결제 신청 표를 아직 준비 중이에요. 잠시 뒤 다시 시도하거나 대표님께 문의해 주세요.",
      });
    }
    console.log(`[payment] 신청 실패 reason="${msg}"`);
    return json({ ok: false, message: "신청을 접수하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
  }
}
