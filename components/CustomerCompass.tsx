"use client";

import {
  COMPASS_SECTOR_ORDER,
  COMPASS_SECTORS,
  sectorForAngle,
  sectorInfoFor,
} from "@/lib/compass";
import type { CompassPoint } from "@/types";

// 동그란 원형 고객 나침반 (밀착 채널 매트릭스)
// — 십자 축선: 위 실력·검증 / 아래 분위기·감성 / 좌 동네 상권 / 우 온라인 확장
// — 정중앙 원형 배지에 정확한 영문 MILCHAK
// — 고객 답변·점수로 계산된 세부 각도(0°~360°)만큼 에메랄드 민트 바늘이 회전
// — 각도에 맞는 1순위 주력 채널과 처방을 아래에 함께 보여 줍니다.

const ROTATION_FOR_SECTOR: Record<string, number> = {
  "local-proof": 0, // NW 기본 부채꼴
  "national-proof": 90,
  "national-mood": 180,
  "local-mood": 270,
};

function Dial({ angle, activeSector }: { angle: number; activeSector: string }) {
  const rotate = ROTATION_FOR_SECTOR[activeSector] ?? 0;
  return (
    <svg
      viewBox="0 0 220 220"
      className="h-full w-full"
      role="img"
      aria-label={`고객 나침반 ${angle}도 위치`}
    >
      {/* 바깥 원 · 안쪽 점선 링 */}
      <circle cx="110" cy="110" r="98" fill="#F6F8FB" stroke="#E2E8F0" strokeWidth="1.5" />
      <circle
        cx="110"
        cy="110"
        r="68"
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <circle cx="110" cy="110" r="38" fill="#F6F8FB" stroke="#E2E8F0" strokeWidth="1" />

      {/* 30° 눈금 링 */}
      {Array.from({ length: 12 }).map((_, i) => (
        <line
          key={i}
          x1="110"
          y1="12"
          x2="110"
          y2={i % 3 === 0 ? 18 : 15.5}
          stroke="#CBD5E1"
          strokeWidth={i % 3 === 0 ? 1.6 : 1}
          strokeLinecap="round"
          transform={`rotate(${i * 30} 110 110)`}
        />
      ))}

      {/* 십자 축선 */}
      <line x1="22" y1="110" x2="198" y2="110" stroke="#CBD5E1" strokeWidth="1.2" />
      <line x1="110" y1="22" x2="110" y2="198" stroke="#CBD5E1" strokeWidth="1.2" />

      {/* 현재 사분면 하이라이트 부채꼴 */}
      <g transform={`rotate(${rotate} 110 110)`}>
        <path d="M 110 110 L 110 12 A 98 98 0 0 0 12 110 Z" fill="#10B981" fillOpacity="0.1" />
        <path
          d="M 110 110 L 110 12 A 98 98 0 0 0 12 110"
          fill="none"
          stroke="#10B981"
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />
      </g>

      {/* 에메랄드 민트 바늘 (0° = 위, 시계 방향) — 날렵한 직선 화살촉(arrowhead) 끝으로 방향을 1초 만에 읽습니다 */}
      <g
        style={{
          transform: `rotate(${angle}deg)`,
          transformOrigin: "110px 110px",
          transition: "transform 700ms cubic-bezier(0.2, 0, 0, 1)",
        }}
      >
        {/* 바늘 빛 번짐 */}
        <line
          x1="110"
          y1="110"
          x2="110"
          y2="36"
          stroke="#34D399"
          strokeWidth="9"
          strokeLinecap="round"
          opacity="0.18"
        />
        {/* 꼬리 (반대 방향 · 차분한 회색) */}
        <line
          x1="110"
          y1="110"
          x2="110"
          y2="136"
          stroke="#94A3B8"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path d="M110 143 L115 135 L110 137 L105 135 Z" fill="#94A3B8" />
        {/* 바늘 대 (직선) */}
        <line
          x1="110"
          y1="110"
          x2="110"
          y2="36"
          stroke="#10B981"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* 미니멀 직선 화살촉: 날렵한 4점 카이트 — (위 끝) → (오른 날) → (안쪽 노치) → (왼 날) */}
        <path
          d="M110 16 L121.5 45 L110 38.5 L98.5 45 Z"
          fill="#10B981"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinejoin="miter"
        />
        {/* 화살촉 안쪽 하이라이트 (입체감 · 얇은 직선 하나) */}
        <path d="M110 21.5 L110 37.5" stroke="#A7F3D0" strokeWidth="1.4" strokeLinecap="round" opacity="0.9" />
        {/* 중심 고정점 */}
        <circle cx="110" cy="110" r="3.2" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.6" />
      </g>

      {/* 정중앙 MILCHAK 원형 배지 */}
      <circle cx="110" cy="110" r="25" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2.5" />
      <text
        x="110"
        y="113.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="'Source Code Pro', ui-monospace, monospace"
        fontSize="8.4"
        fontWeight="700"
        letterSpacing="0.35"
      >
        MILCHAK
      </text>
    </svg>
  );
}

export default function CustomerCompass({
  point,
  highlightLabel = "대표님의 현재 위치",
  className = "",
  showLegend = true,
}: {
  point: CompassPoint;
  highlightLabel?: string;
  className?: string;
  showLegend?: boolean;
}) {
  const angle = typeof point.angle === "number" ? point.angle : 315;
  const sector = sectorInfoFor(point);
  const activeKey = sectorForAngle(angle);
  const active = COMPASS_SECTORS[activeKey] ?? sector;

  return (
    <figure
      className={className}
      role="group"
      aria-label={`동그란 고객 나침반 — ${point.bearing} (${point.label}) ${highlightLabel}`}
    >
      <div className="flex flex-col items-center">
        {/* 상단 세로축 라벨 */}
        <span className="mb-1.5 text-[12px] leading-none font-bold text-ink/55">
          실력·검증
        </span>

        <div className="flex w-full items-center justify-center gap-1.5 sm:gap-3">
          {/* 좌측 가로축 라벨 */}
          <span className="shrink-0 text-right text-[12px] leading-tight font-bold text-ink/55">
            동네
            <br />
            상권
          </span>

          <div className="relative aspect-square w-[214px] max-w-full shrink-0 sm:w-[236px]">
            <Dial angle={angle} activeSector={activeKey} />
            {/* 현재 각도 배지 */}
            <span className="absolute top-1 right-1 inline-flex items-center gap-1 rounded-full bg-mint-soft px-2 py-0.5 text-[11px] font-bold text-mint-strong tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
              {angle}° 내 위치
            </span>
          </div>

          {/* 우측 가로축 라벨 */}
          <span className="shrink-0 text-left text-[12px] leading-tight font-bold text-ink/55">
            온라인
            <br />
            확장
          </span>
        </div>

        {/* 하단 세로축 라벨 */}
        <span className="mt-1.5 text-[12px] leading-none font-bold text-ink/55">
          분위기·감성
        </span>
      </div>

      {/* 한 줄 요약 */}
      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5">
        <p className="text-[13px] leading-snug text-ink">
          <b className="font-bold">{active.shortLabel}</b> 포지션 · {active.summary}
        </p>
        <span className="shrink-0 rounded-full bg-navy px-2.5 py-1 text-[11px] font-bold text-white tabular-nums">
          {point.bearing ?? `${angle}°`}
        </span>
      </div>

      {/* 1순위 주력 채널 + 처방 */}
      <div className="mt-2.5 rounded-xl border border-mint/40 bg-mint-soft px-3.5 py-3">
        <p className="flex items-center gap-1.5 text-[12px] font-bold text-mint-strong">
          <span aria-hidden>🧭</span> 이 각도의 1순위 주력 채널
        </p>
        <p className="mt-0.5 text-[16px] leading-snug font-bold text-ink">
          {active.primaryChannel}
          <span className="ml-1.5 text-[12px] font-semibold text-ink/50">
            2순위 {active.channels[1]}
          </span>
        </p>
        {active.prescription && (
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink/70">
            {active.prescription}
          </p>
        )}
      </div>

      {showLegend && (
        <div className="mt-3 grid grid-cols-2 gap-1.5" aria-label="4방향 나침반 영역">
          {COMPASS_SECTOR_ORDER.map((key) => {
            const s = COMPASS_SECTORS[key];
            const mine = key === activeKey;
            return (
              <div
                key={key}
                aria-current={mine ? "true" : undefined}
                className={`flex flex-col rounded-xl border px-3 py-2 ${
                  mine
                    ? "border-navy bg-navy text-white"
                    : "border-line bg-white text-ink/60"
                }`}
              >
                <span className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[12px] font-bold ${mine ? "text-white" : "text-ink/80"}`}
                  >
                    {s.shortLabel}
                  </span>
                  <span
                    className={`text-[10px] font-bold tabular-nums ${
                      mine ? "text-mint" : "text-ink/35"
                    }`}
                  >
                    {s.center}°
                  </span>
                </span>
                <span
                  className={`mt-0.5 text-[11px] leading-snug ${
                    mine ? "text-white/80" : "text-ink/50"
                  }`}
                >
                  {s.primaryChannel}
                </span>
                {mine && (
                  <span className="mt-1 inline-flex w-fit items-center rounded-full bg-mint px-2 py-0.5 text-[10px] font-bold text-navy">
                    📍 {highlightLabel}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <figcaption className="mt-2 text-center text-[11.5px] leading-relaxed text-ink/50">
        가로축 고객이 찾아오는 범위 · 세로축 고객을 끌어당기는 힘 · 바늘이 가리키는
        각도가 대표님의 위치예요.
      </figcaption>
    </figure>
  );
}
