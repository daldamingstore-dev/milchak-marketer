// 브랜드 진단 점수 원형 게이지 (score / max)
export default function ScoreDonut({ score, max = 20 }: { score: number; max?: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const ratio = Math.max(0, Math.min(1, score / max));
  return (
    <div className="relative h-40 w-40 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="#e2e8f0" strokeWidth="12" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="#10b981"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${c * ratio} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[34px] leading-none font-bold">{score}</span>
        <span className="mt-1 text-[14px] text-ink/50">/ {max}점</span>
      </div>
    </div>
  );
}
