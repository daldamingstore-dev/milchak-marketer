"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  WEEKLY_TREND_EMOJI,
  WEEKLY_TREND_LABEL,
  currentWeekKey,
  readWeeklyFeedbacks,
  saveWeeklyFeedback,
} from "@/lib/weeklyFeedback";
import type { WeeklyTrend } from "@/types";

// 기록 탭 — "이번 주 문의·저장·방문 변화 10초 체크"
// 증가/유지/감소 + 잘된 글감 1줄을 저장하면 다음 콘텐츠 추천(/studio → /api/weekly)에 반영됩니다.

const TRENDS: WeeklyTrend[] = ["up", "same", "down"];

const TREND_DESC: Record<WeeklyTrend, string> = {
  up: "문의·저장·방문이 늘었어요",
  same: "비슷하게 유지됐어요",
  down: "줄었어요",
};

function weekLabel(weekOf: string): string {
  if (!weekOf) return "";
  const d = new Date(`${weekOf}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return weekOf;
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 주`;
}

export default function WeeklyFeedbackForm() {
  const [weekOf, setWeekOf] = useState("");
  const [trend, setTrend] = useState<WeeklyTrend | "">("");
  const [bestTopic, setBestTopic] = useState("");
  const [savedAt, setSavedAt] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const wk = currentWeekKey();
    const cur = readWeeklyFeedbacks()[wk];
    Promise.resolve().then(() => {
      setWeekOf(wk);
      if (cur) {
        setTrend(cur.trend);
        setBestTopic(cur.bestTopic);
        setSavedAt(cur.savedAt);
      }
    });
  }, []);

  function submit() {
    if (!trend || !weekOf) {
      setError("증가·유지·감소 중 하나를 먼저 골라 주세요.");
      return;
    }
    setError("");
    const fb = saveWeeklyFeedback({ weekOf, trend, bestTopic });
    setSavedAt(fb.savedAt);
  }

  return (
    <section
      aria-label="이번 주 문의·저장·방문 변화 10초 체크"
      className="rounded-2xl border border-mint/45 bg-mint-soft p-5 shadow-sm lg:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[18px] leading-snug font-extrabold text-ink">
          📈 이번 주 문의·저장·방문 변화 10초 체크
        </h2>
        <span className="text-[12px] font-semibold text-mint-strong">
          {weekLabel(weekOf)} · 다음 글감 추천에 반영
        </span>
      </div>
      <p className="mt-1 text-[13px] leading-relaxed text-ink/65">
        이번 주 반응이 어땠나요? 고르고 잘된 글감 한 줄만 적으면, 다음 주 콘텐츠 추천이 그
        방향에 맞춰 바뀌어요.
      </p>

      <div
        role="radiogroup"
        aria-label="문의·저장·방문 변화"
        className="mt-3 grid grid-cols-3 gap-2"
      >
        {TRENDS.map((t) => {
          const on = trend === t;
          return (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setTrend(t);
                setError("");
              }}
              className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition ${
                on
                  ? "border-navy bg-navy text-white shadow-sm"
                  : "border-line bg-white text-ink/70 hover:bg-slate-50"
              }`}
            >
              <span className="text-[16px] leading-none" aria-hidden>
                {WEEKLY_TREND_EMOJI[t]}
              </span>
              <span className="mt-1 text-[14px] leading-none font-bold">
                {WEEKLY_TREND_LABEL[t]}
              </span>
            </button>
          );
        })}
      </div>
      {trend && (
        <p className="mt-1.5 text-[12px] font-semibold text-mint-strong">
          {TREND_DESC[trend]}
        </p>
      )}

      <label htmlFor="weekly-best-topic" className="mt-3 block">
        <span className="mb-1 block text-[13px] font-bold text-ink/75">
          잘된 글감 1줄 <span className="font-normal text-ink/45">(선택)</span>
        </span>
        <input
          id="weekly-best-topic"
          type="text"
          value={bestTopic}
          maxLength={80}
          placeholder="예) 아침 3분 픽업 소금빵 안내 → 저장 12번"
          onChange={(e) => {
            setBestTopic(e.target.value);
            setSavedAt("");
          }}
          className="h-12 w-full rounded-xl border border-line bg-white px-3 text-[15px] focus:border-navy focus:outline-none"
        />
      </label>

      {error && (
        <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-[12.5px] font-semibold text-red-700">
          {error}
        </p>
      )}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={submit}
          className="h-12 flex-1 rounded-xl bg-navy text-[15px] font-bold text-white shadow-sm hover:bg-slate-800"
        >
          {savedAt ? "이번 주 체크 수정 저장" : "이번 주 체크 저장"}
        </button>
        <Link
          href="/studio"
          className="flex h-12 flex-1 items-center justify-center rounded-xl border border-line bg-white text-[14px] font-semibold text-ink shadow-sm hover:bg-slate-50"
        >
          다음 글감 추천 받기 →
        </Link>
      </div>
      {savedAt && (
        <p role="status" className="mt-2 rounded-xl bg-white/80 px-3 py-2 text-[12.5px] leading-relaxed font-semibold text-mint-strong">
          ✓ 저장됐어요. 다음 콘텐츠 추천(콘텐츠 스튜디오)에 이번 주 성과가 반영돼요.
        </p>
      )}
    </section>
  );
}
