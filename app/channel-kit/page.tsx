import ChannelKitSection from "./ChannelKitSection";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 4대 채널 3초 최적화: 네이버 플레이스 · 당근 비즈프로필 · 구글 비즈니스 프로필 · 인스타그램.
export default function ChannelKitPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pt-8 pb-16">
      <header>
        <p className="text-[13px] font-semibold text-mint-strong">
          🎯 로컬·SNS 4대 채널 3초 최적화
        </p>
        <h1 className="mt-1 text-[26px] leading-snug font-bold">
          채널에 딱 맞는 3초 소개글 만들기
        </h1>
        <p className="mt-1 text-[16px] text-ink/60">
          채널을 고르고 재료 3칸(누구 · 불편 · 해결 숫자)만 넣으면 소개글·대표
          키워드·소식글·예약 안내 문구를 규격에 맞춰 바로 만들어 드려요.
        </p>
      </header>
      <ChannelKitSection />
    </div>
  );
}
