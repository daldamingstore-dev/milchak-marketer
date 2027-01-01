// 로그인 확인이 끝날 때까지 화면을 막으므로 instant navigation 검사에서 뺍니다.
export const instant = false;

// /checkup 100점 정밀 진단은 로그인 없이도 열립니다.
// - 비회원: 이 기기(localStorage)에 기록을 저장하고, 점수·나침반·처방을 바로 보여 줍니다.
//   (결과 아래 '결과 저장하고 7일 먼저 써 보기 →' 로 로그인·초대 쿠폰 체험으로 이어집니다.)
// - 로그인 회원: 기존처럼 /api/checkup 과 함께 저장·동기화합니다(이용권이 없으면 맛보기 화면).
export default function Layout({ children }: LayoutProps<"/checkup">) {
  return <>{children}</>;
}
