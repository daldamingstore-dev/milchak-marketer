"use client";

import { useId } from "react";
import { COMPASS_ORDER, compassPoint } from "@/lib/compass";
import type { CompassPoint } from "@/types";

// 4방향 고객 나침반 (밀착 채널 매트릭스) — 2×2 십자 도표.
// 가로축: 동네 상권 ↔ 온라인 확장 / 세로축: 실력·검증 ↔ 분위기·감성.
// 십자 교차점 중앙에 미니멀한 SVG 나침반 + MILCHAK 라벨을 두고,
// 나침반 바늘이 대표님 위치의 방위 각도(315° · 45° · 225° · 135°)를 가리킵니다.

function VerticalLabel({ text }: { text: string }) {
  return (
    <span
      aria-hidden
      className="flex flex-col items-center gap-[1.5px] text-[11px] leading-none font-bold text-ink/65"
    >
      {Array.from(text).map((ch, i) => (
        <span key={i} className={ch === "·" ? "text-[9px] text-ink/40" : ""}>
          {ch}
        </span>
      ))}
    </span>
  );
}

function CompassEmblem({ angle }: { angle: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-1/2 z-10 flex h-[88px] w-[88px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-[1.5px] border-[#4E2763] bg-[radial-gradient(circle_at_50%_30%,#FFFFFF_0%,#FFF6FA_66%,#F5E4EE_100%)] shadow-[0_0_0_5px_#f4f6f9,0_14px_24px_-14px_rgba(78,39,99,0.5)] sm:h-[104px] sm:w-[104px] sm:shadow-[0_0_0_6px_#f4f6f9,0_16px_28px_-14px_rgba(78,39,99,0.5)]"
    >
      <svg
        viewBox="0 0 64 64"
        className="h-[58px] w-[58px] sm:h-[68px] sm:w-[68px]"
        role="presentation"
      >
        <defs>
          <linearGradient id={`cmpRose-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F7B9CE" />
            <stop offset=".55" stopColor="#E580A5" />
            <stop offset="1" stopColor="#B84572" />
          </linearGradient>
          <linearGradient id={`cmpPlum-${id}`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#3A1B4D" />
            <stop offset="1" stopColor="#5C2F76" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="29.5" fill="#FFF9FC" stroke="#4E2763" strokeWidth="1.5" />
        <circle
          cx="32"
          cy="32"
          r="24"
          fill="none"
          stroke="#B84572"
          strokeWidth="1"
          strokeDasharray="1.2 3.4"
          opacity=".62"
        />
        <path
          d="M32 3.2v4.6M32 56.2v4.6M3.2 32h4.6M56.2 32h4.6"
          stroke="#4E2763"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        {/* 45°·135°·225°·315° 방위 눈금 */}
        <path
          d="M32 15.5 34.2 32M32 48.5 34.2 32M15.5 32 32 29.8M48.5 32 32 29.8"
          stroke="#B84572"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity=".45"
          transform="rotate(45 32 32)"
        />
        {/* 나침반 바늘: angle 0° = 위, 시계 방향 회전 */}
        <g transform={`rotate(${angle} 32 32)`}>
          <path d="M32 6.5 36.6 32 32 41 27.4 32z" fill={`url(#cmpRose-${id})`} />
          <path d="M32 57.5 36.6 32 32 23 27.4 32z" fill={`url(#cmpPlum-${id})`} />
        </g>
        <circle cx="32" cy="32" r="2.8" fill="#FFF9FC" stroke="#4E2763" strokeWidth="1.5" />
      </svg>
      <span className="mt-0.5 text-[7.5px] leading-none font-bold tracking-[0.2em] text-[#4E2763] sm:text-[8px]">
        MILCHAK
      </span>
      <span className="mt-0.5 text-[9.5px] leading-none font-bold text-[#B84572] tabular-nums sm:text-[10px]">
        {angle}°
      </span>
    </div>
  );
}

export default function CustomerCompass({
  point,
  highlightLabel = "대표님의 현재 위치",
  className = "",
}: {
  point: CompassPoint;
  highlightLabel?: string;
  className?: string;
}) {
  return (
    <figure
      className={className}
      role="group"
      aria-label={`4방향 고객 나침반 — ${point.bearing} (${point.label})${highlightLabel}`}
    >
      {/* 가로축 */}
      <div className="flex items-center gap-2 px-0.5" aria-hidden>
        <span className="text-[12px] font-bold whitespace-nowrap text-ink/70">
          동네 상권
        </span>
        <span className="relative h-0.5 flex-1 rounded-full bg-gradient-to-r from-mint to-navy">
          <span className="absolute top-1/2 -left-0.5 -translate-y-1/2 border-y-[4px] border-r-[7px] border-y-transparent border-r-mint" />
          <span className="absolute top-1/2 -right-0.5 -translate-y-1/2 border-y-[4px] border-l-[7px] border-y-transparent border-l-navy" />
        </span>
        <span className="text-[12px] font-bold whitespace-nowrap text-ink/70">
          온라인 확장
        </span>
      </div>

      <div className="mt-2 flex gap-1.5">
        {/* 세로축 */}
        <div
          className="flex w-[18px] shrink-0 flex-col items-center justify-between py-2"
          aria-hidden
        >
          <VerticalLabel text="실력·검증" />
          <span className="h-0.5 w-2 shrink-0 rounded-full bg-gradient-to-b from-mint to-navy" />
          <VerticalLabel text="분위기·감성" />
        </div>

        {/* 2×2 도표 + 십자 축선 + 중앙 나침반 */}
        <div className="relative grid min-w-0 flex-1 grid-cols-2 gap-2">
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-0 left-0 z-[1] h-0.5 -translate-y-1/2 bg-gradient-to-r from-mint via-ink/35 to-navy"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-[1] w-0.5 -translate-x-1/2 bg-gradient-to-b from-mint via-ink/35 to-navy"
          />
          <CompassEmblem angle={point.angle} />

          {COMPASS_ORDER.map((cell, idx) => {
            const q = compassPoint(cell.scope, cell.style);
            const mine = q.scope === point.scope && q.style === point.style;
            const topRow = idx < 2;
            return (
              <div
                key={`${cell.scope}-${cell.style}`}
                aria-current={mine ? "true" : undefined}
                className={`relative z-0 flex min-h-[176px] flex-col rounded-xl border p-2.5 sm:min-h-[156px] sm:p-3.5 ${
                  topRow ? "pb-[50px] sm:pb-[58px]" : "pt-[50px] sm:pt-[58px]"
                } ${
                  mine
                    ? "border-navy bg-navy text-white shadow-md ring-2 ring-mint"
                    : "border-line bg-bg text-ink/60"
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <span
                    className={`text-[12px] leading-snug font-bold sm:text-[13.5px] ${
                      mine ? "text-white" : "text-ink/75"
                    }`}
                  >
                    {q.label}
                  </span>
                  <span
                    className={`shrink-0 text-[10px] font-bold tabular-nums sm:text-[11px] ${
                      mine ? "text-mint" : "text-ink/35"
                    }`}
                  >
                    {q.angle}°
                  </span>
                </div>
                <span
                  className={`mt-1 text-[10.5px] leading-snug sm:text-[11.5px] ${
                    mine ? "text-white/80" : "text-ink/50"
                  }`}
                >
                  {q.summary}
                </span>
                {mine && (
                  <span className="mt-1.5 inline-flex w-fit max-w-full items-center rounded-full bg-mint px-2 py-0.5 text-[10px] leading-tight font-bold text-navy sm:text-[11px]">
                    📍 {highlightLabel}
                  </span>
                )}
                <span
                  className={`mt-auto pt-1.5 text-[10.5px] leading-snug sm:text-[11.5px] ${
                    mine ? "text-white/85" : "text-ink/50"
                  }`}
                >
                  <b className={mine ? "text-mint" : "text-ink/65"}>주력</b>{" "}
                  {q.channels[0]} · {q.channels[1]}
                </span>
                {mine && (
                  <span className="mt-0.5 text-[10px] font-bold text-mint tabular-nums sm:text-[11px]">
                    {q.bearing}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <figcaption className="mt-2 text-center text-[11.5px] leading-relaxed text-ink/50">
        가로축 고객이 찾아오는 범위 · 세로축 고객을 끌어당기는 힘 · 바늘이
        가리키는 방위가 대표님의 위치예요.
      </figcaption>
    </figure>
  );
}
