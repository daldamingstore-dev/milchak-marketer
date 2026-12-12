// 서비스 이름·슬로건·가격은 이 파일에서만 바꿉니다.
export const BRAND = {
  name: "밀착마케터",
  slogan: "혼자 홍보가 막막한 사장님 대신 5분 처방",
  description:
    "6가지 질문에 답하면 브랜드 한 문장 3안, 프로필, 이번 주 글감, AEO 점검표를 정리해 드립니다.",
  price: {
    // 단위: 원. 유료 요금은 아직 정하지 않았습니다(null).
    diagnosis: 0,
    monthly: null as number | null,
    currency: "KRW",
  },
} as const;

export function formatPrice(won: number | null): string {
  if (won === null) return "준비 중";
  if (won === 0) return "무료";
  return `${won.toLocaleString("ko-KR")}원`;
}

// localStorage 키
export const STORAGE_KEYS = {
  interviewDraft: "milchak:interview-draft",
  interviewStep: "milchak:interview-step",
} as const;
