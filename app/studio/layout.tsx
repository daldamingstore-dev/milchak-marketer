import PaywallGate from "@/components/PaywallGate";
import RequireAuth from "@/components/RequireAuth";

// 로그인 확인이 끝날 때까지 화면을 막으므로 instant navigation 검사에서 뺍니다.
export const instant = false;

// 로그인한 사람만 볼 수 있습니다.
export default function Layout({ children }: LayoutProps<"/studio">) {
  return <RequireAuth>
      <PaywallGate title="주간 글감·콘텐츠 스튜디오는 이용권을 열면 볼 수 있어요">
        {children}
      </PaywallGate>
    </RequireAuth>;
}
