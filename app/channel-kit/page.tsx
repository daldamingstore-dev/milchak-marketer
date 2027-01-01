import PillTabs from "@/components/PillTabs";
import { CREATE_TABS } from "@/lib/navTabs";
import ChannelKitSection from "./ChannelKitSection";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 만들기 › 6대 채널 최적화 세팅: 네이버 플레이스 · 네이버 블로그 · 당근 비즈프로필 · 인스타그램 · 스레드 · 구글 비즈니스 프로필 입력칸.
export default function ChannelKitPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pt-6 pb-10">
      <header>
        <p className="text-[12px] font-bold text-mint-strong">만들기</p>
        <h1 className="mt-0.5 text-[24px] leading-snug font-extrabold tracking-tight">
          6대 채널 최적화 세팅
        </h1>
        <p className="mt-1 text-[13.5px] text-ink/55">
          채널별 맞춤 세팅 문구를 복사해 실제 입력 칸에 바로 붙여넣으세요. 모든 문구에
          SEO · GEO · AEO 최적화가 반영됩니다.
        </p>
      </header>
      <PillTabs tabs={CREATE_TABS} ariaLabel="만들기 메뉴" />
      <ChannelKitSection />
    </div>
  );
}
