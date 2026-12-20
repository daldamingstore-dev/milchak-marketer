import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import { getUserFromRequest } from "@/lib/supabase/auth";
import {
  PLAN_CARDS,
  TRIAL_LOCK_MESSAGE,
  planTitle,
  type PlanKey,
} from "@/lib/plans";

// 이용권(유료 구독 · 7일 무료 체험) 확인.
// - 대표 계정(ADMIN_EMAILS)은 항상 통과합니다.
// - 011_entitlements_coupons.sql 을 아직 실행하지 않았어도 크래시 없이 locked + dbReady:false 로 폴백합니다.
// - 화면 검사만 믿지 않도록 AI·원고·복사·코치 API 가 이 함수로 서버에서 다시 확인합니다.

export type { PlanKey };

export const PLANS: Record<
  PlanKey,
  {
    key: PlanKey;
    label: string;
    badge: string;
    recommended: boolean;
    price: number;
    priceLabel: string;
    desc: string;
    features: string[];
  }
> = {
  light: {
    key: "light",
    label: PLAN_CARDS.light.label,
    badge: PLAN_CARDS.light.badge,
    recommended: PLAN_CARDS.light.recommended,
    price: PLAN_CARDS.light.priceNumber,
    priceLabel: PLAN_CARDS.light.price,
    desc: PLAN_CARDS.light.desc,
    features: [...PLAN_CARDS.light.items],
  },
  pro: {
    key: "pro",
    label: PLAN_CARDS.pro.label,
    badge: PLAN_CARDS.pro.badge,
    recommended: PLAN_CARDS.pro.recommended,
    price: PLAN_CARDS.pro.priceNumber,
    priceLabel: PLAN_CARDS.pro.price,
    desc: PLAN_CARDS.pro.desc,
    features: [...PLAN_CARDS.pro.items],
  },
  vip: {
    key: "vip",
    label: PLAN_CARDS.vip.label,
    badge: PLAN_CARDS.vip.badge,
    recommended: PLAN_CARDS.vip.recommended,
    price: PLAN_CARDS.vip.priceNumber,
    priceLabel: PLAN_CARDS.vip.price,
    desc: PLAN_CARDS.vip.desc,
    features: [...PLAN_CARDS.vip.items],
  },
};

export const LOCK_MESSAGE = TRIAL_LOCK_MESSAGE;

export interface EntitlementInfo {
  status: "active" | "locked";
  plan: "coupon" | "light" | "pro" | "vip" | "admin" | null;
  planLabel: string;
  expiresAt: string | null;
  /** 이용권이 시작된 시각(무료 체험 AI 15회를 세는 기준). 대표·잠김은 null */
  startedAt: string | null;
  /** 남은 일수(올림). 무기한·대표는 null */
  daysLeft: number | null;
  isAdmin: boolean;
  /** false = 마이그레이션(011) 전이라 쿠폰·구독 표를 아직 못 씀 */
  dbReady: boolean;
}

const MISSING_TABLE = new Set(["PGRST205", "42P01", "PGRST204", "42703"]);

export function adminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function planLabel(plan: string | null): string {
  if (plan === "admin") return planTitle("admin");
  if (plan === "light") return `라이트 구독 · ${PLAN_CARDS.light.badge}`;
  if (plan === "pro") return `프로 구독 · ${PLAN_CARDS.pro.badge}`;
  if (plan === "vip") return `VIP 올인원 구독 · ${PLAN_CARDS.vip.badge}`;
  if (plan === "coupon") return `무료 체험 이용권 · ${PLAN_CARDS.pro.badge}`;
  return "이용권 없음";
}

export function daysLeftUntil(iso: string | null): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.ceil((t - Date.now()) / 86_400_000));
}

function adminInfo(): EntitlementInfo {
  return {
    status: "active",
    plan: "admin",
    planLabel: planLabel("admin"),
    expiresAt: null,
    startedAt: null,
    daysLeft: null,
    isAdmin: true,
    dbReady: true,
  };
}

function lockedInfo(dbReady = true): EntitlementInfo {
  return {
    status: "locked",
    plan: null,
    planLabel: planLabel(null),
    expiresAt: null,
    startedAt: null,
    daysLeft: null,
    isAdmin: false,
    dbReady,
  };
}

/** 로그인한 회원의 이용권 상태. DB 오류·마이그레이션 전이면 locked 로 안전하게 폴백. */
export async function getEntitlementForUser(
  userId: string,
  email: string | null | undefined,
): Promise<EntitlementInfo> {
  const mail = (email ?? "").toLowerCase();
  if (mail && adminEmails().has(mail)) return adminInfo();

  try {
    const { data, error } = await createServerSupabase()
      .from("member_entitlements")
      .select("plan, status, expires_at, started_at")
      .eq("user_id", userId)
      .abortSignal(AbortSignal.timeout(5_000))
      .maybeSingle();

    if (error) {
      if (MISSING_TABLE.has(error.code ?? "")) {
        console.log("[entitlement] member_entitlements 표 없음 → 마이그레이션 전 폴백");
        return lockedInfo(false);
      }
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    if (!data || data.status !== "active") return lockedInfo(true);
    const expiresAt = typeof data.expires_at === "string" ? data.expires_at : null;
    const startedAt = typeof data.started_at === "string" ? data.started_at : null;
    const left = daysLeftUntil(expiresAt);
    if (expiresAt && (left === null || left <= 0)) return lockedInfo(true);
    const plan = (data.plan as EntitlementInfo["plan"]) ?? "coupon";
    return {
      status: "active",
      plan,
      planLabel: planLabel(plan),
      expiresAt,
      startedAt,
      daysLeft: left,
      isAdmin: false,
      dbReady: true,
    };
  } catch (e) {
    console.log(
      `[entitlement] 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return lockedInfo(true);
  }
}

export type GateResult =
  | {
      ok: true;
      userId: string;
      email: string | null;
      /** 요청에 담긴 로그인 토큰 (사용자 본인 권한으로 checkups 등 읽을 때) */
      token: string;
      entitlement: EntitlementInfo;
    }
  | { ok: false; response: Response };

/** AI·원고·코치 API 앞에 세우는 서버 잠금문. 통과하면 이용권을 함께 돌려줍니다. */
export async function gateActiveUser(request: Request): Promise<GateResult> {
  const user = await getUserFromRequest(request);
  if (!user) {
    return {
      ok: false,
      response: Response.json(
        { ok: false, locked: true, message: "로그인이 필요해요." },
        { status: 401, headers: { "cache-control": "no-store" } },
      ),
    };
  }
  const email = user.email;
  const entitlement = await getEntitlementForUser(user.id, email);
  if (entitlement.status !== "active") {
    return {
      ok: false,
      response: Response.json(
        {
          ok: false,
          locked: true,
          message: LOCK_MESSAGE,
          dbReady: entitlement.dbReady,
        },
        { status: 403, headers: { "cache-control": "no-store" } },
      ),
    };
  }
  return { ok: true, userId: user.id, email, token: user.token, entitlement };
}

/** 쿠폰 사용 시 만료 시각: 정확히 days 일 뒤(한국 시간 기준). */
export function expiryFromDays(days: number, from = new Date()): string {
  return new Date(from.getTime() + days * 86_400_000).toISOString();
}

export function isMissingTable(code: string | undefined | null): boolean {
  return MISSING_TABLE.has(code ?? "");
}
