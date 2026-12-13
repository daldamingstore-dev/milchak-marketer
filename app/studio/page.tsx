import StudioSection from "./StudioSection";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 콘텐츠 스튜디오: 이번 주 글감 3개 × 인스타·블로그·스레드 원고 + 1080×1080 브랜드 카드.
export default function StudioPage() {
  return (
    <div className="flex flex-col gap-6 pt-8 pb-16">
      <header>
        <h1 className="text-[26px] leading-snug font-bold">콘텐츠 스튜디오</h1>
        <p className="mt-1 text-[16px] text-ink/60">
          최근 진단으로 만든 이번 주 글감이에요. 채널을 골라 복사해서 바로
          올리세요.
        </p>
      </header>
      <StudioSection />
    </div>
  );
}
