import Coach from "./Coach";

// 브랜드 코치: 내 가게 기록(지난 글·익명 사례) 안에서만 답합니다.
export default function ChatPage() {
  return (
    <>
      <section className="pt-8 pb-2">
        <h1 className="text-[26px] leading-snug font-bold">브랜드 코치</h1>
        <p className="mt-2 rounded-xl bg-point-soft px-4 py-3 text-[16px] leading-relaxed text-ink/80">
          이 챗봇은 내 가게 기록 안에서만 답합니다.
        </p>
      </section>
      <Coach />
    </>
  );
}
