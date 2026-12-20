import BoardSection from "./BoardSection";
import PillTabs from "@/components/PillTabs";
import { RECORD_TABS } from "@/lib/navTabs";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 실행 보드: 콘텐츠 발행 체크 · 주간 문의/매출 트래킹 · 고객 후기 모음/홍보문구 변환.
export default function BoardPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pt-8 pb-16">
      <header>
        <p className="text-[13px] font-semibold text-mint-strong">
          📋 실행 대시보드
        </p>
        <h1 className="mt-1 text-[26px] leading-snug font-bold">이번 주 실행 보드</h1>
        <p className="mt-1 text-[16px] text-ink/60">
          올린 콘텐츠 체크, 주간 문의·매출 숫자, 받은 고객 후기를 한곳에서
          기록하고 바로 홍보 문구로 바꿔 쓰세요.
        </p>
      </header>
      <PillTabs tabs={RECORD_TABS} ariaLabel="기록 메뉴" />
      <BoardSection />
    </div>
  );
}
