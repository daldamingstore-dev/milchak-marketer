import Dashboard from "./Dashboard";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 내 사업 전체 현황: 인사말 · 성장 점수 · 최근 7일 기록 · 오늘의 실행 미션 · 비즈니스 모델 · 점수와 의견 · 최근 콘텐츠 (Dashboard 컴포넌트 안).
export default function HistoryPage() {
  return <Dashboard />;
}
