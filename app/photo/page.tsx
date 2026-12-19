import PhotoSection from "./PhotoSection";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 사진 1장 → 인스타·블로그(1,200자+)·플레이스 소식·당근 소식 + 카드 이미지 4장.
export default function PhotoPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pt-8 pb-16">
      <header>
        <p className="text-[13px] font-semibold text-mint-strong">
          🖼️ 사진 1장 → 4채널 원고 + 카드 이미지
        </p>
        <h1 className="mt-1 text-[26px] leading-snug font-bold">
          사진 1장으로 글도 카드 이미지도 한 번에
        </h1>
        <p className="mt-1 text-[16px] text-ink/60">
          매장·메뉴·제품 사진 1장(또는 한 줄 메모)만 올리면 인스타·블로그(1,200자+)·
          플레이스 소식·당근 소식 원고와 카드뉴스 4장 세트를 바로 만들어 드려요.
        </p>
      </header>
      <PhotoSection />
    </div>
  );
}
