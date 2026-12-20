import HomeView from "./HomeView";

// 로그인 확인·이용권 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 홈: 동그란 원형 고객 나침반 + 각도별 맞춤 처방 (stitch HomeCompass).
export default function HomePage() {
  return <HomeView />;
}
