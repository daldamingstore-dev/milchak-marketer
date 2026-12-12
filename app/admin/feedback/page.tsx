import FeedbackAdmin from "./FeedbackAdmin";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 운영자용 고객 의견 목록: 최신순, 출처·상태 필터, CSV 내려받기.
export default function AdminFeedbackPage() {
  return (
    <>
      <section className="pt-8 pb-2">
        <a href="/admin" className="text-[14px] font-semibold text-ink/55 hover:text-ink">← 운영자 보드</a>
        <h1 className="mt-1 text-[26px] leading-snug font-bold">고객 의견</h1>
        <p className="mt-2 text-[15px] text-ink/60">운영자만 볼 수 있어요. 최신순으로 보여 드려요.</p>
      </section>
      <FeedbackAdmin />
    </>
  );
}
