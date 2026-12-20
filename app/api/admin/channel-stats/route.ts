import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { isMissingTable } from "@/lib/entitlement";
import { createServerSupabase } from "@/lib/supabase/server";

// 대표 전용 /admin — 📊 채널별 유입 · 유료 전환 통계
// GET → { ok, dbReady, channels: [{ prefix, label, couponUsers, paidUsers, rate }], total }
// - 6개 유입 채널: CARD- 명함 구매 / CLASS- 강의·수강생 / EDU- 소셜에듀텍 / CONSULT- 1:1 컨설팅 / INSTA- 인스타·SNS / VIP- VIP 초대
// - 쿠폰 유입(체험): coupon_redemptions.coupon_code 앞부분이 prefix 인 행의 서로 다른 user_id 수
// - 유료 전환: 그 유입자 중 member_entitlements.plan 이 light/pro/vip 인 사람 수
// - 전환율(%) = 유료 전환 ÷ 쿠폰 유입 × 100 (소수 첫째 자리)

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const CHANNEL_STATS = [
  { prefix: "CARD-", label: "명함 구매" },
  { prefix: "CLASS-", label: "강의·수강생" },
  { prefix: "EDU-", label: "소셜에듀텍" },
  { prefix: "CONSULT-", label: "1:1 컨설팅" },
  { prefix: "INSTA-", label: "인스타·SNS" },
  { prefix: "VIP-", label: "VIP 초대" },
] as const;

const PAID_PLANS = new Set(["light", "pro", "vip"]);

interface ChannelStat {
  prefix: string;
  label: string;
  couponUsers: number;
  paidUsers: number;
  /** 0~100, 쿠폰 유입이 없으면 null */
  rate: number | null;
}

function rateOf(paid: number, coupon: number): number | null {
  if (coupon <= 0) return null;
  return Math.round((paid / coupon) * 1000) / 10;
}

export async function GET(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  const empty = (dbReady: boolean) =>
    json({
      ok: true,
      dbReady,
      channels: CHANNEL_STATS.map((c) => ({
        prefix: c.prefix,
        label: c.label,
        couponUsers: 0,
        paidUsers: 0,
        rate: null,
      })),
      total: { couponUsers: 0, paidUsers: 0, rate: null },
    });

  try {
    const db = createServerSupabase();
    // 1) 쿠폰 사용 기록 (채널 접두사별 서로 다른 사용자)
    const { data: redemptions, error: rErr } = await db
      .from("coupon_redemptions")
      .select("coupon_code, user_id")
      .limit(20000)
      .abortSignal(AbortSignal.timeout(8_000));
    if (rErr) {
      if (isMissingTable(rErr.code)) return empty(false);
      throw new Error(`${rErr.code ?? ""} ${rErr.message}`.trim());
    }
    const usersByChannel: Record<string, Set<string>> = {};
    const allUsers = new Set<string>();
    for (const row of (redemptions ?? []) as Record<string, unknown>[]) {
      const code = String(row.coupon_code ?? "").toUpperCase();
      const uid = String(row.user_id ?? "");
      if (!uid) continue;
      const ch = CHANNEL_STATS.find((c) => code.startsWith(c.prefix));
      allUsers.add(uid);
      if (!ch) continue;
      (usersByChannel[ch.prefix] ||= new Set<string>()).add(uid);
    }

    // 2) 유료 전환 확인 (member_entitlements.plan ∈ light/pro/vip)
    const paidUsers = new Set<string>();
    if (allUsers.size > 0) {
      const ids = [...allUsers];
      const chunk = 500;
      for (let i = 0; i < ids.length; i += chunk) {
        const { data: ents, error: eErr } = await db
          .from("member_entitlements")
          .select("user_id, plan")
          .in("user_id", ids.slice(i, i + chunk))
          .abortSignal(AbortSignal.timeout(8_000));
        if (eErr) {
          if (isMissingTable(eErr.code)) return empty(false);
          throw new Error(`${eErr.code ?? ""} ${eErr.message}`.trim());
        }
        for (const e of (ents ?? []) as Record<string, unknown>[]) {
          if (PAID_PLANS.has(String(e.plan ?? ""))) paidUsers.add(String(e.user_id ?? ""));
        }
      }
    }

    const channels: ChannelStat[] = CHANNEL_STATS.map((c) => {
      const users = usersByChannel[c.prefix] ?? new Set<string>();
      const couponUsers = users.size;
      let paid = 0;
      for (const u of users) if (paidUsers.has(u)) paid += 1;
      return {
        prefix: c.prefix,
        label: c.label,
        couponUsers,
        paidUsers: paid,
        rate: rateOf(paid, couponUsers),
      };
    });
    let totalPaid = 0;
    for (const u of allUsers) if (paidUsers.has(u)) totalPaid += 1;
    return json({
      ok: true,
      dbReady: true,
      channels,
      total: {
        couponUsers: allUsers.size,
        paidUsers: totalPaid,
        rate: rateOf(totalPaid, allUsers.size),
      },
    });
  } catch (e) {
    console.log(
      `[admin/channel-stats] 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return empty(true);
  }
}
