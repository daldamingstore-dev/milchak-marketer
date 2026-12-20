import PaywallGate from "@/components/PaywallGate";
import RequireAuth from "@/components/RequireAuth";

// 로그인 확인이 끝날 때까지 화면을 막으므로 instant navigation 검사에서 뺍니다.
export const instant = false;

// 로그인한 사람만 볼 수 있습니다. 가게 정보가 없으면 /interview 로 보냅니다.
export default function Layout({ children }: LayoutProps<"/history">) {
  return <RequireAuth needBrand>
      <PaywallGate title="채널 세팅·진단 기록은 이용권을 열면 볼 수 있어요" desc="7일 무료 체험 쿠폰을 입력하거나 요금제를 신청하면 내 사업 현황·실행 보드·발행 기록이 열려요.">
        {children}
      </PaywallGate>
    </RequireAuth>;
}
