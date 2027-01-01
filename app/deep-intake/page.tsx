import DeepIntakeView from "./DeepIntakeView";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 심층 질문지 PART 1~4 · 01~22 (한 페이지 스크롤 · 제출하면 내 가게 기억 카드 자동 완성).
export default function DeepIntakePage() {
  return <DeepIntakeView />;
}
