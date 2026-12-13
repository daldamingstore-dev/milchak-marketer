import Coach from "./Coach";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 밀착 코치 챗봇: 내 가게 기록(지난 글·익명 사례) 안에서만 답합니다.
export default function ChatPage() {
  return (
    <>
      <section className="pt-8 pb-2">
        <h1 className="text-[26px] leading-snug font-bold">밀착 코치 챗봇</h1>
        <p className="mt-2 rounded-xl bg-point-soft px-4 py-3 text-[16px] leading-relaxed text-ink/80">
          이 챗봇은 내 가게 기록 안에서만 답합니다.
        </p>
      </section>
      <Coach />
    </>
  );
}
