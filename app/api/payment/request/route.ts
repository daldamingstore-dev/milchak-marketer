import { connection } from "next/server";
import { PLANS, type PlanKey } from "@/lib/entitlement";
import { isPaidPlan } from "@/lib/plans";
import { tossConfigured } from "@/lib/billing/toss";
import { getBankInfo } from "@/lib/bank";
import { createServerSupabase } from "@/lib/supabase/server";
import { getUserFromRequest } from "@/lib/supabase/auth";

// 요금제 결제 신청 (라이트 월 29,000원 · 프로 월 59,000원 · VIP 올인원 월 129,000원).
// POST { plan: "light" | "pro" | "vip", note? } → { ok, message, dbReady?, id?, bank, planLabel?, price? }
// - note: 입금자명(입금 확인용 이름). 앞뒤 여백 제거 · 최대 80자로 잘라 subscription_requests.note 에 저장합니다.
// - bank: Vercel 환경변수 BANK_NAME · BANK_ACCOUNT · BANK_HOLDER 가 모두 있을 때만 { bankName, accountNumber, holder },
//   없으면 null (화면은 이메일 안내로 대체). 계좌 실값은 코드에 적지 않습니다.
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
      ? Array.from(body.note.replace(/\s+/g, " ").trim()).slice(0, 80).join("")
      : "";
  const bank = getBankInfo();

  try {
    const db = createServerSupabase();
    // 같은 요금제 대기 신청이 이미 있으면 중복으로 넣지 않고, 새로 적은 입금자명이 있으면 그 신청에 반영합니다.
    const { data: pending, error: pErr } = await db
      .from("subscription_requests")
      .select("id, plan, status, created_at, note")
      .eq("user_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .abortSignal(AbortSignal.timeout(5_000));
    if (pErr) throw new Error(`${pErr.code ?? ""} ${pErr.message}`.trim());
    const existing = (pending ?? [])[0];
    if (existing && existing.plan === plan) {
      if (note && note !== String(existing.note ?? "")) {
        const { error: nErr } = await db
          .from("subscription_requests")
          .update({ note })
          .eq("id", existing.id)
          .eq("status", "pending")
          .abortSignal(AbortSignal.timeout(5_000));
        if (nErr) throw new Error(`${nErr.code ?? ""} ${nErr.message}`.trim());
      }
      return json({
        ok: true,
        dbReady: true,
        id: existing.id,
        message: `${PLANS[plan].label} 플랜 결제 신청이 이미 접수되어 있어요. 대표가 확인하면 바로 열려요.`,
        bank,
        planLabel: PLANS[plan].label,
        price: PLANS[plan].price,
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
      bank,
      planLabel: PLANS[plan].label,
      price: PLANS[plan].price,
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
