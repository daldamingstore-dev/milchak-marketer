// 요금제·무료 체험 공통 숫자 (서버·브라우저 모두에서 읽는 순수 상수 모음).
// - 기본 무료 체험 기간은 7일 (대표가 /admin 에서 쿠폰별 7·14·30일 등으로 발급 가능)
// - AI 호출 한도(원가 방어): 체험 15회 · 라이트 월 100회 · 프로 월 300회 · 대표 무제한
// - 200종 카드뉴스 Canvas는 AI를 부르지 않으므로 유료·체험 활성 사용자 무제한

export const TRIAL_DAYS = 7;
export const TRIAL_LABEL = "7일 무료 체험";
export const TRIAL_NOTE = "카드 등록·자동 결제 0원 · 7일 뒤 자동 잠금";

/** 무료 체험(coupon) 기간 전체 AI 호출 한도 */
export const AI_TRIAL_LIMIT = 15;

/** 유료 플랜의 매월(한국 시간 1일 기준) AI 호출 한도 */
export const AI_MONTHLY_LIMITS = {
  light: 100,
  pro: 300,
} as const;

/** 플랜 카드에 그대로 쓰는 기능 문구 */
export const PLAN_FEATURES = {
  light: [
    "100점 정밀 진단 · 원형 나침반 처방",
    "4대 채널 세팅 폼 (플레이스·당근·인스타·구글)",
    `AI 글·진단 월 ${AI_MONTHLY_LIMITS.light}회`,
    "카드뉴스 200종 무제한 · PNG 저장",
  ],
  pro: [
    "라이트의 모든 기능",
    "사진 1장 → 4채널 원고 (블로그 1,200자+)",
    `AI 글·진단 월 ${AI_MONTHLY_LIMITS.pro}회`,
    "카드뉴스 200종 무제한 · SEO·GEO·AEO 우선 적용",
  ],
} as const;

/** 잠금 문구 */
export const TRIAL_LOCK_MESSAGE =
  "7일 무료 체험 쿠폰을 입력하거나 요금제를 신청하면 바로 사용할 수 있어요.";
