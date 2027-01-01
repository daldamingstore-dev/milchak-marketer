import PillTabs from "@/components/PillTabs";
import { CREATE_TABS } from "@/lib/navTabs";
import PhotoSection from "./PhotoSection";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 만들기 › 사진 1장 → 인스타·네이버 블로그(1,200자+)·플레이스 소식·당근 소식 + 카드뉴스 500종.
export default function PhotoPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 pt-6 pb-10">
      <header>
        <p className="text-[12px] font-bold text-mint-strong">만들기</p>
        <h1 className="mt-0.5 text-[24px] leading-snug font-extrabold tracking-tight">
          사진→6대 채널 원고·카드뉴스
        </h1>
        <p className="mt-1 text-[13.5px] text-ink/55">
          사진 1장(또는 한 줄 메모)으로 6대 채널(인스타·스레드·네이버 플레이스·네이버 블로그·당근·구글) 원고와
          릴스 촬영 큐시트 · 카드뉴스 7장 · 업종별 맞춤 디자인 3안을 한 번에 만듭니다.
        </p>
      </header>
      <PillTabs tabs={CREATE_TABS} ariaLabel="만들기 메뉴" />
      <PhotoSection />
    </div>
  );
}
