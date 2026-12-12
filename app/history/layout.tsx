import RequireAuth from "@/components/RequireAuth";

// 로그인한 사람만 볼 수 있습니다. 가게 정보가 없으면 /interview 로 보냅니다.
export default function Layout({ children }: LayoutProps<"/history">) {
  return <RequireAuth needBrand>{children}</RequireAuth>;
}
