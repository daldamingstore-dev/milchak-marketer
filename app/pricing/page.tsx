import { Suspense } from "react";
import PricingView from "./PricingView";

// /pricing — 요금제 선택·구독 신청 화면 (비로그인도 볼 수 있고, 구독하기 → 로그인/가입으로 이어짐)
export const metadata = {
  title: "요금제 · 구독하기 | 밀착마케터",
  description:
    "밀착마케터 요금제 — 라이트 월 29,000원 · 프로 월 59,000원(추천) · VIP 올인원 월 129,000원. 나침반으로 방향을 잡고, 매트릭스로 매일 실행합니다.",
};

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <p className="py-10 text-center text-[14px] text-ink/55">요금제를 불러오는 중…</p>
      }
    >
      <PricingView />
    </Suspense>
  );
}
