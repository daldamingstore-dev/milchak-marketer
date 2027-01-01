// 요금제·무료 체험 공통 숫자와 플랜 카드 (서버·브라우저 모두에서 읽는 순수 상수 모음).
// - 기본 무료 체험 기간은 7일 (대표가 /admin 에서 쿠폰별 7·14·30일 등으로 발급 가능)
// - AI 호출 한도(원가 방어): 체험 15회 · 라이트 월 100회 · 프로 월 300회 · VIP 월 600회 · 대표 무제한
// - 500종 카드뉴스 Canvas는 AI를 부르지 않으므로 유료·체험 활성 사용자 무제한
// - 3단계 요금제 (랜딩 요금제 · 페이월 모달 · /admin 승인 플랜 · 실제 화면 권한이 모두 이 파일 하나를 봅니다)
//   2027-01-01 확정 사다리(중복 없이 '윗칸 전체 +'만 쌓아 올림 · 실제 결제 금액은 정가 그대로):
//   · 라이트 (월 29,000원): 100점 진단 · 비즈니스 DNA & 밀착 나침반 · 주력 1채널 집중 · AI 월 100회 · 카드뉴스 500종 · 매장 1곳
//   · 프로 (월 59,000원 · 추천): 라이트 전체 + 100점 진단표 + 4주 실행 로드맵 PDF · 6대 채널(인스타·스레드·네이버 플레이스·네이버 블로그·당근·구글) 최적화
//     · 사진 1장 → 업종별 맞춤 디자인 3안 & 전 채널 · 캡처 수치 자동 피드백 · AI 월 300회 · 매장 2곳
//   · VIP 올인원 (월 129,000원): 프로 전체 + 박미희 대표 직접 1:1 서면 확답 · 카피 첨삭 · 5쪽 VIP 풀 컨설팅 보고서 PDF
//     · AI 월 600회 · 매장 최대 5곳 관리 (체리피킹 방지를 위해 '밀착 명함'은 별도 단품으로 분리)

export const TRIAL_DAYS = 7;
export const TRIAL_LABEL = "7일 무료 체험";
export const TRIAL_NOTE = "초대 쿠폰 보유자 한정 · 카드 등록·자동 결제 0원 · 7일 뒤 자동 잠금";
/** CTA·안내에 쓰는 무료 체험 이름 (아무나 풀리는 느낌이 아니라 초대 쿠폰 보유자·요금제 신청 시 시작) */
export const TRIAL_INVITE_LABEL = "초대 쿠폰으로 7일 무료 체험";

/** 무료 체험(coupon) 기간 전체 AI 호출 한도 */
export const AI_TRIAL_LIMIT = 15;

/** 유료 플랜의 매월(한국 시간 1일 기준) AI 호출 한도 */
export const AI_MONTHLY_LIMITS = {
  light: 100,
  pro: 300,
  vip: 600,
} as const;

/** 첫 화면 · 요금제 상단에 쓰는 가격 앵커 · 런칭 얼리버드 포지셔닝 문구 (2027-01-01 대표 확정) */
export const PRICE_ANCHOR = {
  cancel: "마케팅 대행 월 100만 원 · 1:1 컨설팅 수십만 원",
  headline: "커피 10잔 값(월 59,000원)으로",
  headlineStrong: "내 가게 전담 마케터 두기!",
  sub: "라이트 월 29,000원부터 · 사진 1장 → 업종별 맞춤 디자인 3안 · 6대 채널 · 캡처 수치 피드백",
  founding: "런칭 얼리버드 · 프로 이상 선착순 20명",
  foundingNote: "대표 1:1 서면 점검 + 『AI 비서 밀착과외』 핵심 요약 PDF",
} as const;

export type PlanKey = "light" | "pro" | "vip";
export type PaidPlanKey = PlanKey;
export type AnyPlanKey = PlanKey | "coupon" | "admin";

export interface PlanCard {
  key: PlanKey;
  label: string;
  /** 플랜 성격을 한눈에 보여 주는 짧은 배지 (예: 주력 채널 1곳 집중 최적화) */
  badge: string;
  /** 대표 추천 플랜 여부 */
  recommended: boolean;
  /** 월 요금 표기 */
  price: string;
  /** 월 요금(숫자) */
  priceNumber: number;
  /** 한 줄 안내 */
  desc: string;
  /** 바로 아래 요금제를 그대로 포함한다는 한 줄 ("라이트 전체 +" 등) */
  inherits?: string;
  /** 카드에 그대로 쓰는 기능 목록 (윗칸과 겹치는 항목은 inherits 한 줄로 대신) */
  items: string[];
}

export const PLAN_CARDS: Record<PlanKey, PlanCard> = {
  light: {
    key: "light",
    label: "라이트",
    badge: "주력 채널 1곳 집중 최적화",
    recommended: false,
    price: "월 29,000원",
    priceNumber: 29000,
    desc: "라이트 29,000원으로 먼저 가볍게 시작",
    items: [
      "100점 진단 · 비즈니스 DNA & 밀착 나침반",
      "주력 1채널 집중 (인스타·스레드·네이버 플레이스·네이버 블로그·당근·구글 중 1곳)",
      `AI 콘텐츠 월 ${AI_MONTHLY_LIMITS.light}회`,
      "카드뉴스 500종",
      "매장 1곳",
    ],
  },
  pro: {
    key: "pro",
    label: "프로",
    badge: "6대 채널 올 최적화",
    recommended: true,
    price: "월 59,000원",
    priceNumber: 59000,
    desc: "커피 10잔 값으로 내 가게 전담 마케터 두기",
    inherits: "라이트 전체 +",
    items: [
      "100점 진단표 + 4주 실행 로드맵 PDF",
      "6대 채널(인스타·스레드·네이버 플레이스·네이버 블로그·당근·구글) 최적화",
      "사진 1장 → 업종별 맞춤 디자인 3안 & 전 채널 원고",
      "캡처 1장 → 수치 자동 피드백",
      `AI 콘텐츠 월 ${AI_MONTHLY_LIMITS.pro}회`,
      "매장 2곳",
    ],
  },
  vip: {
    key: "vip",
    label: "VIP 올인원",
    badge: "프로 전체 + 1:1 서면 피드백",
    recommended: false,
    price: "월 129,000원",
    priceNumber: 129000,
    desc: "박미희 대표 직접 1:1 서면 확답 · 다점포 사장님",
    inherits: "프로 전체 +",
    items: [
      "박미희 대표 직접 1:1 서면 확답 · 카피 첨삭",
      "5쪽 VIP 풀 컨설팅 보고서 PDF",
      `AI 콘텐츠 월 ${AI_MONTHLY_LIMITS.vip}회`,
      "매장 최대 5곳",
    ],
  },
};

export const PLAN_ORDER: PlanKey[] = ["light", "pro", "vip"];

/** 플랜 카드에 그대로 쓰는 기능 문구 (기존 import 호환) */
export const PLAN_FEATURES = {
  light: PLAN_CARDS.light.items,
  pro: PLAN_CARDS.pro.items,
  vip: PLAN_CARDS.vip.items,
} as const;

/** 플랜별 실제 화면 권한 구분 */
export interface PlanCapability {
  /** "primary" = 1순위 주력 채널 1곳만 최적화 · "all" = 6대 채널 전체 */
  channels: "primary" | "all";
  /** 매월 AI 호출 한도 (null = 제한 없음) */
  monthlyAi: number | null;
  /** 나침반 재진단 횟수/월 (null = 무제한) */
  recheckPerMonth: number | null;
  /** 관리 가능한 매장 수 */
  maxStores: number;
  /** 사진 1장 → 6대 채널 원고·카드 동시 생성 */
  photoFourChannels: boolean;
  /** 주간 성과 피드백 AI 리포트 & 다음 주 자동 처방 */
  weeklyAiReport: boolean;
  /** 카드뉴스 범위 안내 */
  cardNewsLabel: string;
  /** VIP 전용: 매월 1회 대표 1:1 서면 채널 피드백 + 신규 시즌 팩 우선 제공 */
  vipConcierge: boolean;
}

const CAP_LIGHT: PlanCapability = {
  channels: "primary",
  monthlyAi: AI_MONTHLY_LIMITS.light,
  recheckPerMonth: 1,
  maxStores: 1,
  photoFourChannels: false,
  weeklyAiReport: false,
  cardNewsLabel: "카드뉴스 500종",
  vipConcierge: false,
};

const CAP_PRO: PlanCapability = {
  channels: "all",
  monthlyAi: AI_MONTHLY_LIMITS.pro,
  recheckPerMonth: null,
  maxStores: 2,
  photoFourChannels: true,
  weeklyAiReport: true,
  cardNewsLabel: "카드뉴스 500종 · SEO·GEO·AEO 우선 적용",
  vipConcierge: false,
};

const CAP_VIP: PlanCapability = {
  ...CAP_PRO,
  monthlyAi: AI_MONTHLY_LIMITS.vip,
  maxStores: 5,
  vipConcierge: true,
};

/** 플랜별 권한. 체험(coupon)은 7일 동안 6대 채널 올(ALL) 최적화를 그대로 체험합니다. 대표 계정은 무제한. */
export function planCapability(plan: string | null | undefined): PlanCapability {
  if (plan === "light") return CAP_LIGHT;
  if (plan === "pro") return CAP_PRO;
  if (plan === "vip") return CAP_VIP;
  if (plan === "admin") {
    return { ...CAP_VIP, monthlyAi: null, recheckPerMonth: null, maxStores: 5 };
  }
  if (plan === "coupon") return CAP_PRO;
  // 확인 전(null·미로그인 맛보기)에는 화면을 막지 않도록 올인원 기준을 씁니다(실제 차단은 API).
  return CAP_PRO;
}

/** 플랜 이름 + 배지: "라이트 · 주력 채널 1곳 집중 최적화" / "프로 · 6대 채널 올(ALL) 최적화" / "VIP 올인원 · ..." */
export function planTitle(plan: string | null | undefined): string {
  if (plan === "light") return `${PLAN_CARDS.light.label} · ${PLAN_CARDS.light.badge}`;
  if (plan === "pro") return `${PLAN_CARDS.pro.label} · ${PLAN_CARDS.pro.badge}`;
  if (plan === "vip") return `${PLAN_CARDS.vip.label} · ${PLAN_CARDS.vip.badge}`;
  if (plan === "coupon") return `${TRIAL_LABEL} · ${PLAN_CARDS.pro.badge}`;
  if (plan === "admin") return "대표 계정 · 전체 열림";
  return "이용권 없음";
}

/** 요금제 화면에 쓰는 세 플랜 카드 배열 (라이트 · 프로 · VIP) */
export const PLAN_CARD_LIST: PlanCard[] = PLAN_ORDER.map((k) => PLAN_CARDS[k]);

/** 결제 신청·승인에서 받는 유료 플랜인지 */
export function isPaidPlan(v: unknown): v is PlanKey {
  return v === "light" || v === "pro" || v === "vip";
}

/** 플랜별 관리 가능한 매장 수 (미구독·체험·라이트 1곳 · 프로 2곳 · VIP·대표 5곳) */
export function maxStoresForPlan(plan: string | null | undefined): number {
  if (plan === "vip" || plan === "admin") return 5;
  if (plan === "pro" || plan === "coupon") return 2;
  if (plan === "light") return 1;
  return 1;
}

/** 잠금 문구 */
export const TRIAL_LOCK_MESSAGE =
  "초대 쿠폰을 입력하거나 요금제를 신청하면 바로 사용할 수 있어요. 초대 쿠폰은 계정당 1회만 사용할 수 있어요.";
