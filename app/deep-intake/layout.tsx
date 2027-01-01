import RequireAuth from "@/components/RequireAuth";

// 로그인 확인이 끝날 때까지 화면을 막으므로 instant navigation 검사에서 뺍니다.
export const instant = false;

// 7일 체험 · 신규 로그인 뒤에 여는 심층 질문지(23문항)라 로그인한 사람만 봅니다.
export default function Layout({ children }: LayoutProps<"/deep-intake">) {
  return <RequireAuth>{children}</RequireAuth>;
}
