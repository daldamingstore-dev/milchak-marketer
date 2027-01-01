"use client";

import { LockPanel } from "@/components/Paywall";
import TrialExpiredCard from "@/components/TrialExpiredCard";
import { useEntitlement } from "@/lib/useEntitlement";

// 로그인한 화면 안쪽에 두는 이용권 잠금문.
// - 이용권이 열려 있으면 children
// - 7일 체험(유료 이용권)이 끝난 계정이면 요금제 안내 전용 카드(TrialExpiredCard)
// - 그 밖에 이용권이 없으면 잠금 안내 + 쿠폰 입력 버튼
// (화면 잠금은 편의용, 실제 차단은 AI·원고 API가 서버에서 다시 합니다.)

export default function PaywallGate({
  children,
  title,
  desc,
}: {
  children: React.ReactNode;
  title?: string;
  desc?: string;
}) {
  const ent = useEntitlement();

  if (ent.status === "loading" || ent.status === "anon") {
    return (
      <p className="pt-10 text-center text-[14px] text-ink/55" role="status">
        이용권 확인 중…
      </p>
    );
  }
  if (ent.status === "active") return <>{children}</>;
  if (ent.expired) return <TrialExpiredCard expiredPlan={ent.expiredPlan ?? null} />;
  return <LockPanel title={title} desc={desc} />;
}
