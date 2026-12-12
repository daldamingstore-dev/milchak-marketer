"use client";

import { useEffect, useState } from "react";
import { authHeader } from "@/lib/supabase/client";

// 이번 주(월~일) 발행 달력. 칸마다 발행한 글(민트)과 예정 글(테두리)을 점으로 보여 줍니다.

const LABELS = ["월", "화", "수", "목", "금", "토", "일"];

interface Day {
  date: string;
  published: number;
  planned: number;
}

function emptyWeek(): { days: Day[]; today: string } {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  const base = new Date(`${today}T00:00:00Z`);
  const off = (base.getUTCDay() + 6) % 7;
  const days = LABELS.map((_, i) => {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() - off + i);
    return { date: d.toISOString().slice(0, 10), published: 0, planned: 0 };
  });
  return { days, today };
}

function Dots({ n, filled }: { n: number; filled: boolean }) {
  const shown = Math.min(n, 3);
  return (
    <>
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          className={`h-2 w-2 rounded-full ${filled ? "bg-mint" : "border border-ink/30 bg-white"}`}
        />
      ))}
    </>
  );
}

export default function WeekCalendar() {
  const [week, setWeek] = useState<{ days: Day[]; today: string } | null>(null);

  useEffect(() => {
    let alive = true;
    authHeader()
      .then((headers) => fetch("/api/dashboard/week", { headers, cache: "no-store" }))
      .then((res) => res.json() as Promise<{ days?: Day[]; today?: string }>)
      .then((d) => {
        if (!alive) return;
        if (Array.isArray(d.days) && d.days.length === 7 && typeof d.today === "string") {
          setWeek({ days: d.days, today: d.today });
        } else setWeek(emptyWeek());
      })
      .catch(() => {
        if (alive) setWeek(emptyWeek());
      });
    return () => {
      alive = false;
    };
  }, []);

  const { days, today } = week ?? emptyWeek();
  const published = days.reduce((s, d) => s + d.published, 0);
  const planned = days.reduce((s, d) => s + d.planned, 0);

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h3 className="text-[15px] font-bold">이번 주 발행 캘린더</h3>
        <p className="text-[13px] text-ink/55">
          발행 <b className="text-ink">{published}</b> · 예정 <b className="text-ink">{planned}</b>
        </p>
      </div>
      <ol className="mt-3 grid grid-cols-7 gap-1.5">
        {days.map((d, i) => {
          const isToday = d.date === today;
          return (
            <li
              key={d.date}
              aria-label={`${LABELS[i]}요일 ${d.date}: 발행 ${d.published}건, 예정 ${d.planned}건`}
              className={`flex min-h-[72px] flex-col items-center gap-1 rounded-xl border px-1 py-2 ${
                isToday ? "border-navy bg-white" : "border-line bg-bg"
              }`}
            >
              <span className={`text-[12px] ${isToday ? "font-bold text-navy" : "text-ink/50"}`}>{LABELS[i]}</span>
              <span className={`text-[14px] font-semibold ${isToday ? "text-navy" : "text-ink/70"}`}>
                {Number(d.date.slice(8, 10))}
              </span>
              <span className="mt-auto flex flex-wrap justify-center gap-0.5">
                <Dots n={d.published} filled />
                <Dots n={d.planned} filled={false} />
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 flex gap-3 text-[12px] text-ink/50">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-mint" />
          발행
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full border border-ink/30 bg-white" />
          예정
        </span>
      </p>
    </div>
  );
}
