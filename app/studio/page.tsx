import StudioSection from "./StudioSection";
import PillTabs from "@/components/PillTabs";
import { CREATE_TABS } from "@/lib/navTabs";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 콘텐츠 스튜디오: 이번 주 글감 3개 × 5대 채널 원고 + 1~5장 카드뉴스.
export default function StudioPage() {
  return (
    <div className="flex flex-col gap-6 pt-8 pb-16">
      <header>
        <h1 className="text-[26px] leading-snug font-bold">콘텐츠 스튜디오</h1>
        <p className="mt-1 text-[16px] text-ink/60">
          사진을 올리면 사진까지 읽어 원고를 써요. 채널을 골라 복사해서 바로
          올리세요.
        </p>
      </header>
      <PillTabs tabs={CREATE_TABS} ariaLabel="만들기 메뉴" />
      <p className="text-[12px] font-semibold text-mint-strong">
        <span className="inline-flex items-center gap-1 rounded-full bg-mint-soft px-2.5 py-0.5">✓ SEO · GEO · AEO 최적화 반영</span>
        <span className="ml-2 font-normal text-ink/50">네이버 검색 + AI 검색 추천에 맞춘 원고를 만듭니다</span>
      </p>
      <StudioSection />
    </div>
  );
}
