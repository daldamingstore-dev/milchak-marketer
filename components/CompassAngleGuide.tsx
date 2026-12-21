"use client";

import { useId, useState } from "react";
import {
  COMPASS_AXES,
  COMPASS_BANDS,
  compassBandForAngle,
  explainCompassAngle,
} from "@/lib/compassGuide";
import type { CompassPoint } from "@/types";

// 밀착 나침반 각도(0°~359°) 해석 안내 블록
// - 왜 이 각도가 나왔는지 / 지금 내 가게의 현재 위치 / 다음 방향을 쉬운 말로 풀어 줍니다.
// - 0°~359° 각도 읽는 법(4방위 축 + 8방위 구간)을 접었다 펼 수 있습니다.
// - defaultCollapsed=true(랜딩 쇼룸)면 제목·한 줄 요약·축 비중 바만 보이는 아카이브 카드로 접혀
//   시작하고, [자세한 각도 해석·다음 방향 보기 ▾]를 누르면 3개 블록이 펼쳐집니다.

export default function CompassAngleGuide({
  point,
  compact = false,
  defaultCollapsed = false,
  className = "",
}: {
  point: CompassPoint;
  /** true면 8방위 구간 안내를 생략한 짧은 카드 */
  compact?: boolean;
  /** true면 상세 해석 3블록을 접은 아카이브 카드로 시작(랜딩 쇼룸용) */
  defaultCollapsed?: boolean;
  className?: string;
}) {
  const ex = explainCompassAngle(point);
  const nextBand = compassBandForAngle(ex.nextAngle);
  const currentBand = COMPASS_BANDS.find((b) => b.key === ex.band.key);
  const [open, setOpen] = useState(!defaultCollapsed);
  const panelId = useId();
  const collapsible = defaultCollapsed;
  const blocksOpen = !collapsible || open;

  return (
    <section
      aria-label={`밀착 나침반 ${ex.angle}° 각도 해석`}
      className={`rounded-2xl border border-line bg-white p-4 shadow-sm ${className}`}
    >
      <header>
        <p className="text-[12px] font-bold text-mint-strong">
          🧭 밀착 나침반 {ex.angle}° 각도 해석
        </p>
        <h3 className="mt-1 text-[17px] leading-snug font-extrabold text-ink">
          {ex.band.emoji} {ex.band.name}{" "}
          <span className="text-[12px] font-semibold text-ink/45 tabular-nums">
            {ex.band.rangeLabel}
          </span>
        </h3>
        <p className="mt-0.5 text-[13px] leading-relaxed text-ink/60">{ex.band.short}</p>
      </header>

      {collapsible ? (
        <>
          {/* 접힌 아카이브 상태에서도 보이는 축 비중 바 */}
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#faf4f7] px-3 py-2">
              <p className="flex items-baseline justify-between gap-1 text-[12px] font-bold text-ink">
                <span>{ex.scopeWord}</span>
                <span className="text-mint-strong tabular-nums">{ex.scopeShare}%</span>
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
                <div
                  className="h-full rounded-full bg-mint"
                  style={{ width: `${Math.max(4, ex.scopeShare)}%` }}
                />
              </div>
            </div>
            <div className="rounded-xl bg-[#faf4f7] px-3 py-2">
              <p className="flex items-baseline justify-between gap-1 text-[12px] font-bold text-ink">
                <span>{ex.styleWord}</span>
                <span className="text-mint-strong tabular-nums">{ex.styleShare}%</span>
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
                <div
                  className="h-full rounded-full bg-[#9a6fc4]"
                  style={{ width: `${Math.max(4, ex.styleShare)}%` }}
                />
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={panelId}
            className="mt-2.5 flex h-10 w-full items-center justify-center gap-1 rounded-xl border border-line bg-white text-[12.5px] font-bold text-mint-strong transition hover:bg-[#fbf4f7] active:scale-[0.99]"
          >
            {open ? "각도 해석·다음 방향 접기" : "자세한 각도 해석·다음 방향 보기"}
            <span
              aria-hidden
              className={`inline-block text-[11px] transition-transform duration-200 ${
                open ? "rotate-180" : ""
              }`}
            >
              ▾
            </span>
          </button>
        </>
      ) : (
        /* 두 축 비중 */
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#faf4f7] px-3 py-2.5">
            <p className="text-[11px] font-bold text-mint-strong">
              가로축 · 동네 ↔ 온라인
            </p>
            <p className="mt-0.5 text-[14.5px] leading-tight font-extrabold text-ink tabular-nums">
              {ex.scopeWord} <span className="text-mint-strong">{ex.scopeShare}%</span>
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-mint"
                style={{ width: `${Math.max(4, ex.scopeShare)}%` }}
              />
            </div>
          </div>
          <div className="rounded-xl bg-[#faf4f7] px-3 py-2.5">
            <p className="text-[11px] font-bold text-mint-strong">
              세로축 · 실력 ↔ 감성
            </p>
            <p className="mt-0.5 text-[14.5px] leading-tight font-extrabold text-ink tabular-nums">
              {ex.styleWord} <span className="text-mint-strong">{ex.styleShare}%</span>
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-[#9a6fc4]"
                style={{ width: `${Math.max(4, ex.styleShare)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {blocksOpen && (
        <div id={panelId}>
          <dl className="mt-3 flex flex-col gap-2">
            <div className="rounded-xl border border-line bg-bg px-3.5 py-3">
              <dt className="text-[12.5px] font-bold text-mint-strong">
                왜 이 각도가 나왔나요?
              </dt>
              <dd className="mt-1 text-[13.5px] leading-relaxed text-ink/80">{ex.why}</dd>
            </div>
            <div className="rounded-xl border border-line bg-bg px-3.5 py-3">
              <dt className="text-[12.5px] font-bold text-mint-strong">
                지금 내 가게의 현재 위치
              </dt>
              <dd className="mt-1 text-[13.5px] leading-relaxed text-ink/80">{ex.now}</dd>
            </div>
            <div className="rounded-xl bg-navy px-3.5 py-3 text-white">
              <dt className="text-[12.5px] font-bold text-mint">
                다음 방향 → {ex.nextAngle}° {nextBand.name}
              </dt>
              <dd className="mt-1 text-[13.5px] leading-relaxed text-white/85">{ex.next}</dd>
            </div>
          </dl>

          {!compact && (
            <details className="mt-3 rounded-xl border border-line p-3">
              <summary className="cursor-pointer text-[13px] font-bold">
                0°~359° 각도 읽는 법 · 4방위 축과 8구간 안내
              </summary>
              <ul className="mt-3 grid grid-cols-2 gap-1.5">
                {COMPASS_AXES.map((a) => (
                  <li
                    key={a.angle}
                    className="rounded-lg border border-line bg-white px-2.5 py-2"
                  >
                    <p className="text-[12px] font-bold text-ink">
                      <span className="font-mono text-mint-strong tabular-nums">
                        {a.angle}°
                      </span>{" "}
                      {a.emoji} {a.label}
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-ink/55">
                      {a.desc}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11.5px] leading-relaxed text-ink/45">
                0°(위)부터 시계 방향으로 실력·검증 → 온라인 확장 → 분위기·감성 → 동네 상권.
                45°씩 8구간, 22.5°씩 16가지 비즈니스 DNA 유형으로 나눠요.
              </p>
              <ol className="mt-2 flex flex-col gap-1">
                {COMPASS_BANDS.map((b) => {
                  const mine = currentBand?.key === b.key;
                  return (
                    <li
                      key={b.key}
                      aria-current={mine ? "true" : undefined}
                      className={`flex items-start gap-2 rounded-lg px-2.5 py-2 ${
                        mine ? "bg-mint-soft ring-1 ring-mint/50" : "bg-white"
                      }`}
                    >
                      <span className="mt-0.5 shrink-0 font-mono text-[11px] font-bold text-mint-strong tabular-nums">
                        {b.rangeLabel}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-bold text-ink">
                          {b.emoji} {b.name}
                          {mine && (
                            <span className="ml-1.5 rounded-full bg-navy px-1.5 py-0.5 text-[10px] font-bold text-white">
                              내 위치
                            </span>
                          )}
                        </span>
                        <span className="block text-[11.5px] leading-snug text-ink/55">
                          {b.short}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
