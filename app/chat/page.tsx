import Coach from "./Coach";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 밀착코치: 내 가게 기록(지난 글·익명 사례·채널 처방) 안에서만 답합니다.
export default function ChatPage() {
  return (
    <>
      <section className="pt-6 pb-1">
        <p className="text-[12px] font-bold text-mint-strong">밀착코치</p>
        <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[24px] leading-snug font-extrabold tracking-tight">밀착코치</h1>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint-strong">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
            실시간 상담
          </span>
        </div>
        <p className="mt-1 text-[13px] text-ink/55">
          가게 상황에 맞춰 오늘 할 마케팅을 바로 물어보세요. 내 가게 기록과 진단 안에서만
          답합니다.
        </p>
      </section>
      <Coach />
    </>
  );
}
