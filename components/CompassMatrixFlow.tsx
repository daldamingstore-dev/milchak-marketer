import { COMPASS_MATRIX_CONCEPT } from "@/lib/matrixPlan";

// 밀착 나침반 → 밀착 매트릭스 역할 정리 카드
// "나침반으로 방향을 잡고, 매트릭스로 매일 실행합니다" 흐름을 랜딩·진단 화면에 보여 줍니다.

export default function CompassMatrixFlow({
  className = "",
  tone = "light",
}: {
  className?: string;
  /** dark = 딥 플럼 히어로 위 / light = 웜 아이보리 본문 위 */
  tone?: "light" | "dark";
}) {
  const c = COMPASS_MATRIX_CONCEPT;
  const dark = tone === "dark";
  const cardBase = dark
    ? "rounded-2xl border border-white/12 bg-white/[0.05] p-4"
    : "rounded-2xl border border-line bg-white p-4 shadow-sm";
  return (
    <section
      aria-label="밀착 나침반과 밀착 매트릭스 역할"
      className={`${className}`}
    >
      <div className="grid items-stretch gap-2.5 sm:grid-cols-[1fr_auto_1fr] sm:gap-3">
        <article className={cardBase}>
          <p
            className={`text-[11.5px] font-bold tracking-[0.12em] ${
              dark ? "text-[#F5B6CA]" : "text-mint-strong"
            }`}
          >
            {c.compass.emoji} {c.compass.name} · {c.compass.range}
          </p>
          <h3
            className={`mt-1 text-[16.5px] leading-snug font-extrabold ${
              dark ? "text-white" : "text-ink"
            }`}
          >
            “지금 어느 방향으로 가야 하지?”
          </h3>
          <p
            className={`mt-1.5 text-[13px] leading-relaxed ${
              dark ? "text-white/70" : "text-ink/70"
            }`}
          >
            {c.compass.role}
          </p>
          <p
            className={`mt-2 text-[12px] leading-relaxed ${
              dark ? "text-white/45" : "text-ink/50"
            }`}
          >
            {c.compass.how}
          </p>
        </article>

        <div
          aria-hidden
          className={`flex items-center justify-center text-[22px] font-bold ${
            dark ? "text-[#E8B89A]" : "text-mint-strong"
          }`}
        >
          <span className="hidden sm:inline">→</span>
          <span className="sm:hidden">↓</span>
        </div>

        <article className={cardBase}>
          <p
            className={`text-[11.5px] font-bold tracking-[0.12em] ${
              dark ? "text-[#F5B6CA]" : "text-mint-strong"
            }`}
          >
            {c.matrix.emoji} {c.matrix.name} · {c.matrix.range}
          </p>
          <h3
            className={`mt-1 text-[16.5px] leading-snug font-extrabold ${
              dark ? "text-white" : "text-ink"
            }`}
          >
            “그래서 오늘 무엇을 채우지?”
          </h3>
          <p
            className={`mt-1.5 text-[13px] leading-relaxed ${
              dark ? "text-white/70" : "text-ink/70"
            }`}
          >
            {c.matrix.role}
          </p>
          <p
            className={`mt-2 text-[12px] leading-relaxed ${
              dark ? "text-white/45" : "text-ink/50"
            }`}
          >
            {c.matrix.how}
          </p>
        </article>
      </div>
      <p
        className={`mt-3 text-center text-[13.5px] font-bold ${
          dark ? "text-[#E8B89A]" : "text-mint-strong"
        }`}
      >
        🧭 {c.flow}
      </p>
    </section>
  );
}
