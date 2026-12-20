import "server-only";

// 토스페이먼츠 정기결제(빌링키) 연동 뼈대.
// 지금은 결제 신청 → /admin 1클릭 승인(수동)으로 이용권을 엽니다.
// 추후 TOSS_SECRET_KEY(시크릿 키)·TOSS_CLIENT_KEY(클라이언트 키)를 환경 변수에 넣고
// 아래 함수를 /api/payment/* 라우트에서 호출하면 정기결제로 바로 연결할 수 있습니다.
// 키 값은 절대 화면·로그에 남기지 않습니다.

const TOSS_API = "https://api.tosspayments.com/v1";

export interface TossPlanCode {
  plan: "light" | "pro" | "vip";
  /** 토스 대시보드에 등록한 상품(플랜) 코드 */
  planCode: string;
  amount: number;
  orderName: string;
}

export const TOSS_PLANS: Record<"light" | "pro" | "vip", TossPlanCode> = {
  light: {
    plan: "light",
    planCode: process.env.TOSS_PLAN_LIGHT_CODE || "MILCHAK_LIGHT_30D",
    amount: 29000,
    orderName: "밀착마케터 라이트 월 구독",
  },
  pro: {
    plan: "pro",
    planCode: process.env.TOSS_PLAN_PRO_CODE || "MILCHAK_PRO_30D",
    amount: 59000,
    orderName: "밀착마케터 프로 월 구독",
  },
  vip: {
    plan: "vip",
    planCode: process.env.TOSS_PLAN_VIP_CODE || "MILCHAK_VIP_30D",
    amount: 129000,
    orderName: "밀착마케터 VIP 올인원 월 구독",
  },
};

export function tossConfigured(): boolean {
  return !!(process.env.TOSS_SECRET_KEY?.trim() && process.env.TOSS_CLIENT_KEY?.trim());
}

function authHeader(): string {
  const secret = process.env.TOSS_SECRET_KEY?.trim() ?? "";
  return `Basic ${Buffer.from(`${secret}:`).toString("base64")}`;
}

/** 빌링 인증 URL 생성(카드 등록 화면으로 보낼 때) */
export function buildBillingAuthUrl(opts: {
  customerKey: string;
  successUrl: string;
  failUrl: string;
}): string {
  const clientKey = process.env.TOSS_CLIENT_KEY?.trim() ?? "";
  const q = new URLSearchParams({
    clientKey,
    responseType: "BILLING",
    successUrl: opts.successUrl,
    failUrl: opts.failUrl,
    customerKey: opts.customerKey,
  });
  return `https://api.tosspayments.com/v1/billing/authorizations/issue?${q.toString()}`;
}

/** 빌링키 발급(인증 성공 콜백에서 authKey 를 받아 호출) */
export async function issueBillingKey(authKey: string, customerKey: string) {
  if (!tossConfigured()) throw new Error("TOSS_NOT_CONFIGURED");
  const res = await fetch(`${TOSS_API}/billing/authorizations/issue`, {
    method: "POST",
    headers: { Authorization: authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify({ authKey, customerKey }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`TOSS_BILLING_${res.status}`);
  return (await res.json()) as { billingKey: string; customerKey: string };
}

/** 빌링키로 월 정기결제 승인 */
export async function chargeBillingKey(opts: {
  billingKey: string;
  customerKey: string;
  orderId: string;
  amount: number;
  orderName: string;
}) {
  if (!tossConfigured()) throw new Error("TOSS_NOT_CONFIGURED");
  const res = await fetch(`${TOSS_API}/billing/${encodeURIComponent(opts.billingKey)}`, {
    method: "POST",
    headers: { Authorization: authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify({
      customerKey: opts.customerKey,
      orderId: opts.orderId,
      amount: opts.amount,
      orderName: opts.orderName,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`TOSS_CHARGE_${res.status}`);
  return (await res.json()) as { paymentKey: string; status: string; totalAmount: number };
}
