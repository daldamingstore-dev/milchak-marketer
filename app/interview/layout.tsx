import RequireAuth from "@/components/RequireAuth";

// 로그인한 사람만 볼 수 있습니다.
export default function Layout({ children }: LayoutProps<"/interview">) {
  return <RequireAuth>{children}</RequireAuth>;
}
