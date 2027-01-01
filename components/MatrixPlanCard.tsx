import {
  MATRIX_GRID,
  MATRIX_QUADRANTS,
  matrixPlanForAngle,
} from "@/lib/matrixPlan";
import type { CompassSectorKey } from "@/lib/compass";

// 밀착 매트릭스 · 5대 채널 실행표 카드
// 나침반 각도로 4분면(동네 상권형 ↔ 온라인 확장형 × 실력·검증형 ↔ 분위기·감성형)을 고르고,
// 5대 채널(인스타그램·스레드·네이버 플레이스·당근 비즈프로필·구글 비즈니스 프로필)에 무엇을 채울지 보여 줍니다.

const Q_COLORS: Record<
  CompassSectorKey,
  { dot: string; soft: string; stroke: string }
> = {
  "local-proof": { dot: "#DD6F97", soft: "rgba(229,128,165,0.14)", stroke: "#B84572" },
  "national-proof": { dot: "#9A6FC4", soft: "rgba(154,111,196,0.12)", stroke: "#6E3F90" },
  "local-mood": { dot: "#8E4A6F", soft: "rgba(142,74,111,0.12)", stroke: "#7A3459" },
  "national-mood": { dot: "#D8A178", soft: "rgba(232,184,154,0.18)", stroke: "#9C6A43" },
};

export default function MatrixPlanCard({
  angle,
  className = "",
  showGrid = true,
}: {
  angle: number;
  className?: string;
  showGrid?: boolean;
}) {
  const plan = matrixPlanForAngle(angle);
  return (
    <section
      aria-label="밀착 매트릭스 · 5대 채널 실행표"
      className={`rounded-2xl border border-line bg-white p-4 shadow-sm ${className}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] font-bold text-mint-strong">
            🗺️ 밀착 매트릭스 · 5대 채널 실행표
          </p>
          <h3 className="mt-0.5 text-[17px] leading-snug font-extrabold text-ink">
            {plan.quadrantName}
          </h3>
        </div>
        <span className="shrink-0 rounded-full bg-navy px-3 py-1 text-[12px] font-bold text-white tabular-nums">
          나침반 {plan.angle}° → {plan.shortLabel}
        </span>
      </header>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink/65">
        밀착 나침반으로 방향을 잡았어요. 이제 이 방향에 맞춰 5대 채널에 무엇을 채울지
        정리했어요. {plan.vibe}
      </p>

      {showGrid && (
        <div
          className="mt-3 grid grid-cols-2 gap-1.5"
          aria-label="밀착 매트릭스 4분면"
        >
          {MATRIX_GRID.map((g) => {
            const q = MATRIX_QUADRANTS[g.key];
            const mine = g.key === plan.quadrant;
            const col = Q_COLORS[g.key];
            return (
              <div
                key={g.key}
                aria-current={mine ? "true" : undefined}
                className={`rounded-xl border px-2.5 py-2 ${
                  mine ? "text-ink" : "border-line bg-white text-ink/55"
                }`}
                style={
                  mine
                    ? {
                        borderColor: col.stroke,
                        background: `linear-gradient(135deg, ${col.soft}, rgba(255,255,255,0.94))`,
                      }
                    : undefined
                }
              >
                <p className="flex items-center gap-1.5 text-[12px] leading-tight font-bold">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: col.dot }}
                    aria-hidden
                  />
                  <span className="min-w-0 truncate">{q.shortLabel}</span>
                  {mine && (
                    <span className="ml-auto shrink-0 rounded-full bg-navy px-1.5 py-0.5 text-[9.5px] font-bold whitespace-nowrap text-white">
                      우리 칸
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-ink/50">
                  {g.scopeEmoji} {g.key.startsWith("local") ? "동네 상권" : "온라인 확장"} ·{" "}
                  {g.key.endsWith("proof") ? "실력·검증" : "분위기·감성"}
                </p>
              </div>
            );
          })}
        </div>
      )}

      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {plan.channels.map((ch) => (
          <li
            key={ch.key}
            className="rounded-xl border border-line bg-bg/50 px-3.5 py-3"
          >
            <p className="text-[13.5px] font-bold text-ink">
              <span aria-hidden>{ch.emoji}</span> {ch.label}
            </p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {ch.fills.map((f) => (
                <li
                  key={f}
                  className="flex gap-1.5 text-[12.5px] leading-snug text-ink/75"
                >
                  <span className="font-bold text-mint-strong" aria-hidden>
                    ✓
                  </span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
