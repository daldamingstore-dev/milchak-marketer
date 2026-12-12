import { RUBRIC_LABELS, RUBRIC_MAX, type Rubric } from "@/lib/diagnosis";

// 4대 루브릭 막대(각 5점). rubric 이 없으면 0/5 빈 막대.
export default function RubricBars({ rubric }: { rubric: Rubric | null }) {
  return (
    <ul className="flex flex-col gap-3">
      {RUBRIC_LABELS.map(({ key, label }) => {
        const v = rubric?.[key] ?? 0;
        return (
          <li key={key}>
            <div className="flex items-baseline justify-between text-[14px]">
              <span className="font-semibold text-ink/80">{label}</span>
              <span className="tabular-nums">
                <b className="text-[15px] text-ink">{v}</b>
                <span className="text-ink/45"> / {RUBRIC_MAX}점</span>
              </span>
            </div>
            <div
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-line"
              role="meter"
              aria-label={label}
              aria-valuemin={0}
              aria-valuemax={RUBRIC_MAX}
              aria-valuenow={v}
            >
              <div className="h-full rounded-full bg-mint" style={{ width: `${(v / RUBRIC_MAX) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
