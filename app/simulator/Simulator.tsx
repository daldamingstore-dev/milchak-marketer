"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { primaryButton } from "@/components/BottomBar";
import FeedbackBox from "@/components/FeedbackBox";
import { DAY_LABELS, DAYS, litDays, summary, WEEKS } from "./calendar";

// 3D 판은 필요할 때만 불러옵니다(three.js 용량이 큼).
const Board3D = dynamic(() => import("./Board3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[320px] items-center justify-center rounded-2xl bg-white text-ink/50">
      3D 달력을 불러오는 중…
    </div>
  ),
});

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
  } catch {
    return false;
  }
}

/** WebGL이 안 되는 기기용 평면 달력 */
function FlatCalendar({ lit }: { lit: Set<number> }) {
  return (
    <div className="rounded-2xl border border-line bg-white shadow-sm p-4" role="img" aria-label="4주 달력">
      <div className="grid grid-cols-[2.5rem_repeat(7,1fr)] gap-1.5 text-center text-[13px] text-ink/50">
        <span />
        {DAY_LABELS.map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length: WEEKS }, (_, w) => (
          <div key={w} className="contents">
            <span className="self-center text-left">{w + 1}주</span>
            {Array.from({ length: DAYS }, (_, d) => (
              <span
                key={d}
                className={`aspect-square rounded-md ${lit.has(d) ? "bg-point" : "bg-ink/10"}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Simulator() {
  const [perWeek, setPerWeek] = useState(2);
  const [webgl] = useState(supportsWebGL);
  const lit = litDays(perWeek);
  const { posts, emptyWeeks } = summary(perWeek);
  const flat = <FlatCalendar lit={lit} />;

  return (
    <>
      <section className="mt-6">
        {webgl ? <Board3D lit={lit} fallback={flat} /> : flat}
        <p className="mt-2 text-center text-[14px] text-ink/50">
          {webgl ? "끌어서 돌려 보세요. 가로줄 하나가 한 주예요." : "이 기기에서는 평면 달력으로 보여 드려요."}
        </p>
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-white shadow-sm p-5">
        <label htmlFor="per-week" className="flex items-baseline justify-between">
          <span className="text-[17px] font-semibold">주 몇 회 발행</span>
          <span className="text-[22px] font-bold text-point-strong">주 {perWeek}회</span>
        </label>
        <input
          id="per-week"
          type="range"
          min={0}
          max={7}
          step={1}
          value={perWeek}
          onChange={(e) => setPerWeek(Number(e.target.value))}
          className="mt-4 h-8 w-full accent-[#0f172a]"
        />
        <div className="mt-1 flex justify-between text-[13px] text-ink/40">
          <span>0</span>
          <span>7</span>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3" aria-live="polite">
          <div className="rounded-xl bg-point-soft p-4">
            <dt className="text-[14px] text-ink/60">발행횟수 (4주)</dt>
            <dd className="mt-1 text-[26px] font-bold">{posts}회</dd>
          </div>
          <div className="rounded-xl bg-ink/5 p-4">
            <dt className="text-[14px] text-ink/60">빈주수</dt>
            <dd className="mt-1 text-[26px] font-bold">{emptyWeeks}주</dd>
          </div>
        </dl>
      </section>

      <section className="mt-6 flex flex-col gap-6 pb-12">
        <Link href="/interview" className={primaryButton}>
          무료로 써 보기
        </Link>
        <FeedbackBox
          source="simulator"
          label="의견 남기기"
          placeholder="써 보고 싶은 기능이나 궁금한 점"
        />
      </section>
    </>
  );
}
