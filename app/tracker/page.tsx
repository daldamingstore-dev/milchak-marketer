import TrackerSection from "./TrackerSection";
import PillTabs from "@/components/PillTabs";
import { RECORD_TABS } from "@/lib/navTabs";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 매일 성장 기록: 오늘 업로드 체크·조회수·문의 수 → 7일/30일 누적, Before vs After, 한 달 캘린더.
export default function TrackerPage() {
  return (
    <div className="flex flex-col gap-6 pt-8 pb-16">
      <header>
        <h1 className="text-[26px] leading-snug font-bold">매일 성장 기록</h1>
        <p className="mt-1 text-[16px] text-ink/60">
          하루 30초, 올린 채널과 숫자를 적거나 통계 캡처를 올려 주세요.
        </p>
      </header>
      <PillTabs tabs={RECORD_TABS} ariaLabel="기록 메뉴" />
      <TrackerSection />
    </div>
  );
}
