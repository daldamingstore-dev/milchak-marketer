import AdminBoard from "./AdminBoard";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 운영자 보드: 숫자 4칸 + 가입 브랜드 목록(가림 처리) + 의견함.
export default function AdminPage() {
  return <AdminBoard />;
}
