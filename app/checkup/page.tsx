import CheckupSection from "./CheckupSection";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 100점 정밀 진단: 유입(30) · 신뢰(40) · 전환(30) = 100점, 4대 병목 유형 판독, Before/After 비교.
export default function CheckupPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 pt-8 pb-16">
      <header>
        <p className="text-[13px] font-semibold text-mint-strong">
          📊 100점 정밀 진단 키트
        </p>
        <h1 className="mt-1 text-[26px] leading-snug font-bold">
          내 가게 홍보·매출 정밀 진단
        </h1>
        <p className="mt-1 text-[16px] text-ink/60">
          유입 30점 · 신뢰 40점 · 전환 30점 = 100점. 1주차(Before)와 4주차(After)를
          같은 기준으로 재어 점수와 주간 문의 변화를 눈으로 확인하세요.
        </p>
      </header>
      <CheckupSection />
    </div>
  );
}
