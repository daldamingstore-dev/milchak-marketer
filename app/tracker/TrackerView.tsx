"use client";

import { useEffect, useState } from "react";
import {
  periodStats,
  readBaseline,
  readLocal,
  saveDay,
  syncFromDb,
  todayKey,
  uploadStreak,
  type Baseline,
  type DbStatus,
  type TrackerData,
} from "@/lib/tracker";
import MonthCalendar from "./MonthCalendar";

// 매일 성장 기록: 오늘(또는 고른 날) 업로드 체크·조회수·문의 수 → 7일/30일 누적, Before vs After, 한 달 캘린더.

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";
const fmt = (n: number) => n.toLocaleString("ko-KR");
const pct = (r: number | null) =>
  r === null ? "–" : `${(r * 100).toFixed(1)}%`;

function dateLabel(key: string) {
  const d = new Date(`${key}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${"일월화수목금토"[d.getUTCDay()]})`;
}

const onlyDigits = (v: string) => v.replace(/\D/g, "").slice(0, 7);

export default function TrackerView() {
  const today = todayKey();
  const [data, setData] = useState<TrackerData>(readLocal);
  const [db, setDb] = useState<DbStatus | "loading">("loading");
  const [baseline] = useState<Baseline>(readBaseline);
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [period, setPeriod] = useState<7 | 30>(7);
  const [form, setForm] = useState(() => toForm(readLocal()[today]));
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");

  function toForm(log: TrackerData[string] | undefined) {
    return {
      uploaded: log?.uploaded ?? false,
      views: log?.views != null ? String(log.views) : "",
      inquiries: log?.inquiries != null ? String(log.inquiries) : "",
    };
  }

  useEffect(() => {
    let alive = true;
    syncFromDb().then((r) => {
      if (!alive) return;
      setData(r.data);
      setDb(r.db);
      setForm(toForm(r.data[today]));
    });
    return () => {
      alive = false;
    };
  }, [today]);

  function pick(d: string) {
    setDate(d);
    setForm(toForm(data[d]));
    setSaving("idle");
  }

  async function save(next = form) {
    setSaving("saving");
    const r = await saveDay(date, {
      uploaded: next.uploaded,
      views: next.views === "" ? null : Number(next.views),
      inquiries: next.inquiries === "" ? null : Number(next.inquiries),
    });
    setData(r.data);
    setDb(r.db);
    setSaving("saved");
  }

  const s = periodStats(data, period);
  const s7 = periodStats(data, 7);
  const s30 = periodStats(data, 30);
  const streak = uploadStreak(data);
  const saved = data[date];

  // Before(진단 때 숫자) vs After(기록)
  const compare: {
    label: string;
    before: number | null;
    after: number;
    unit: string;
    note: string;
  }[] = [
    {
      label: "주간 업로드",
      before: baseline.uploadsWeek,
      after: s7.uploads,
      unit: "회",
      note: "최근 7일",
    },
    {
      label: "30일 조회",
      before: baseline.views30,
      after: s30.views,
      unit: "회",
      note: `기록 ${s30.logged}일`,
    },
    {
      label: "30일 문의",
      before: baseline.inquiries30,
      after: s30.inquiries,
      unit: "건",
      note: `기록 ${s30.logged}일`,
    },
  ];
  const beforeRate =
    baseline.views30 && baseline.inquiries30 !== null
      ? baseline.inquiries30 / baseline.views30
      : null;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-[13px] text-ink/50" role="status">
        {db === "loading"
          ? "기록을 불러오는 중…"
          : db === true
            ? "✓ 계정에 저장되고 있어요(다른 기기에서도 보여요)."
            : db === false
              ? "지금은 이 기기에만 저장돼요. (운영자가 008 SQL을 실행하면 계정에 저장돼요)"
              : "서버에 연결하지 못해 이 기기에 먼저 저장했어요."}
      </p>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* 기록 입력 */}
        <section aria-label="오늘 기록" className={card}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[19px] font-bold">
              {date === today ? "오늘" : dateLabel(date)} 기록
              {date === today && (
                <span className="ml-2 text-[14px] font-semibold text-ink/50">
                  {dateLabel(date)}
                </span>
              )}
            </h2>
            {streak > 0 && (
              <span className="rounded-full bg-mint-soft px-3 py-1 text-[13px] font-semibold text-mint-strong">
                🔥 {streak}일 연속 업로드
              </span>
            )}
          </div>

          <button
            type="button"
            aria-pressed={form.uploaded}
            onClick={() => {
              const next = { ...form, uploaded: !form.uploaded };
              setForm(next);
              void save(next);
            }}
            className={`mt-4 flex h-16 w-full items-center justify-center gap-3 rounded-xl border-2 text-[18px] font-bold transition ${
              form.uploaded
                ? "border-mint bg-mint text-white shadow-[0_0_16px_rgba(16,185,129,0.45)]"
                : "border-dashed border-line bg-bg text-ink/60 hover:border-mint"
            }`}
          >
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full ${form.uploaded ? "bg-white text-mint-strong" : "border-2 border-ink/25"}`}
            >
              {form.uploaded ? "✓" : ""}
            </span>
            {form.uploaded ? "업로드 완료!" : "오늘 글을 올렸다면 눌러 주세요"}
          </button>

          <form
            className="mt-4 grid grid-cols-2 gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            {(
              [
                ["views", "조회수", "회", "프로필·글·지도 조회를 합친 수"],
                ["inquiries", "문의 수", "건", "DM·전화·예약 문의"],
              ] as const
            ).map(([key, label, unit, hint]) => (
              <label key={key} className="flex flex-col gap-1">
                <span className="text-[14px] font-semibold">{label}</span>
                <span className="flex items-center rounded-xl border border-line bg-white px-3 focus-within:border-navy">
                  <input
                    inputMode="numeric"
                    value={form[key]}
                    onChange={(e) => {
                      setForm({ ...form, [key]: onlyDigits(e.target.value) });
                      setSaving("idle");
                    }}
                    placeholder="0"
                    className="h-12 w-full bg-transparent text-[18px] font-semibold outline-none"
                  />
                  <span className="text-[14px] text-ink/50">{unit}</span>
                </span>
                <span className="text-[12px] text-ink/45">{hint}</span>
              </label>
            ))}
            <button
              type="submit"
              disabled={saving === "saving"}
              className="col-span-2 h-12 rounded-xl bg-navy text-[16px] font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving === "saving"
                ? "저장 중…"
                : saving === "saved"
                  ? "저장했어요 ✓"
                  : "숫자 저장"}
            </button>
          </form>
          {saved && (
            <p className="mt-2 text-[12px] text-ink/45">
              저장된 값: 업로드 {saved.uploaded ? "✓" : "–"} · 조회{" "}
              {saved.views ?? "–"} · 문의 {saved.inquiries ?? "–"}
            </p>
          )}
          {date !== today && (
            <button
              type="button"
              onClick={() => pick(today)}
              className="mt-3 text-[14px] font-semibold text-navy underline"
            >
              오늘로 돌아가기
            </button>
          )}
        </section>

        {/* 캘린더 */}
        <section aria-label="한 달 실천 캘린더" className={card}>
          <h2 className="mb-3 text-[19px] font-bold">한 달 실천 캘린더</h2>
          <MonthCalendar
            data={data}
            month={month}
            selected={date}
            onSelect={pick}
            onMonth={setMonth}
          />
        </section>
      </div>

      {/* 누적 통계 */}
      <section aria-label="누적 통계" className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[19px] font-bold">누적 통계</h2>
          <div
            role="tablist"
            aria-label="기간"
            className="flex gap-1 rounded-xl bg-bg p-1"
          >
            {([7, 30] as const).map((p) => (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={period === p}
                onClick={() => setPeriod(p)}
                className={`h-9 rounded-lg px-4 text-[14px] font-semibold ${period === p ? "bg-white shadow-sm" : "text-ink/55"}`}
              >
                최근 {p}일
              </button>
            ))}
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["총 업로드", `${s.uploads}`, "회"],
            ["총 조회", fmt(s.views), "회"],
            ["총 문의", fmt(s.inquiries), "건"],
            ["전환율", pct(s.rate), "문의 ÷ 조회"],
          ].map(([label, value, unit]) => (
            <div
              key={label}
              className="rounded-xl border border-line bg-white p-4 shadow-sm"
            >
              <dt className="text-[13px] font-semibold text-ink/55">{label}</dt>
              <dd className="mt-1 text-[26px] leading-none font-bold tabular-nums">
                {value}
              </dd>
              <dd className="mt-1 text-[12px] text-ink/45">{unit}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[12px] text-ink/45">
          {period}일 중 {s.logged}일 기록했어요. 기록하지 않은 날은 0으로
          셉니다.
        </p>
      </section>

      {/* Before vs After */}
      <section aria-label="Before vs After" className={card}>
        <h2 className="text-[19px] font-bold">Before vs After</h2>
        <p className="mt-1 text-[14px] text-ink/55">
          Before = 진단 때 넣은 숫자 · After = 이곳에 기록한 숫자
        </p>
        <ul className="mt-4 grid gap-3 md:grid-cols-4">
          {compare.map((c) => {
            const diff = c.before === null ? null : c.after - c.before;
            return (
              <li
                key={c.label}
                className="rounded-xl border border-line bg-white p-4 shadow-sm"
              >
                <p className="text-[13px] font-semibold text-ink/55">
                  {c.label}
                </p>
                <p className="mt-2 flex items-baseline gap-2 tabular-nums">
                  <span className="text-[15px] text-ink/45">
                    {c.before === null ? "–" : fmt(c.before)}
                  </span>
                  <span className="text-ink/30">→</span>
                  <span className="text-[24px] font-bold">{fmt(c.after)}</span>
                  <span className="text-[13px] text-ink/50">{c.unit}</span>
                </p>
                <p
                  className={`mt-1 text-[13px] font-semibold ${diff === null ? "text-ink/40" : diff > 0 ? "text-mint-strong" : diff < 0 ? "text-red-700" : "text-ink/50"}`}
                >
                  {diff === null
                    ? "진단 숫자 없음"
                    : diff > 0
                      ? `▲ ${fmt(diff)}`
                      : diff < 0
                        ? `▼ ${fmt(-diff)}`
                        : "변화 없음"}
                  <span className="ml-1 font-normal text-ink/40">
                    · {c.note}
                  </span>
                </p>
              </li>
            );
          })}
          <li className="rounded-xl border border-line bg-white p-4 shadow-sm">
            <p className="text-[13px] font-semibold text-ink/55">전환율</p>
            <p className="mt-2 flex items-baseline gap-2 tabular-nums">
              <span className="text-[15px] text-ink/45">{pct(beforeRate)}</span>
              <span className="text-ink/30">→</span>
              <span className="text-[24px] font-bold">{pct(s30.rate)}</span>
            </p>
            <p className="mt-1 text-[13px] text-ink/40">
              문의 ÷ 조회 · 최근 30일
            </p>
          </li>
        </ul>
        {s30.logged < 30 && (
          <p className="mt-3 text-[12px] text-ink/45">
            30일 숫자는 기록한 날만 더한 값이에요. 기록이 30일 쌓이면 진단 때와
            같은 기준으로 비교돼요.
          </p>
        )}
      </section>
    </div>
  );
}
