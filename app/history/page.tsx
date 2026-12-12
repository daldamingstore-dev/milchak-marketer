import Dashboard from "./Dashboard";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 인사말 · 오늘의 핵심 처방 3가지 · 점수와 의견 · 최근 콘텐츠 (Dashboard 컴포넌트 안).
export default function HistoryPage() {
  return <Dashboard />;
}
