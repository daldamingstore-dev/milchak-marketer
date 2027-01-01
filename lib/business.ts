// 사업자 정보와 약관 시행일 (2027-01-01 확정값).
// 푸터(SiteFooter)와 법적 고지 3종(/terms · /privacy · /refund)이 모두 이 한 곳을 봅니다.
// 전화번호는 유선·070 개통 전까지 표시하지 않으며, Vercel 환경변수 NEXT_PUBLIC_BUSINESS_PHONE 이 있을 때만 푸터에 나타납니다.

export const BUSINESS = {
  serviceName: "밀착마케터",
  companyName: "드리밍모먼트",
  representative: "박미희",
  businessNumber: "260-01-01914",
  mailOrderNumber: "2020-경북구미-0614",
  address: "경북 구미시 산동읍 신당1로1길 17-14, 1동 301-1호",
  email: "daldamingstore@gmail.com",
  effectiveDate: "2027년 1월 1일",
} as const;

export const LEGAL_LINKS = [
  { href: "/terms", label: "이용약관" },
  { href: "/privacy", label: "개인정보처리방침" },
  { href: "/refund", label: "환불 규정" },
] as const;
