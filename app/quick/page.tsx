import QuickSection from "./QuickSection";
import PillTabs from "@/components/PillTabs";
import { DIAGNOSE_TABS } from "@/lib/navTabs";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 가게 링크 30초 진단: 네이버 플레이스·인스타그램 주소(또는 붙여넣은 글)로 유입·신뢰·전환 보완점 점검.
export default function QuickPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 pt-8 pb-16">
      <header>
        <p className="text-[13px] font-semibold text-mint-strong">
          ⚡ 가게 링크 30초 진단
        </p>
        <h1 className="mt-1 text-[26px] leading-snug font-bold">
          링크 하나로 30초 만에 보완점 짚기
        </h1>
        <p className="mt-1 text-[16px] text-ink/60">
          네이버 플레이스·인스타그램 주소나 프로필 글을 넣으면, 지금 프로필의
          유입·신뢰·전환 보완점을 바로 짚어 드려요.
        </p>
      </header>
      <PillTabs tabs={DIAGNOSE_TABS} ariaLabel="진단 메뉴" />
      <QuickSection />
    </div>
  );
}
