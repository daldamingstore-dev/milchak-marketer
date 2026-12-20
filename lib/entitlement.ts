import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import { getUserFromRequest } from "@/lib/supabase/auth";

// 이용권(유료 구독 · 30일 무료 쿠폰) 확인.
// - 대표 계정(ADMIN_EMAILS)은 항상 통과합니다.
// - 011_entitlements_coupons.sql 을 아직 실행하지 않았어도 크래시 없이 locked + dbReady:false 로 폴백합니다.
// - 화면 검사만 믿지 않도록 AI·원고·복사·코치 API 가 이 함수로 서버에서 다시 확인합니다.

export type PlanKey = "light" | "pro";

export const PLANS: Record<
  PlanKey,
  { key: PlanKey; label: string; price: number; priceLabel: string; desc: string; features: string[] }
> = {
  light: {
    key: "light",
    label: "라이트",
    price: 29000,
    priceLabel: "월 29,000원",
    desc: "처음 시작하는 사장님",
    features: [
      "100점 정밀 진단 · 원형 나침반 처방",
      "4대 채널 세팅 폼 (플레이스·당근·인스타·구글)",
      "카드뉴스 200종 템플릿 · PNG 저장",
      "하루 AI 호출 100회",
    ],
  },
  pro: {
    key: "pro",
    label: "프로",
    price: 59000,
    priceLabel: "월 59,000원",
    desc: "매주 꾸준히 발행하는 사장님",
    features: [
      "라이트의 모든 기능",
      "사진 1장 → 4채널 원고 (블로그 1,200자+)",
      "밀착코치 무제한 질문 · 주간 글감",
      "SEO · GEO · AEO 최적화 우선 적용",
    ],
  },
};

export const LOCK_MESSAGE =
  "30일 무료 쿠폰을 입력하거나 요금제를 시작하면 바로 사용할 수 있어요.";

export interface EntitlementInfo {
  status: "active" | "locked";
  plan: "coupon" | "light" | "pro" | "admin" | null;
  planLabel: string;
  expiresAt: string | null;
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
  if (plan === "admin") return "대표 계정 · 전체 열림";
  if (plan === "light") return "라이트 구독";
  if (plan === "pro") return "프로 구독";
  if (plan === "coupon") return "30일 무료 이용권";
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
      .select("plan, status, expires_at")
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
    const left = daysLeftUntil(expiresAt);
    if (expiresAt && (left === null || left <= 0)) return lockedInfo(true);
    const plan = (data.plan as EntitlementInfo["plan"]) ?? "coupon";
    return {
      status: "active",
      plan,
      planLabel: planLabel(plan),
      expiresAt,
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
  | { ok: true; userId: string; email: string | null; entitlement: EntitlementInfo }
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
  return { ok: true, userId: user.id, email, entitlement };
}

/** 쿠폰 사용 시 만료 시각: 정확히 days 일 뒤(한국 시간 기준). */
export function expiryFromDays(days: number, from = new Date()): string {
  return new Date(from.getTime() + days * 86_400_000).toISOString();
}

export function isMissingTable(code: string | undefined | null): boolean {
  return MISSING_TABLE.has(code ?? "");
}
