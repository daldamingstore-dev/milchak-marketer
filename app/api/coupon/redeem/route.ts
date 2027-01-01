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
import { ensureBrandForUser } from "@/lib/ensureBrand";
import { attachPendingSignupBonus } from "@/lib/referral";
import { bonusPeriodKey, getRemaining } from "@/lib/usage";
import { AI_TRIAL_LIMIT } from "@/lib/plans";

// 무료 체험 쿠폰 등록(기본 7일). 카드 등록·자동 결제 0원.
// POST { code } → { ok, entitlement?, message, dbReady? }
// - 쿠폰 표(coupons)의 기간(기본 7일, /admin 에서 1~365일 설정)만큼 정확히 이용권을 열고 만료일이 지나면 자동 잠금.
// - 체험 쿠폰은 계정당 1회만: 같은 계정(user_id)이 coupon_redemptions 에서 한 번이라도 쿠폰을 쓴 적이 있으면
//   (만료 후에도 포함) 다른 쿠폰 코드를 넣더라도 재사용·연장을 절대 허용하지 않습니다.
//   (DB unique index coupon_redemptions_one_per_user 로 동시 요청도 막습니다 — 013 SQL)
// - 011 SQL 전이면 dbReady:false 와 준비 중 안내로 우아하게 폴백합니다.

const ONE_TRIAL_MESSAGE =
  "무료 체험 쿠폰은 계정당 1회만 사용할 수 있어요. 계속 이용하려면 요금제를 신청해 주세요.";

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

    // 체험 쿠폰 1인 1회 엄격 제한: 같은 계정이 예전에 어떤 쿠폰이든 한 번이라도 썼으면(만료 후에도) 차단합니다.
    const { data: prevRows, error: prevErr } = await db
      .from("coupon_redemptions")
      .select("id, coupon_code, redeemed_at")
      .eq("user_id", user.id)
      .limit(1)
      .abortSignal(AbortSignal.timeout(5_000));
    if (prevErr && !isMissingTable(prevErr.code)) {
      throw new Error(`${prevErr.code ?? ""} ${prevErr.message}`.trim());
    }
    if (Array.isArray(prevRows) && prevRows.length > 0) {
      return json({ ok: false, message: ONE_TRIAL_MESSAGE }, 409);
    }

    // 기존 이용권 확인: 체험(coupon)으로 이미 열린 기록이 있으면(만료 후에도) 다시 열거나 연장하지 않습니다.
    type EntRow = {
      plan?: unknown;
      source?: unknown;
      status?: unknown;
      expires_at?: unknown;
    };
    let cur: EntRow | null = null;
    try {
      const { data: curRow } = await db
        .from("member_entitlements")
        .select("plan, source, status, expires_at")
        .eq("user_id", user.id)
        .abortSignal(AbortSignal.timeout(5_000))
        .maybeSingle();
      cur = (curRow ?? null) as EntRow | null;
    } catch {
      cur = null;
    }
    if (cur && (cur.plan === "coupon" || cur.source === "coupon")) {
      return json({ ok: false, message: ONE_TRIAL_MESSAGE }, 409);
    }

    // 기존 유료 이용권이 아직 살아 있으면 그 만료일 뒤로 연장, 아니면 지금부터 정확히 days 일
    const days = Math.min(365, Math.max(1, Number(coupon.days) || 7));
    let base = new Date();
    if (cur?.status === "active" && cur.expires_at) {
      const t = new Date(String(cur.expires_at)).getTime();
      if (Number.isFinite(t) && t > base.getTime()) base = new Date(t);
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
        return json({ ok: false, message: ONE_TRIAL_MESSAGE }, 409);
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

    // 7일 체험을 여는 순간 brands 기본 행을 만들어 둡니다.
    // (무료진단 → 쿠폰 체험 → /home 동선에서 /interview 를 거치지 않아도 AI 코치·주간 글감이 열리도록)
    await ensureBrandForUser(user.id);

    // 추천인 코드로 가입해 대기 중이던 첫 AI +10회 보너스('trial')를 이번 체험 기간에 붙입니다.
    await attachPendingSignupBonus(user.id, bonusPeriodKey({
      status: "active",
      plan: "coupon",
      planLabel: "",
      expiresAt,
      startedAt: nowIso,
      daysLeft: days,
      isAdmin: false,
      dbReady: true,
      expired: false,
      expiredPlan: null,
      expiredAt: null,
    }));

    await db
      .from("coupons")
      .update({ used_count: used + 1 })
      .eq("code", code)
      .abortSignal(AbortSignal.timeout(5_000));

    const info = await getEntitlementForUser(user.id, user.email);
    // 추천인 코드로 가입해 받은 첫 AI +10회 보너스가 있으면 안내에 함께 적어 줍니다.
    let bonusNote = "";
    try {
      const rem = await getRemaining(user.id, info);
      if (rem.bonus > 0) {
        bonusNote = ` 추천인 보너스 +${rem.bonus}회가 더해져 이번 체험 기간 AI ${rem.limit + rem.bonus}회를 쓸 수 있어요.`;
      }
    } catch {
      // 보너스 안내는 실패해도 쿠폰 등록은 그대로 성공
    }
    return json({
      ok: true,
      dbReady: true,
      message: `초대 쿠폰으로 ${days}일 무료 체험 이용권이 열렸어요. AI ${AI_TRIAL_LIMIT}회가 함께 열립니다.${bonusNote} ${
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
