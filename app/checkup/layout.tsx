// 로그인 확인이 끝날 때까지 화면을 막으므로 instant navigation 검사에서 뺍니다.
export const instant = false;

// /checkup 100점 정밀 진단은 로그인 없이도 열립니다.
// - 비회원: 이 기기(localStorage)에 기록을 저장하고, 익명 요약만 /api/checkup/guest 로 1회 전송합니다.
//   결과는 갈고리 ② 화면(점수·내 비즈니스 DNA·가장 아픈 약점 #1 공개 + 잠금)으로 보여 주고
//   '7일 무료 열고 다 보기 →' 버튼(쿠폰 자동 입력)과 쿠폰 번호 복사 박스로 체험·구독으로 이어집니다.
// - 로그인 회원: 기존처럼 /api/checkup 과 함께 저장·동기화합니다. 이용권이 없으면 같은 잠금 결과를,
//   활성 이용권(7일 체험·구독·대표)이면 전체 결과·처방·Before/After를 보여 줍니다.
export default function Layout({ children }: LayoutProps<"/checkup">) {
  return <>{children}</>;
}
