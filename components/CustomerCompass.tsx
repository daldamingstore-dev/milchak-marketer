"use client";

import { useId } from "react";
import {
  COMPASS_SECTOR_ORDER,
  COMPASS_SECTORS,
  sectorForAngle,
  sectorInfoFor,
} from "@/lib/compass";
import { dnaTypeForAngle } from "@/lib/dna";
import type { CompassPoint } from "@/types";

// 동그란 원형 밀착 나침반 (밀착 채널 매트릭스) — 명품 시계(크로노그래프) 스타일 3D 입체 SVG
// — 베젤: 금속성 3D 그라데이션 림 + 좌상단 하이라이트 / 우하단 셰이드 아크
// — 글래스: 오목한 이너 섀도우(rehaut) + 은은한 사파이어 글래스 사선 광택
// — 4개 사분면: 로즈(동네×실력) · 라벤더(온라인×실력) · 샴페인골드(온라인×감성) · 플럼-와인(동네×감성)
//   활성 사분면은 진하게, 나머지도 은은한 틴트로 한눈에 구분됩니다.
// — 십자 축선 끝(0°·90°·180°·270°)에 작은 양방향 화살표(↔ · ↕)를 넣어
//   바늘이 두 축 사이 스펙트럼 위의 위치를 가리킴을 보여 줍니다.
// — 바늘: 반폭이 가는 슬림 3D 투톤 패싯 바늘 + 가리키는 끝에만 작은 날렵한 화살촉
// — 중앙: MILCHAK 3D 메달리온
// — 축 라벨은 원 바깥(상·하·좌·우)에 배치합니다.

export interface CompassTint {
  /** 사분면 대표색 */
  dot: string;
  from: string;
  to: string;
  stroke: string;
  /** 활성 카드 배경용 rgba */
  soft: string;
}

export const COMPASS_TINTS: Record<string, CompassTint> = {
  "local-proof": {
    dot: "#DD6F97",
    from: "#F5AEC4",
    to: "#DD6F97",
    stroke: "#B84572",
    soft: "rgba(229,128,165,0.16)",
  },
  "national-proof": {
    dot: "#9A6FC4",
    from: "#C9ADE8",
    to: "#9A6FC4",
    stroke: "#6E3F90",
    soft: "rgba(154,111,196,0.14)",
  },
  "national-mood": {
    dot: "#D8A178",
    from: "#F1CDB0",
    to: "#D8A178",
    stroke: "#9C6A43",
    soft: "rgba(232,184,154,0.18)",
  },
  "local-mood": {
    dot: "#8E4A6F",
    from: "#C98AAE",
    to: "#8E4A6F",
    stroke: "#7A3459",
    soft: "rgba(142,74,111,0.15)",
  },
};

// 사분면별 시계 방향 각도(0° = 위). pt()과 같은 기준: 위 0°, 시계 방향.
const QUADRANT_ANGLES: Record<string, { a0: number; a1: number }> = {
  "local-proof": { a0: 270, a1: 360 }, // NW 동네×실력
  "national-proof": { a0: 0, a1: 90 }, // NE 온라인×실력
  "national-mood": { a0: 90, a1: 180 }, // SE 온라인×감성
  "local-mood": { a0: 180, a1: 270 }, // SW 동네×감성
};

const C = 210;

function pt(r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.sin(a), C - r * Math.cos(a)];
}

const n = (v: number) => Number(v.toFixed(1));

/** 도넛형 사분면 조각 (r0~r1, a0→a1 시계 방향) */
function donutSegment(r0: number, r1: number, a0: number, a1: number): string {
  const [x0, y0] = pt(r1, a0);
  const [x1, y1] = pt(r1, a1);
  const [x2, y2] = pt(r0, a1);
  const [x3, y3] = pt(r0, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return [
    `M${n(x0)} ${n(y0)}`,
    `A${r1} ${r1} 0 ${large} 1 ${n(x1)} ${n(y1)}`,
    `L${n(x2)} ${n(y2)}`,
    `A${r0} ${r0} 0 ${large} 0 ${n(x3)} ${n(y3)}`,
    "Z",
  ].join(" ");
}

function arc(r: number, a0: number, a1: number, sweep = 1): string {
  const [x0, y0] = pt(r, a0);
  const [x1, y1] = pt(r, a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${n(x0)} ${n(y0)} A${r} ${r} 0 ${large} ${sweep} ${n(x1)} ${n(y1)}`;
}

function Dial({ angle, activeSector }: { angle: number; activeSector: string }) {
  const raw = useId();
  const uid = `cmp${raw.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const id = (name: string) => `${uid}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;

  // 5° 간격 눈금
  const ticks = Array.from({ length: 72 }, (_, idx) => {
    const deg = idx * 5;
    const major = deg % 45 === 0;
    const mid = deg % 15 === 0;
    const r1 = major ? 174 : mid ? 179 : 184;
    const [x1, y1] = pt(r1, deg);
    const [x2, y2] = pt(191, deg);
    return (
      <line
        key={deg}
        x1={n(x1)}
        y1={n(y1)}
        x2={n(x2)}
        y2={n(y2)}
        stroke={
          major
            ? "rgba(58,27,77,0.68)"
            : mid
              ? "rgba(58,27,77,0.42)"
              : "rgba(58,27,77,0.22)"
        }
        strokeWidth={major ? 1.5 : mid ? 1 : 0.7}
        strokeLinecap="round"
      />
    );
  });

  return (
    <svg
      viewBox="0 0 420 420"
      className="h-full w-full drop-shadow-[0_10px_18px_rgba(36,22,44,0.12)]"
      role="img"
      aria-label={`밀착 나침반 ${angle}도 위치`}
    >
      <defs>
        <radialGradient id={id("bg")} cx="50%" cy="33%" r="80%">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.52" stopColor="#FDF8FA" />
          <stop offset="1" stopColor="#F2E4EB" />
        </radialGradient>
        <radialGradient id={id("inset")} cx="50%" cy="50%" r="50%">
          <stop offset="0.76" stopColor="#3A1B4D" stopOpacity="0" />
          <stop offset="0.95" stopColor="#3A1B4D" stopOpacity="0.10" />
          <stop offset="1" stopColor="#1C0E2A" stopOpacity="0.28" />
        </radialGradient>
        <linearGradient id={id("bezel")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF8F4" />
          <stop offset="0.16" stopColor="#F6D6C8" />
          <stop offset="0.34" stopColor="#D79E81" />
          <stop offset="0.5" stopColor="#8B5742" />
          <stop offset="0.66" stopColor="#C48A6E" />
          <stop offset="0.84" stopColor="#EFCDBB" />
          <stop offset="1" stopColor="#FFF4ED" />
        </linearGradient>
        <radialGradient id={id("sheen")} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.70" />
          <stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0.24" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("sheenStreak")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("glint")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.42" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id("clip")}>
          <circle cx={C} cy={C} r="197.5" />
        </clipPath>
        <radialGradient id={id("medal")} cx="36%" cy="28%" r="82%">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.6" stopColor="#FDF8FA" />
          <stop offset="1" stopColor="#F0E0E8" />
        </radialGradient>
        <linearGradient id={id("medalRim")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#EBC0AC" />
          <stop offset="0.45" stopColor="#3A1B4D" />
          <stop offset="1" stopColor="#B58267" />
        </linearGradient>
        {/* 로즈 바늘: 끝이 밝은 로즈, 아랫면은 딥 로즈 */}
        <linearGradient id={id("mintHi")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FDE7EE" />
          <stop offset="0.45" stopColor="#F4B4C9" />
          <stop offset="1" stopColor="#D96A93" />
        </linearGradient>
        <linearGradient id={id("mintLo")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#DD7097" />
          <stop offset="0.5" stopColor="#A83B65" />
          <stop offset="1" stopColor="#7C2A4B" />
        </linearGradient>
        <linearGradient id={id("slateHi")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9C5E2" />
          <stop offset="1" stopColor="#8A63A8" />
        </linearGradient>
        <linearGradient id={id("slateLo")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8A63A8" />
          <stop offset="1" stopColor="#4E2763" />
        </linearGradient>
        {COMPASS_SECTOR_ORDER.map((key) => {
          const t = COMPASS_TINTS[key];
          return (
            <linearGradient
              key={key}
              id={id(`q-${key}`)}
              x1="0"
              y1="0"
              x2="1"
              y2="1"
            >
              <stop offset="0" stopColor={t.from} />
              <stop offset="1" stopColor={t.to} />
            </linearGradient>
          );
        })}
        <filter id={id("shadow")} x="-60%" y="-60%" width="220%" height="220%">
          <feDropShadow dx="0" dy="3" stdDeviation="3.4" floodColor="#1E3A4C" floodOpacity="0.26" />
        </filter>
        <filter id={id("shadowBig")} x="-45%" y="-45%" width="190%" height="200%">
          <feDropShadow dx="0" dy="6" stdDeviation="7.2" floodColor="#0F2233" floodOpacity="0.24" />
          <feDropShadow dx="0" dy="1.4" stdDeviation="1.5" floodColor="#0F2233" floodOpacity="0.2" />
        </filter>
        <filter id={id("needleShadow")} x="-160%" y="-14%" width="420%" height="128%">
          <feDropShadow dx="1.2" dy="2.6" stdDeviation="2.0" floodColor="#0F2233" floodOpacity="0.32" />
        </filter>
      </defs>

      {/* 바깥 그림자 헤어라인 · 3D 금속 베젤 */}
      <circle cx={C} cy={C} r="206" fill="none" stroke="rgba(30,58,76,0.14)" strokeWidth="1" />
      <circle cx={C} cy={C} r="204.5" fill={url("bezel")} />
      <circle cx={C} cy={C} r="204.5" fill="none" stroke="rgba(15,34,51,0.42)" strokeWidth="0.8" />
      <path d={arc(201.8, 258, 348)} fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="1.1" strokeLinecap="round" />
      <path d={arc(201.8, 78, 168)} fill="none" stroke="rgba(15,34,51,0.34)" strokeWidth="1" strokeLinecap="round" />

      {/* 다이얼 · 오목한 이너 섀도우(rehaut) */}
      <circle cx={C} cy={C} r="197.5" fill={url("bg")} />
      <circle cx={C} cy={C} r="197.5" fill={url("inset")} />
      <circle cx={C} cy={C} r="197.5" fill="none" stroke="rgba(15,34,51,0.55)" strokeWidth="1" />
      <circle cx={C} cy={C} r="192.5" fill="none" stroke="rgba(30,58,76,0.22)" strokeWidth="1" />
      <circle cx={C} cy={C} r="190.8" fill="none" stroke="rgba(255,255,255,0.78)" strokeWidth="0.8" />
      <circle cx={C} cy={C} r="170" fill="none" stroke="rgba(30,58,76,0.16)" strokeWidth="1" />

      {/* 4개 사분면 — 4색 파스텔/틴트 (활성은 진하게, 나머지는 은은하게) */}
      <g>
        {COMPASS_SECTOR_ORDER.map((key) => {
          const q = QUADRANT_ANGLES[key];
          const t = COMPASS_TINTS[key];
          const active = key === activeSector;
          return (
            <path
              key={key}
              d={donutSegment(58, 170, q.a0, q.a1)}
              fill={url(`q-${key}`)}
              fillOpacity={active ? 0.42 : 0.18}
              stroke={active ? t.stroke : "none"}
              strokeOpacity={active ? 0.7 : 0}
              strokeWidth={active ? 1.8 : 0}
              strokeLinejoin="round"
            />
          );
        })}
      </g>

      {/* 5° 눈금 링 */}
      <g aria-hidden="true">{ticks}</g>

      {/* 사파이어 글래스 광택 (은은) */}
      <g clipPath={url("clip")} aria-hidden="true">
        <ellipse
          cx="158"
          cy="120"
          rx="132"
          ry="54"
          transform="rotate(-34 158 120)"
          fill={url("sheen")}
        />
        <path d="M58 198 L200 50 L228 50 L86 198 Z" fill={url("sheenStreak")} opacity="0.6" />
        <ellipse
          cx="296"
          cy="322"
          rx="82"
          ry="30"
          transform="rotate(-34 296 322)"
          fill={url("sheen")}
          opacity="0.42"
        />
        <path
          d={arc(193.6, 260, 340)}
          fill="none"
          stroke={url("glint")}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>

      {/* 십자 축선 + 양방향 축 화살표(↔ · ↕) */}
      <g aria-hidden="true">
        <line x1="26" y1={C} x2="394" y2={C} stroke="rgba(78,39,99,0.45)" strokeWidth="1.3" />
        <line x1={C} y1="26" x2={C} y2="394" stroke="rgba(78,39,99,0.45)" strokeWidth="1.3" />
        {/* 가로축 ↔ */}
        <path
          d="M29 203 L15 210 L29 217"
          fill="none"
          stroke="#3A1B4D"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M391 203 L405 210 L391 217"
          fill="none"
          stroke="#3A1B4D"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* 세로축 ↕ */}
        <path
          d="M203 29 L210 15 L217 29"
          fill="none"
          stroke="#3A1B4D"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M203 391 L210 405 L217 391"
          fill="none"
          stroke="#3A1B4D"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* 슬림 3D 투톤 패싯 바늘 (끝에만 작은 날렵한 화살촉) */}
      <g
        style={{
          transform: `rotate(${angle}deg)`,
          transformOrigin: "210px 210px",
          transition: "transform 700ms cubic-bezier(0.2, 0, 0, 1)",
        }}
        aria-hidden="true"
      >
        <g filter={url("needleShadow")}>
          {/* 꼬리: 중심 → 아래(350) 슬림 2톤 */}
          <path d="M210 350 L213 334 L213 210 L210 210 Z" fill={url("slateLo")} />
          <path d="M210 350 L207 334 L207 210 L210 210 Z" fill={url("slateHi")} />
          {/* 가리키는 쪽: 끝(62) → 작은 화살촉(86) → 가는 축(93) → 중심 */}
          <path d="M210 62 L217.4 86 L213.4 93 L213.4 210 L210 210 Z" fill={url("mintLo")} />
          <path d="M210 62 L202.6 86 L206.6 93 L206.6 210 L210 210 Z" fill={url("mintHi")} />
        </g>
        {/* 패싯 능선 하이라이트 */}
        <path d="M210 65 L210 208.5" stroke="rgba(255,255,255,0.65)" strokeWidth="0.7" strokeLinecap="round" />
        <path d="M210 211.5 L210 347" stroke="rgba(255,255,255,0.3)" strokeWidth="0.6" strokeLinecap="round" />
      </g>

      {/* 정중앙 MILCHAK 3D 메달리온 */}
      <g aria-hidden="true">
        <circle cx={C} cy={C} r="60" fill="none" stroke="rgba(58,27,77,0.16)" strokeWidth="2" />
        <circle cx={C} cy={C} r="58" fill="none" stroke="rgba(242,166,190,0.42)" strokeWidth="1" />
        <circle cx={C} cy={C} r="51.4" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.2" />
        <circle
          cx={C}
          cy={C}
          r="50"
          fill={url("medal")}
          stroke={url("medalRim")}
          strokeWidth="1.8"
          filter={url("shadowBig")}
        />
        <circle cx={C} cy={C} r="45.6" fill="none" stroke="rgba(58,27,77,0.18)" strokeWidth="0.8" />
        <path d={arc(42.6, 205, 305)} fill="none" stroke="rgba(255,255,255,0.92)" strokeWidth="1.5" strokeLinecap="round" />
        {/* 작은 나침반 다이아몬드 */}
        <path d="M210 186 L204.6 198.4 L215.4 198.4 Z" fill={url("mintHi")} />
        <path d="M210 211.6 L204.6 199.2 L215.4 199.2 Z" fill="#3A1B4D" />
        <text
          x={C}
          y="238"
          textAnchor="middle"
          fill="#3A1B4D"
          fontFamily="'Source Code Pro', ui-monospace, monospace"
          fontSize="15.2"
          fontWeight="700"
          letterSpacing="1.05"
        >
          MILCHAK
        </text>
      </g>
    </svg>
  );
}

export default function CustomerCompass({
  point,
  highlightLabel = "대표님의 현재 위치",
  className = "",
  showLegend = true,
  showAngleBadge = true,
}: {
  point: CompassPoint;
  highlightLabel?: string;
  className?: string;
  showLegend?: boolean;
  /** 나침반 위 00° 내 위치 배지 (카드 헤더에 이미 각도를 보여 주면 끌 수 있음) */
  showAngleBadge?: boolean;
}) {
  const angle = typeof point.angle === "number" ? point.angle : 315;
  const sector = sectorInfoFor(point);
  const activeKey = sectorForAngle(angle);
  const active = COMPASS_SECTORS[activeKey] ?? sector;
  const activeTint = COMPASS_TINTS[activeKey] ?? COMPASS_TINTS["local-proof"];
  // 정밀 각도(0~359°) 기준: 세부 구역·채널·처방은 point 값을 우선 사용합니다.
  const primaryChannel = point.primaryChannel ?? active.primaryChannel;
  const secondChannel = point.channels?.[1] ?? active.channels[1];
  const zoneLabel = point.zoneLabel ?? "";
  const axisShare = point.axisShare;
  const rad = (angle * Math.PI) / 180;
  const scopeWord = Math.sin(rad) >= 0 ? "온라인 확장" : "동네 상권";
  const styleWord = Math.cos(rad) >= 0 ? "실력·검증" : "분위기·감성";
  const dnaType = dnaTypeForAngle(angle);
  const actions = (point.actions?.length ? point.actions : active.checklist).slice(0, 3);

  return (
    <figure
      className={className}
      role="group"
      aria-label={`동그란 밀착 나침반 — ${point.bearing} (${point.label}) ${highlightLabel}`}
    >
      <div className="flex flex-col items-center">
        {/* 상단 세로축 라벨 (원 바깥) */}
        <span className="mb-1.5 text-[11px] leading-none font-bold text-ink/60 sm:text-[12px]">
          실력·검증
        </span>

        <div className="flex w-full items-center justify-center gap-1 sm:gap-2.5">
          {/* 좌측 가로축 라벨 (원 바깥) */}
          <span className="w-8 shrink-0 text-right text-[11px] leading-tight font-bold text-ink/60 sm:w-11 sm:text-[12px]">
            동네
            <br />
            상권
          </span>

          <div className="relative aspect-square w-[202px] max-w-full shrink-0 sm:w-[236px]">
            <Dial angle={angle} activeSector={activeKey} />
            {/* 현재 각도 배지 */}
            {showAngleBadge && (
              <span className="absolute top-0.5 right-0.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10.5px] font-bold text-mint-strong shadow-sm ring-1 ring-mint/25 tabular-nums backdrop-blur sm:text-[11px]">
                <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
                {angle}° 내 위치
              </span>
            )}
          </div>

          {/* 우측 가로축 라벨 (원 바깥) */}
          <span className="w-8 shrink-0 text-left text-[11px] leading-tight font-bold text-ink/60 sm:w-11 sm:text-[12px]">
            온라인
            <br />
            확장
          </span>
        </div>

        {/* 하단 세로축 라벨 (원 바깥) */}
        <span className="mt-1.5 text-[11px] leading-none font-bold text-ink/60 sm:text-[12px]">
          분위기·감성
        </span>
      </div>

      {/* 위 박스: 비즈니스 DNA 결과 — 딥 플럼(#1C0E2A) 바탕 + 밝은 글씨 */}
      <div className="mt-3 rounded-xl bg-[#1C0E2A] px-3.5 py-3 text-white shadow-[0_10px_24px_-16px_rgba(20,12,28,0.8)]">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 text-[11.5px] leading-snug font-bold text-mint">
            🧬 비즈니스 DNA · {dnaType.emoji} {dnaType.name}
          </p>
          <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-mint tabular-nums ring-1 ring-white/15">
            {point.bearing ?? `${angle}°`}
          </span>
        </div>
        <div className="mt-1.5 flex items-start gap-2 text-[13px] leading-snug">
          <span
            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: activeTint.dot }}
            aria-hidden
          />
          <span className="min-w-0">
            <span className="block font-semibold text-white">
              <b className="font-bold">{active.shortLabel}</b> 포지션 · {active.summary}
            </span>
            {(zoneLabel || axisShare) && (
              <span className="mt-0.5 block text-[11.5px] leading-snug font-semibold text-white/55">
                {zoneLabel}
                {axisShare
                  ? ` · ${scopeWord} ${axisShare.scope}% · ${styleWord} ${axisShare.style}%`
                  : ""}
              </span>
            )}
          </span>
        </div>
      </div>

      {/* 아래 박스: 이 각도의 1순위 주력 채널 처방 — 깔끔한 화이트 바탕 + 얇은 보더 + 짧은 실행 불릿 */}
      <div className="mt-2.5 rounded-xl border border-line bg-white px-3.5 py-3 shadow-sm">
        <p className="flex items-center gap-1.5 text-[12px] font-bold text-mint-strong">
          <span aria-hidden>🧭</span> 이 각도의 1순위 주력 채널
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-2.5 py-1 text-[12.5px] leading-none font-bold text-white">
            <span className="text-[10px] font-bold text-mint">1순위</span>
            {primaryChannel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-[#f8f1f4] px-2.5 py-1 text-[12px] leading-none font-semibold text-ink/75">
            <span className="text-[10px] font-semibold text-ink/40">2순위</span>
            {secondChannel}
          </span>
        </div>
        <ul className="mt-2.5 flex flex-col gap-1">
          {actions.map((a) => (
            <li key={a} className="flex gap-1.5 text-[12.5px] leading-snug text-ink/75">
              <span className="font-bold text-mint-strong" aria-hidden>
                ✓
              </span>
              <span>{a}</span>
            </li>
          ))}
        </ul>
      </div>

      {showLegend && (
        <div className="mt-3 grid grid-cols-2 gap-1.5" aria-label="4방향 나침반 영역">
          {COMPASS_SECTOR_ORDER.map((key) => {
            const s = COMPASS_SECTORS[key];
            const t = COMPASS_TINTS[key];
            const mine = key === activeKey;
            return (
              <div
                key={key}
                aria-current={mine ? "true" : undefined}
                className={`flex flex-col rounded-xl border px-3 py-2 ${
                  mine ? "text-ink" : "border-line bg-white text-ink/60"
                }`}
                style={
                  mine
                    ? {
                        borderColor: t.stroke,
                        background: `linear-gradient(135deg, ${t.soft}, rgba(255,255,255,0.92))`,
                      }
                    : undefined
                }
              >
                <span className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: t.dot }}
                      aria-hidden
                    />
                    <span
                      className={`text-[12px] font-bold ${mine ? "text-ink" : "text-ink/80"}`}
                    >
                      {s.shortLabel}
                    </span>
                  </span>
                  <span
                    className={`text-[10px] font-bold tabular-nums ${
                      mine ? "text-ink/65" : "text-ink/35"
                    }`}
                  >
                    {s.center}°
                  </span>
                </span>
                <span
                  className={`mt-0.5 pl-3.5 text-[11px] leading-snug ${
                    mine ? "text-ink/75" : "text-ink/50"
                  }`}
                >
                  {s.primaryChannel}
                </span>
                {mine && (
                  <span className="mt-1 inline-flex w-fit items-center rounded-full bg-navy px-2 py-0.5 text-[10px] font-bold text-white">
                    📍 {highlightLabel}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <figcaption className="mt-2 text-center text-[11.5px] leading-relaxed text-ink/50">
        가로축 <b>동네 ↔ 온라인</b> · 세로축 <b>실력·검증 ↔ 분위기·감성</b> — 바늘이 가리키는
        각도가 대표님의 위치예요.
      </figcaption>
    </figure>
  );
}
