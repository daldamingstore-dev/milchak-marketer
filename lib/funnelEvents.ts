// 밀착마케터 자체 전환 퍼널 이벤트 이름 (서버·화면 공용, 2027-01-01 P6)
// - 이 목록 밖의 이벤트는 POST /api/funnel 에서 거절됩니다.
// - 019_funnel_events.sql 의 event check 제약과 같은 6개입니다.

export const FUNNEL_EVENTS = [
  "visit",
  "checkup_start",
  "checkup_complete",
  "coupon_click",
  "signup_complete",
  "payment_request",
] as const;

export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];
