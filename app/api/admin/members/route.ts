import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { normalizeCheckupProfile, normalizeScores, areaScores } from "@/lib/checkup";
import { compassPointAtAngle, resolveCompassAngle } from "@/lib/compass";
import { dnaTypeForAngle } from "@/lib/dna";
import { adminEmails, daysLeftUntil, isMissingTable, planLabel } from "@/lib/entitlement";
import { maxStoresForPlan } from "@/lib/plans";
import { storeIndustry } from "@/lib/storeInfo";
import { attachPendingSignupBonus } from "@/lib/referral";
import { createServerSupabase } from "@/lib/supabase/server";
import type {
  CheckupDnaAnswers,
  CheckupLeanCanvas,
  CheckupProfileAnswers,
  CheckupScores,
  CheckupStoreInfo,
} from "@/types";

// 대표 전용 /admin — 회원 목록 및 이용권(On/Off · 만료일 연장).
// GET  → { ok, dbReady, members: AdminMember[] }
//   회원별로 최신 checkups(상호명·업종·밀착 나침반 각도·비즈니스 DNA 유형) +
//   usage_logs(누적·이번 달 AI 사용 횟수) + coupon_redemptions(유입 쿠폰 코드/채널) 를 붙여 돌려줍니다.
// POST { userId, action: "grant" | "extend" | "revoke", days?, plan? } → { ok, dbReady, message, member? }
// 011 SQL 전이면 dbReady:false 로 우아하게 폴백합니다(대표 계정은 항상 통과).

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

function maskEmail(v: string): string {
  const [id, domain] = v.split("@");
  if (!id || !domain) return "";
  return `${id.slice(0, 2)}***@${domain}`;
}

interface AdminMemberCheckup {
  createdAt: string;
  timing: string;
  total: number | null;
  areas: Record<string, number> | null;
  bottleneckType: string | null;
  weeklyInquiries: number | null;
  memo: string;
  scores: CheckupScores | null;
  store: CheckupStoreInfo | null;
  storeIndustry: string;
  dna: CheckupDnaAnswers | null;
  inflowType: string;
  strengthType: string;
  leanCanvas: CheckupLeanCanvas | null;
  compassAngle: number | null;
  dnaType: { emoji: string; name: string; tagline: string; strategy: string } | null;
  compass: { angle: number; zoneLabel: string; primaryChannel: string; secondChannel: string } | null;
}

interface AdminMember {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  plan: string | null;
  planLabel: string;
  status: "active" | "locked";
  entitlementStatus: string | null;
  source: string | null;
  expiresAt: string | null;
  daysLeft: number | null;
  isAdmin: boolean;
  /** 최신 checkups.profile.store 기준 */
  storeName: string;
  industry: string;
  /** 밀착 나침반 각도(0~359) · 비즈니스 DNA 유형 이름. 진단 전이면 null/"" */
  compassAngle: number | null;
  dnaTypeName: string;
  /** usage_logs 건수 */
  aiTotal: number;
  aiMonth: number;
  /** coupon_redemptions 최신 쿠폰 코드와 채널 이름 */
  couponCode: string;
  couponChannel: string;
  /** 멸티 매장(2027-01-01): 요금제 한도 안의 매장 수·매장별 이름과 최근 점수.
   *  매장 목록은 회원 브라우저(localStorage)에 저장되므로 서버는 진단에 기록된 가게 이름·최근 점수로
   *  안전하게 1호점을 보여 주고, 데이터가 없는 회원은 '1곳'으로 표시합니다. */
  storeCount: number;
  storeLimit: number;
  stores: { id: string; name: string; recentScore: number | null }[];
  /** 최신 checkup 전체 상세(진단 상세 보기 펼침용) */
  latestCheckup: AdminMemberCheckup | null;
}

const COUPON_CHANNELS = [
  { prefix: "CARD-", label: "명함 구매" },
  { prefix: "CLASS-", label: "강의·수강생" },
  { prefix: "EDU-", label: "소셜에듀텍" },
  { prefix: "CONSULT-", label: "1:1 컨설팅" },
  { prefix: "INSTA-", label: "인스타·SNS" },
  { prefix: "VIP-", label: "VIP 초대" },
] as const;

function couponChannelLabel(code: string): string {
  const up = code.toUpperCase();
  return COUPON_CHANNELS.find((c) => up.startsWith(c.prefix))?.label ?? "";
}

/** 한국 시간 이번 달 1일 00:00 (UTC ISO) */
function kstMonthStartIso(): string {
  const kst = new Date(Date.now() + 9 * 3_600_000);
  return new Date(
    Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), 1) - 9 * 3_600_000,
  ).toISOString();
}

const MAX_DAYS = 365;

export async function GET(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  const db = createServerSupabase();
  let dbReady = true;
  let users: { id: string; email?: string | null; created_at?: string; user_metadata?: Record<string, unknown> }[] = [];
  try {
    const { data, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) throw error;
    users = data.users as typeof users;
  } catch (e) {
    console.log(`[admin/members] 사용자 목록 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, dbReady, members: [] }, 500);
  }

  const entMap = new Map<string, { plan: string; status: string; source: string; expires_at: string | null }>();
  try {
    const { data, error } = await db
      .from("member_entitlements")
      .select("user_id, plan, status, source, expires_at")
      .limit(1000)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) {
      if (isMissingTable(error.code)) dbReady = false;
      else throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    } else {
      for (const r of data ?? []) {
        entMap.set(String(r.user_id), {
          plan: String(r.plan ?? "coupon"),
          status: String(r.status ?? "expired"),
          source: String(r.source ?? "coupon"),
          expires_at: typeof r.expires_at === "string" ? r.expires_at : null,
        });
      }
    }
  } catch (e) {
    console.log(`[admin/members] 이용권 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  // ── 최신 checkups · usage_logs · coupon_redemptions 조인 (실패해도 회원 목록은 그대로) ──
  const checkupMap = new Map<string, AdminMemberCheckup>();
  try {
    type CheckupRow = Record<string, unknown>;
    const readCheckups = (columns: string) =>
      db
        .from("checkups")
        .select(columns)
        .order("created_at", { ascending: false })
        .limit(2000)
        .abortSignal(AbortSignal.timeout(6_000));
    let { data, error } = await readCheckups(
      "user_id, timing, total, areas, bottleneck_type, weekly_inquiries, memo, profile, scores, created_at",
    );
    if (error && (error.code === "42703" || error.code === "PGRST204")) {
      // 예전 스키마(일부 열 없음)면 있는 열만 읽습니다.
      ({ data, error } = await readCheckups("user_id, total, areas, profile, scores, created_at"));
    }
    if (error) {
      if (!isMissingTable(error.code)) {
        console.log(`[admin/members] checkups 조회 실패 reason="${error.code ?? ""} ${error.message}"`);
      }
    } else {
      for (const raw of (data ?? []) as unknown as CheckupRow[]) {
        const uid = String(raw.user_id ?? "");
        if (!uid || checkupMap.has(uid)) continue;
        const prof = normalizeCheckupProfile(raw.profile);
        const rawScores = raw.scores && typeof raw.scores === "object" ? raw.scores : null;
        const scores = rawScores ? normalizeScores(rawScores) : null;
        const rawAreas = raw.areas && typeof raw.areas === "object" ? (raw.areas as Record<string, number>) : null;
        const areas =
          rawAreas ??
          (scores
            ? (areaScores(scores) as unknown as Record<string, number>)
            : null);

        let compassAngle: number | null = null;
        let dnaType: AdminMemberCheckup["dnaType"] = null;
        let compass: AdminMemberCheckup["compass"] = null;
        if (prof) {
          try {
            compassAngle = resolveCompassAngle(prof, scores);
            const dt = dnaTypeForAngle(compassAngle);
            dnaType = { emoji: dt.emoji, name: dt.name, tagline: dt.tagline, strategy: dt.strategy };
            const pt = compassPointAtAngle(compassAngle);
            compass = {
              angle: compassAngle,
              zoneLabel: pt.zoneLabel ?? "",
              primaryChannel: pt.primaryChannel ?? pt.channels[0],
              secondChannel: pt.channels[1],
            };
          } catch {
            compassAngle = null;
          }
        }
        checkupMap.set(uid, {
          createdAt: String(raw.created_at ?? ""),
          timing: String(raw.timing ?? "before"),
          total: typeof raw.total === "number" ? raw.total : null,
          areas,
          bottleneckType: typeof raw.bottleneck_type === "string" ? raw.bottleneck_type : null,
          weeklyInquiries: typeof raw.weekly_inquiries === "number" ? raw.weekly_inquiries : null,
          memo: typeof raw.memo === "string" ? raw.memo : "",
          scores,
          store: prof?.store ?? null,
          storeIndustry: storeIndustry(prof?.store),
          dna: prof?.dna ?? null,
          inflowType: prof?.inflowType ?? "",
          strengthType: prof?.strengthType ?? "",
          leanCanvas: prof?.leanCanvas ?? null,
          compassAngle,
          dnaType,
          compass,
        });
      }
    }
  } catch (e) {
    console.log(`[admin/members] checkups 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  const usageTotal = new Map<string, number>();
  const usageMonth = new Map<string, number>();
  try {
    const monthStart = kstMonthStartIso();
    const { data, error } = await db
      .from("usage_logs")
      .select("user_id, created_at")
      .limit(50000)
      .abortSignal(AbortSignal.timeout(8_000));
    if (error) {
      console.log(`[admin/members] usage_logs 조회 실패 reason="${error.code ?? ""} ${error.message}"`);
    } else {
      for (const r of data ?? []) {
        const uid = String(r.user_id ?? "");
        if (!uid) continue;
        usageTotal.set(uid, (usageTotal.get(uid) ?? 0) + 1);
        if (String(r.created_at ?? "") >= monthStart) {
          usageMonth.set(uid, (usageMonth.get(uid) ?? 0) + 1);
        }
      }
    }
  } catch (e) {
    console.log(`[admin/members] usage_logs 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  const couponMap = new Map<string, string>();
  try {
    const { data, error } = await db
      .from("coupon_redemptions")
      .select("user_id, coupon_code, redeemed_at")
      .order("redeemed_at", { ascending: false })
      .limit(5000)
      .abortSignal(AbortSignal.timeout(6_000));
    if (error) {
      if (!isMissingTable(error.code)) {
        console.log(`[admin/members] coupon_redemptions 조회 실패 reason="${error.code ?? ""} ${error.message}"`);
      }
    } else {
      for (const r of data ?? []) {
        const uid = String(r.user_id ?? "");
        if (uid && !couponMap.has(uid)) couponMap.set(uid, String(r.coupon_code ?? ""));
      }
    }
  } catch (e) {
    console.log(`[admin/members] coupon_redemptions 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  const admins = adminEmails();
  const members: AdminMember[] = users.map((u) => {
    const mail = (u.email ?? "").toLowerCase();
    const isAdmin = !!mail && admins.has(mail);
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    const name =
      (typeof meta.business_name === "string" && meta.business_name) ||
      (typeof meta.owner_name === "string" && meta.owner_name) ||
      "";
    const row = entMap.get(u.id);
    const left = row?.expires_at ? daysLeftUntil(row.expires_at) : null;
    const active =
      isAdmin ||
      (!!row && row.status === "active" && (!row.expires_at || (left !== null && left > 0)));

    // 가게·진단 정보 (최신 checkups 기준)
    const detail = checkupMap.get(u.id) ?? null;
    const store = detail?.store ?? null;
    const storeName = store?.name ?? "";
    const industry = detail?.storeIndustry || "";
    const compassAngle = detail?.compassAngle ?? null;
    const dnaTypeName = detail?.dnaType?.name ?? "";
    const couponCode = couponMap.get(u.id) ?? "";
    const planKey = isAdmin ? "admin" : (row?.plan as string | undefined) ?? null;
    const storeLimit = maxStoresForPlan(active ? planKey : "light");
    const storeCount = 1;
    const stores = [
      {
        id: "store-1",
        name: storeName || "1호점",
        recentScore: detail?.total ?? null,
      },
    ];

    return {
      id: u.id,
      email: maskEmail(mail) || "(이메일 없음)",
      name,
      createdAt: String(u.created_at ?? ""),
      plan: isAdmin ? "admin" : (row?.plan as string | undefined) ?? null,
      planLabel: isAdmin ? planLabel("admin") : planLabel(row?.plan ?? null),
      status: active ? "active" : "locked",
      entitlementStatus: isAdmin ? "admin" : row?.status ?? null,
      source: isAdmin ? "admin" : row?.source ?? null,
      expiresAt: row?.expires_at ?? null,
      daysLeft: left,
      isAdmin,
      storeName,
      industry,
      compassAngle,
      dnaTypeName,
      aiTotal: usageTotal.get(u.id) ?? 0,
      aiMonth: usageMonth.get(u.id) ?? 0,
      couponCode,
      couponChannel: couponChannelLabel(couponCode),
      storeCount,
      storeLimit,
      stores,
      latestCheckup: detail,
    };
  });
  members.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return json({ ok: true, dbReady, members });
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
  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  const action = body.action;
  if (!userId || !["grant", "extend", "revoke"].includes(String(action))) {
    return json({ ok: false, message: "요청이 올바르지 않아요." }, 400);
  }
  const daysRaw = Number(body.days);
  const days = Number.isFinite(daysRaw) && daysRaw > 0 ? Math.min(MAX_DAYS, Math.round(daysRaw)) : 30;
  const planIn =
    body.plan === "light" ||
    body.plan === "pro" ||
    body.plan === "vip" ||
    body.plan === "coupon"
      ? body.plan
      : null;

  const db = createServerSupabase();
  const now = new Date();
  const nowIso = now.toISOString();
  try {
    if (action === "revoke") {
      const { error } = await db
        .from("member_entitlements")
        .update({ status: "expired", updated_at: nowIso })
        .eq("user_id", userId)
        .abortSignal(AbortSignal.timeout(5_000));
      if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
      return json({ ok: true, dbReady: true, message: "이용권을 껐어요." });
    }

    // 기존 이용권 확인 → 연장/열기의 시작 시각 계산
    const { data: cur, error: curErr } = await db
      .from("member_entitlements")
      .select("plan, status, expires_at")
      .eq("user_id", userId)
      .abortSignal(AbortSignal.timeout(5_000))
      .maybeSingle();
    if (curErr) throw new Error(`${curErr.code ?? ""} ${curErr.message}`.trim());

    let base = now;
    if (action === "extend" && cur?.status === "active" && cur.expires_at) {
      const t = new Date(String(cur.expires_at)).getTime();
      if (Number.isFinite(t) && t > now.getTime()) base = new Date(t);
    }
    const expiresAt = new Date(base.getTime() + days * 86_400_000).toISOString();
    const plan = planIn ?? (cur?.plan as string | undefined) ?? "coupon";

    const { error } = await db
      .from("member_entitlements")
      .upsert(
        {
          user_id: userId,
          plan,
          status: "active",
          source: "manual",
          started_at: nowIso,
          expires_at: expiresAt,
          memo:
            action === "extend"
              ? `대표 연장 +${days}일`
              : `대표 수동 열기 ${days}일 (${planLabel(plan)})`,
          updated_at: nowIso,
        },
        { onConflict: "user_id" },
      )
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());

    // 추천인 코드로 가입해 대기 중이던 첫 AI +10회 보너스를 현재 기간에 붙입니다.
    if (plan === "coupon") {
      await attachPendingSignupBonus(userId, `trial:${nowIso}`);
    } else {
      const kst = new Date(now.getTime() + 9 * 3_600_000);
      await attachPendingSignupBonus(
        userId,
        `month:${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, "0")}`,
      );
    }

    return json({
      ok: true,
      dbReady: true,
      message:
        action === "extend"
          ? `만료일을 ${days}일 연장했어요.`
          : `${days}일 이용권을 열었어요.`,
      member: {
        id: userId,
        plan,
        planLabel: planLabel(plan),
        expiresAt,
        daysLeft: daysLeftUntil(expiresAt),
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (isMissingTable(msg.split(" ")[0])) {
      return json({
        ok: false,
        dbReady: false,
        message: "이용권 표가 아직 없어요. supabase/migrations/011_entitlements_coupons.sql 을 먼저 실행해 주세요.",
      });
    }
    console.log(`[admin/members] 처리 실패 reason="${msg}"`);
    return json({ ok: false, dbReady: true, message: "처리하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
  }
}
