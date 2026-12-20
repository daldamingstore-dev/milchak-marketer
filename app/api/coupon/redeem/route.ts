import { connection } from "next/server";
import {
  daysLeftUntil,
  expiryFromDays,
  getEntitlementForUser,
  isMissingTable,
  LOCK_MESSAGE,
  planLabel,
} from "@/lib/entitlement";
import { createServerSupabase } from "@/lib/supabase/server";
import { getUserFromRequest } from "@/lib/supabase/auth";
import { AI_TRIAL_LIMIT } from "@/lib/plans";

// 무료 체험 쿠폰 등록(기본 7일). 카드 등록·자동 결제 0원.
// POST { code } → { ok, entitlement?, message, dbReady? }
// - 쿠폰 표(coupons)의 기간(기본 7일, /admin 에서 1~365일 설정)만큼 정확히 이용권을 열고 만료일이 지나면 자동 잠금.
// - 같은 회원이 같은 쿠폰을 두 번 쓰지 못합니다(coupon_redemptions unique).
// - 011 SQL 전이면 dbReady:false 와 준비 중 안내로 우아하게 폴백합니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

function normalizeCode(v: unknown): string {
  if (typeof v !== "string") return "";
  return v
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/[^0-9A-Z가-힣-]/g, "")
    .slice(0, 40);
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
  const code = normalizeCode(body.code);
  if (code.length < 3) {
    return json({ ok: false, message: "쿠폰 코드를 정확히 입력해 주세요." }, 400);
  }

  const db = createServerSupabase();
  try {
    const { data: coupon, error } = await db
      .from("coupons")
      .select("code, days, max_uses, used_count, expires_at, active, note")
      .eq("code", code)
      .abortSignal(AbortSignal.timeout(5_000))
      .maybeSingle();

    if (error) {
      if (isMissingTable(error.code)) {
        return json({
          ok: false,
          dbReady: false,
          message:
            "쿠폰 등록표를 아직 준비 중이에요. 잠시 뒤 다시 시도하거나 대표님께 문의해 주세요.",
        });
      }
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    if (!coupon) {
      return json({ ok: false, message: "존재하지 않는 쿠폰 코드예요." }, 404);
    }
    if (coupon.active === false) {
      return json({ ok: false, message: "지금은 사용할 수 없는 쿠폰이에요." }, 400);
    }
    if (coupon.expires_at && new Date(String(coupon.expires_at)).getTime() < Date.now()) {
      return json({ ok: false, message: "유효기간이 지난 쿠폰이에요." }, 400);
    }
    const maxUses = Number(coupon.max_uses) || 1;
    const used = Number(coupon.used_count) || 0;
    if (used >= maxUses) {
      return json({ ok: false, message: "사용 횟수를 모두 쓴 쿠폰이에요." }, 400);
    }

    // 같은 회원이 이미 쓴 쿠폰인지 확인
    const { data: prev, error: prevErr } = await db
      .from("coupon_redemptions")
      .select("id")
      .eq("coupon_code", code)
      .eq("user_id", user.id)
      .abortSignal(AbortSignal.timeout(5_000))
      .maybeSingle();
    if (prevErr && !isMissingTable(prevErr.code)) {
      throw new Error(`${prevErr.code ?? ""} ${prevErr.message}`.trim());
    }
    if (prev) {
      return json({ ok: false, message: "이미 사용한 쿠폰이에요." }, 409);
    }

    // 기존 이용권이 아직 살아 있으면 그 만료일 뒤로 연장, 아니면 지금부터 정확히 days 일
    const days = Math.min(365, Math.max(1, Number(coupon.days) || 7));
    let base = new Date();
    try {
      const { data: cur } = await db
        .from("member_entitlements")
        .select("expires_at, status")
        .eq("user_id", user.id)
        .abortSignal(AbortSignal.timeout(5_000))
        .maybeSingle();
      if (cur?.status === "active" && cur.expires_at) {
        const t = new Date(String(cur.expires_at)).getTime();
        if (Number.isFinite(t) && t > base.getTime()) base = new Date(t);
      }
    } catch {
      // 기존 이용권을 못 읽어도 지금부터 계산
    }
    const expiresAt = expiryFromDays(days, base);
    const nowIso = new Date().toISOString();

    const { error: redeemErr } = await db
      .from("coupon_redemptions")
      .insert({
        coupon_code: code,
        user_id: user.id,
        redeemed_at: nowIso,
        expires_at: expiresAt,
      })
      .abortSignal(AbortSignal.timeout(5_000));
    if (redeemErr) {
      if ((redeemErr.code ?? "") === "23505") {
        return json({ ok: false, message: "이미 사용한 쿠폰이에요." }, 409);
      }
      throw new Error(`${redeemErr.code ?? ""} ${redeemErr.message}`.trim());
    }

    const { error: entErr } = await db
      .from("member_entitlements")
      .upsert(
        {
          user_id: user.id,
          plan: "coupon",
          status: "active",
          source: "coupon",
          started_at: nowIso,
          expires_at: expiresAt,
          memo: `쿠폰 ${code} (${days}일)`,
          updated_at: nowIso,
        },
        { onConflict: "user_id" },
      )
      .abortSignal(AbortSignal.timeout(5_000));
    if (entErr) throw new Error(`${entErr.code ?? ""} ${entErr.message}`.trim());

    await db
      .from("coupons")
      .update({ used_count: used + 1 })
      .eq("code", code)
      .abortSignal(AbortSignal.timeout(5_000));

    const info = await getEntitlementForUser(user.id, user.email);
    return json({
      ok: true,
      dbReady: true,
      message: `${days}일 무료 체험 이용권이 열렸어요. AI ${AI_TRIAL_LIMIT}회가 함께 열립니다. ${
        info.expiresAt
          ? new Date(info.expiresAt).toLocaleDateString("ko-KR", {
              timeZone: "Asia/Seoul",
              month: "long",
              day: "numeric",
            })
          : ""
      }까지 모든 기능을 쓸 수 있어요.`,
      entitlement: {
        status: info.status,
        plan: info.plan,
        planLabel: planLabel(info.plan),
        expiresAt: info.expiresAt,
        daysLeft: daysLeftUntil(info.expiresAt),
        isAdmin: info.isAdmin,
        dbReady: info.dbReady,
      },
    });
  } catch (e) {
    console.log(
      `[coupon] 등록 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, message: LOCK_MESSAGE });
  }
}
