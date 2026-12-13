"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DailyChart } from "@/components/Charts";
import {
  addDays,
  periodStats,
  readLocal,
  syncFromDb,
  todayKey,
  type TrackerData,
} from "@/lib/tracker";

// 운영 리포트: 오늘 / 최근 1주일 / 최근 한 달의 업로드·조회·문의·전환율과 직전 같은 기간 비교, 추이 그래프.
// 숫자는 '매일 성장 기록'에 적은 값만 씁니다(추정 없음).

const PERIODS = [
  { days: 1, label: "오늘", prev: "어제" },
  { days: 7, label: "최근 1주일", prev: "그 전 7일" },
  { days: 30, label: "최근 한 달", prev: "그 전 30일" },
] as const;

const fmt = (n: number) => n.toLocaleString("ko-KR");

function diffText(now: number, before: number, unit: string) {
  const d = Math.round((now - before) * 10) / 10;
  return d === 0
    ? "변화 없음"
    : d > 0
      ? `▲ ${fmt(d)}${unit}`
      : `▼ ${fmt(-d)}${unit}`;
}

export default function ReportPanel() {
  const [data, setData] = useState<TrackerData>({});
  const [days, setDays] = useState<1 | 7 | 30>(7);

  useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => {
      if (alive) setData(readLocal());
    });
    syncFromDb().then((r) => {
      if (alive) setData(r.data);
    });
    return () => {
      alive = false;
    };
  }, []);

  const today = todayKey();
  const period = PERIODS.find((p) => p.days === days)!;
  const now = periodStats(data, days, today);
  const before = periodStats(data, days, addDays(today, -days));
  const pct = (r: number | null) =>
    r === null ? "–" : `${(r * 100).toFixed(1)}%`;
  const cards = [
    {
      label: "업로드",
      value: `${now.uploads}회`,
      diff: diffText(now.uploads, before.uploads, "회"),
    },
    {
      label: "총 조회수",
      value: `${fmt(now.views)}회`,
      diff: diffText(now.views, before.views, "회"),
    },
    {
      label: "문의 수",
      value: `${fmt(now.inquiries)}건`,
      diff: diffText(now.inquiries, before.inquiries, "건"),
    },
    {
      label: "전환율(문의÷조회)",
      value: pct(now.rate),
      diff:
        now.rate === null || before.rate === null
          ? "비교 기록 없음"
          : diffText(now.rate * 100, before.rate * 100, "%p"),
    },
  ];

  return (
    <section
      aria-labelledby="report"
      className="rounded-2xl border border-line bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="report" className="text-[18px] font-bold">
          운영 리포트
        </h2>
        <div
          role="tablist"
          aria-label="기간"
          className="flex gap-1 rounded-xl bg-bg p-1"
        >
          {PERIODS.map((p) => (
            <button
              key={p.days}
              type="button"
              role="tab"
              aria-selected={days === p.days}
              onClick={() => setDays(p.days)}
              className={`h-9 rounded-lg px-4 text-[14px] font-semibold ${days === p.days ? "bg-white shadow-sm" : "text-ink/55"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-line p-4">
            <dt className="text-[13px] font-semibold text-ink/55">{c.label}</dt>
            <dd className="mt-1 text-[24px] leading-tight font-bold tabular-nums">
              {c.value}
            </dd>
            <dd className="mt-1 text-[12px] text-ink/50">
              {period.prev} 대비 {c.diff}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <DailyChart
          data={data}
          end={today}
          days={days === 1 ? 7 : days}
          metric="views"
        />
        <DailyChart
          data={data}
          end={today}
          days={days === 1 ? 7 : days}
          metric="inquiries"
        />
      </div>
      <p className="mt-3 text-[12px] text-ink/45">
        {days === 1
          ? "그래프는 최근 7일 흐름이에요. "
          : `${days}일 중 ${now.logged}일 기록 · `}
        <Link href="/tracker" className="font-semibold text-navy underline">
          기록하러 가기
        </Link>
      </p>
    </section>
  );
}
