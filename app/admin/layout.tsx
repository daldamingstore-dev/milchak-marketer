import RequireAuth from "@/components/RequireAuth";

// 로그인 확인이 끝날 때까지 화면을 막으므로 instant navigation 검사에서 뺍니다.
export const instant = false;

// /admin, /admin/feedback: 로그인한 사람만 열 수 있고, 운영자인지는 서버 API가 다시 확인합니다.
export default function Layout({ children }: LayoutProps<"/admin">) {
  return <RequireAuth>{children}</RequireAuth>;
}
