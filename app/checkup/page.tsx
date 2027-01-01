import PillTabs from "@/components/PillTabs";
import SiteFooter from "@/components/SiteFooter";
import { DIAGNOSE_TABS } from "@/lib/navTabs";
import CheckupSection from "./CheckupSection";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 진단 › 100점 정밀 진단: 유입(30) · 신뢰(40) · 전환(30) = 100점, 동그란 고객 나침반, Before/After 비교.
export default function CheckupPage() {
  return (
    <>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pt-6 pb-10">
      <header className="scroll-mt-20">
        <p className="text-[12px] font-bold text-mint-strong">진단</p>
        <h1 className="mt-0.5 text-[24px] leading-snug font-extrabold tracking-tight">
          100점 정밀 진단
        </h1>
        <p className="mt-1 text-[13.5px] text-ink/55">
          우리 가게 채널의 검색 유입과 전환 준비도를 점수로 확인하고, 동그란 고객
          나침반에서 1순위 주력 채널과 처방을 받으세요.
        </p>
      </header>
        <PillTabs tabs={DIAGNOSE_TABS} ariaLabel="진단 메뉴" />
        <CheckupSection />
      </div>
      <SiteFooter className="mt-4" />
    </>
  );
}
