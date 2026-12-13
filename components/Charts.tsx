"use client";

import { useState } from "react";
import { CHANNEL_KEYS, CHANNEL_LABELS, type ChannelKey } from "@/lib/channels";
import { addDays, type TrackerData } from "@/lib/tracker";

// 성장 기록 SVG 그래프(/tracker·/history 공용). 외부 라이브러리 없이 그립니다.
// 채널 색은 고정 순서(색약 구분 검사 통과). 값은 마우스를 올리거나 '표로 보기'로도 확인합니다.

export const CHANNEL_COLORS: Record<ChannelKey, string> = {
  instagram: "#257de0",
  blog: "#f47230",
  place: "#00b894",
  threads: "#f2a600",
  daangn: "#ee7fac",
};
const PLAIN = "#94a3b8"; // 채널을 나누지 않은 조회수
const MINT = "#10b981";
const NAVY = "#0f172a";
const GRID = "#e5e7eb";
const fmt = (n: number) => n.toLocaleString("ko-KR");

const W = 640;
const H = 220;
const LEFT = 44;
const BOTTOM = 24;
const TOP = 10;

function niceMax(v: number): number {
  if (v <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 4, 5, 10].map((m) => m * unit).find((m) => m >= v)!;
}

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;

/** 위쪽만 둥근 막대 */
function bar(x: number, y: number, w: number, h: number, round: boolean) {
  const r = round ? Math.min(4, w / 2, h) : 0;
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

interface Part {
  label: string;
  value: number;
  color: string;
}

function dayParts(data: TrackerData, day: string): Part[] {
  const log = data[day];
  if (!log) return [];
  const parts = CHANNEL_KEYS.filter((k) => (log.channels?.[k] ?? 0) > 0).map(
    (k) => ({
      label: CHANNEL_LABELS[k],
      value: log.channels![k]!,
      color: CHANNEL_COLORS[k],
    }),
  );
  const rest = (log.views ?? 0) - parts.reduce((s, p) => s + p.value, 0);
  if (rest > 0) parts.push({ label: "채널 미구분", value: rest, color: PLAIN });
  return parts;
}

/** 일별 추이. metric=views 는 채널별로 쌓은 막대, inquiries 는 꺾은선. */
export function DailyChart({
  data,
  end,
  days,
  metric,
}: {
  data: TrackerData;
  end: string;
  days: number;
  metric: "views" | "inquiries";
}) {
  const [hover, setHover] = useState<number | null>(null);
  const list = Array.from({ length: days }, (_, i) =>
    addDays(end, i - days + 1),
  );
  const values = list.map((d) => data[d]?.[metric] ?? 0);
  const stacks = list.map((d) => (metric === "views" ? dayParts(data, d) : []));
  const max = niceMax(
    Math.max(
      ...values,
      ...stacks.map((s) => s.reduce((a, p) => a + p.value, 0)),
    ),
  );
  const slot = (W - LEFT) / days;
  const y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - v / max);
  const x = (i: number) => LEFT + slot * i + slot / 2;
  const barW = Math.min(28, slot - 4);
  const step = days <= 7 ? 1 : 5;
  const unit = metric === "views" ? "회" : "건";
  const title = metric === "views" ? "조회수" : "문의 수";
  const legend = new Map<string, string>();
  stacks.flat().forEach((p) => legend.set(p.label, p.color));
  const tip =
    hover === null
      ? null
      : { day: list[hover], value: values[hover], parts: stacks[hover] };

  return (
    <figure className="relative">
      <figcaption className="text-[14px] font-bold">
        일별 {title} <span className="font-normal text-ink/45">({unit})</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-2 w-full"
        role="img"
        aria-label={`최근 ${days}일 ${title} 그래프. 합계 ${fmt(values.reduce((a, b) => a + b, 0))}${unit}`}
        onMouseLeave={() => setHover(null)}
      >
        {[0, 0.5, 1].map((r) => (
          <g key={r}>
            <line
              x1={LEFT}
              x2={W}
              y1={y(max * r)}
              y2={y(max * r)}
              stroke={GRID}
            />
            <text
              x={LEFT - 6}
              y={y(max * r) + 4}
              textAnchor="end"
              fontSize="11"
              fill="#64748b"
            >
              {fmt(max * r)}
            </text>
          </g>
        ))}
        {metric === "views" &&
          stacks.map((parts, i) => {
            let acc = 0;
            return parts.map((p, j) => {
              const top = y(acc + p.value);
              const height = Math.max(0, y(acc) - top - (j ? 2 : 0));
              acc += p.value;
              return (
                <path
                  key={`${i}-${p.label}`}
                  d={bar(
                    x(i) - barW / 2,
                    top,
                    barW,
                    height,
                    j === parts.length - 1,
                  )}
                  fill={p.color}
                />
              );
            });
          })}
        {metric === "inquiries" && (
          <>
            <polyline
              points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              stroke={NAVY}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {values.map((v, i) => (
              <circle
                key={i}
                cx={x(i)}
                cy={y(v)}
                r={days <= 7 || v > 0 ? 4 : 0}
                fill={NAVY}
                stroke="#fff"
                strokeWidth="2"
              />
            ))}
          </>
        )}
        {list.map((d, i) => (
          <g key={d}>
            {(i % step === 0 || i === days - 1) &&
              !(step > 1 && i !== days - 1 && days - 1 - i < 3) && (
                <text
                  x={x(i)}
                  y={H - 6}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#64748b"
                >
                  {md(d)}
                </text>
              )}
            <rect
              x={LEFT + slot * i}
              y={TOP}
              width={slot}
              height={H - TOP - BOTTOM}
              fill={hover === i ? "rgba(15,23,42,0.05)" : "transparent"}
              onMouseEnter={() => setHover(i)}
              onClick={() => setHover(i)}
            />
          </g>
        ))}
      </svg>
      {tip && (
        <div className="pointer-events-none absolute top-0 right-0 rounded-lg border border-line bg-white px-3 py-1.5 text-[12px] shadow-sm">
          <b>
            {md(tip.day)} · {fmt(tip.value)}
            {unit}
          </b>
          {tip.parts.map((p) => (
            <span key={p.label} className="flex items-center gap-1.5">
              <i
                className="h-2 w-2 rounded-sm"
                style={{ background: p.color }}
              />
              {p.label} {fmt(p.value)}
            </span>
          ))}
        </div>
      )}
      {legend.size > 0 && (
        <p className="mt-1 flex flex-wrap gap-x-3 text-[12px] text-ink/60">
          {[...legend].map(([label, color]) => (
            <span key={label} className="flex items-center gap-1">
              <i
                className="h-2.5 w-2.5 rounded-sm"
                style={{ background: color }}
              />
              {label}
            </span>
          ))}
        </p>
      )}
      <details className="mt-1 text-[12px] text-ink/60">
        <summary className="cursor-pointer">표로 보기</summary>
        <table className="mt-1 w-full text-left tabular-nums">
          <tbody>
            {list.map((d, i) => (
              <tr key={d} className="border-b border-line">
                <th className="py-0.5 font-normal">{md(d)}</th>
                <td className="text-right">
                  {fmt(values[i])}
                  {unit}
                </td>
                <td className="pl-3">
                  {stacks[i]
                    .map((p) => `${p.label} ${fmt(p.value)}`)
                    .join(", ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** 채널별 누적 조회수(가로 막대) */
export function ChannelBars({
  data,
  end,
  days,
}: {
  data: TrackerData;
  end: string;
  days: number;
}) {
  const rows = CHANNEL_KEYS.map((k) => {
    let views = 0;
    let posts = 0;
    for (let i = 0; i < days; i += 1) {
      const ch = data[addDays(end, -i)]?.channels;
      if (!ch || !(k in ch)) continue;
      posts += 1;
      views += ch[k] ?? 0;
    }
    return { key: k, views, posts };
  });
  const max = Math.max(1, ...rows.map((r) => r.views));
  return (
    <figure>
      <figcaption className="text-[14px] font-bold">채널별 조회수</figcaption>
      <ul className="mt-3 flex flex-col gap-2.5">
        {rows.map((r) => (
          <li
            key={r.key}
            className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-2 text-[13px]"
          >
            <span className="font-semibold">{CHANNEL_LABELS[r.key]}</span>
            <span className="h-3 rounded-r bg-bg">
              <span
                className="block h-3 rounded-r"
                style={{
                  width: `${(r.views / max) * 100}%`,
                  background: CHANNEL_COLORS[r.key],
                }}
              />
            </span>
            <span className="text-right tabular-nums text-ink/60">
              {fmt(r.views)}회 · 업로드 {r.posts}일
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** 달성률 도넛 */
export function RateDonut({
  done,
  goal,
  label,
}: {
  done: number;
  goal: number;
  label: string;
}) {
  const rate = goal > 0 ? Math.min(1, done / goal) : 0;
  const R = 52;
  const C = 2 * Math.PI * R;
  return (
    <figure className="flex flex-col items-center">
      <figcaption className="text-[14px] font-bold">{label}</figcaption>
      <svg
        viewBox="0 0 140 140"
        className="mt-2 w-36"
        role="img"
        aria-label={`${label} ${Math.round(rate * 100)}퍼센트, ${done}일 / ${goal}일`}
      >
        <circle
          cx="70"
          cy="70"
          r={R}
          fill="none"
          stroke={GRID}
          strokeWidth="14"
        />
        {rate > 0 && (
          <circle
            cx="70"
            cy="70"
            r={R}
            fill="none"
            stroke={MINT}
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={`${C * rate} ${C}`}
            transform="rotate(-90 70 70)"
          />
        )}
        <text
          x="70"
          y="72"
          textAnchor="middle"
          fontSize="26"
          fontWeight="700"
          fill={NAVY}
        >
          {Math.round(rate * 100)}%
        </text>
        <text x="70" y="92" textAnchor="middle" fontSize="12" fill="#64748b">
          {done} / {goal}일
        </text>
      </svg>
    </figure>
  );
}

/** Before(회색) vs After(남색) 비교 막대. 항목마다 단위가 달라 각자 비율로 그립니다. */
export function BeforeAfter({
  rows,
}: {
  rows: { label: string; before: number | null; after: number; unit: string }[];
}) {
  return (
    <figure>
      <figcaption className="flex gap-3 text-[12px] text-ink/60">
        <span className="flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-sm" style={{ background: PLAIN }} />{" "}
          Before(진단 때)
        </span>
        <span className="flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-sm" style={{ background: NAVY }} />{" "}
          After(기록)
        </span>
      </figcaption>
      <ul className="mt-3 grid gap-4 md:grid-cols-3">
        {rows.map((r) => {
          const max = Math.max(1, r.after, r.before ?? 0);
          return (
            <li key={r.label} className="text-[13px]">
              <span className="font-semibold">{r.label}</span>
              {[
                { key: "b", value: r.before, color: PLAIN },
                { key: "a", value: r.after, color: NAVY },
              ].map((s) => (
                <span key={s.key} className="mt-1 flex items-center gap-2">
                  <span className="h-3.5 flex-1 rounded-r bg-bg">
                    <span
                      className="block h-3.5 rounded-r"
                      style={{
                        width: `${((s.value ?? 0) / max) * 100}%`,
                        background: s.color,
                      }}
                    />
                  </span>
                  <span className="w-20 text-right tabular-nums">
                    {s.value === null ? "–" : `${fmt(s.value)}${r.unit}`}
                  </span>
                </span>
              ))}
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
