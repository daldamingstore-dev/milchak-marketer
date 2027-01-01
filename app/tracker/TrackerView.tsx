"use client";

import { useEffect, useState } from "react";
import {
  BeforeAfter,
  CHANNEL_COLORS,
  ChannelBars,
  DailyChart,
  RateDonut,
} from "@/components/Charts";
import PhotoButton from "@/components/PhotoButton";
import MetricsCaptureCard from "@/components/MetricsCaptureCard";
import WeeklyFeedbackForm from "@/components/WeeklyFeedbackForm";
import WeeklyAiFeedbackCard from "@/components/WeeklyAiFeedbackCard";
import {
  CHANNEL_KEYS,
  CHANNEL_LABELS,
  type ChannelKey,
  type ChannelViews,
} from "@/lib/channels";
import { readCaptureFile } from "@/lib/photo";
import {
  addDays,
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

  // 캡처 읽기
  const [reading, setReading] = useState(false);
  const [captureNote, setCaptureNote] = useState("");
  const [captured, setCaptured] = useState<Partial<Record<ChannelKey, number>>>(
    {},
  );

  function toForm(log: TrackerData[string] | undefined) {
    const channels: Partial<Record<ChannelKey, string>> = {};
    for (const k of CHANNEL_KEYS) {
      if (log?.channels && k in log.channels)
        channels[k] = log.channels[k]?.toString() ?? "";
    }
    return {
      uploaded: log?.uploaded ?? false,
      views: log?.views != null ? String(log.views) : "",
      inquiries: log?.inquiries != null ? String(log.inquiries) : "",
      channels,
    };
  }

  /** 채널별 조회수를 하나라도 적었으면 합계가 조회수가 됩니다. */
  function withTotal(next: ReturnType<typeof toForm>) {
    const nums = Object.values(next.channels).filter((v) => v !== "");
    return nums.length
      ? { ...next, views: String(nums.reduce((a, v) => a + Number(v), 0)) }
      : next;
  }

  function toggleChannel(k: ChannelKey) {
    const channels = { ...form.channels };
    if (k in channels) delete channels[k];
    else channels[k] = "";
    const hadNumbers = Object.values(form.channels).some((v) => v !== "");
    const next = withTotal({
      ...form,
      channels,
      uploaded: form.uploaded || !(k in form.channels),
    });
    if (hadNumbers && !Object.values(channels).some((v) => v !== ""))
      next.views = "";
    setForm(next);
    setSaving("idle");
  }

  async function readCapturePhoto(file: File) {
    setReading(true);
    setCaptureNote("");
    const r = await readCaptureFile<{
      channel: ChannelKey | null;
      views: number | null;
      inquiries: number | null;
      period: string;
    }>("stats", file);
    setReading(false);
    if (!r.ok) {
      setCaptureNote(r.message);
      return;
    }
    const { channel, views, inquiries, period } = r.reading;
    if (views === null && inquiries === null) {
      setCaptureNote(
        "캡처에서 조회수·문의 수를 찾지 못했어요. 직접 적어 주세요.",
      );
      return;
    }
    const inq = { ...captured };
    if (channel && inquiries !== null) inq[channel] = inquiries;
    setCaptured(inq);
    setForm((f) => {
      const next = { ...f, channels: { ...f.channels } };
      if (channel && views !== null) next.channels[channel] = String(views);
      else if (views !== null) next.views = String(views);
      if (inquiries !== null) {
        next.inquiries = String(
          channel ? Object.values(inq).reduce((a, b) => a + b, 0) : inquiries,
        );
      }
      return withTotal(next);
    });
    setSaving("idle");
    setCaptureNote(
      `${channel ? CHANNEL_LABELS[channel] : "채널 모름"}: 조회 ${views ?? "–"} · 문의 ${inquiries ?? "–"}${period ? ` (캡처 기간: ${period} — 하루치가 맞는지 확인해 주세요)` : ""}. 확인한 뒤 [숫자 저장]을 눌러 주세요.`,
    );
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
    setCaptured({});
    setCaptureNote("");
    setSaving("idle");
  }

  async function save(next = form) {
    setSaving("saving");
    const channels: ChannelViews = {};
    for (const k of CHANNEL_KEYS) {
      const v = next.channels[k];
      if (v !== undefined) channels[k] = v === "" ? null : Number(v);
    }
    const r = await saveDay(date, {
      channels,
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

      {/* 📸 캡처 1장 → 숫자 자동 읽기 · Before → After · 작은 성공 배지 (2027-01-01) */}
      <MetricsCaptureCard />

      {/* 이번 주 문의·저장·방문 변화 10초 체크 — 다음 콘텐츠 추천에 반영 */}
      <WeeklyFeedbackForm />

      {/* 🤖 주간 AI 성과 피드백 리포트 · 캡처 수치·매트릭스 체크·진단을 모아 주간 요약·다음 행동 */}
      <WeeklyAiFeedbackCard />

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
                ? "border-mint bg-mint text-night shadow-[0_0_16px_rgba(242,166,190,0.45)]"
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

          <fieldset className="mt-4">
            <legend className="text-[14px] font-semibold">
              올린 채널과 채널별 조회수
            </legend>
            <ul className="mt-2 flex flex-col gap-2">
              {CHANNEL_KEYS.map((k) => {
                const on = k in form.channels;
                return (
                  <li key={k} className="flex min-h-11 items-center gap-3">
                    <label className="flex flex-1 cursor-pointer items-center gap-2 text-[14px] font-semibold">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => toggleChannel(k)}
                        className="h-5 w-5 accent-[#10b981]"
                      />
                      <i
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: CHANNEL_COLORS[k] }}
                      />
                      {CHANNEL_LABELS[k]}
                    </label>
                    {on && (
                      <span className="flex w-36 items-center rounded-lg border border-line bg-white px-2 focus-within:border-navy">
                        <input
                          inputMode="numeric"
                          aria-label={`${CHANNEL_LABELS[k]} 조회수`}
                          value={form.channels[k]}
                          placeholder="조회수"
                          onChange={(e) => {
                            setForm(
                              withTotal({
                                ...form,
                                channels: {
                                  ...form.channels,
                                  [k]: onlyDigits(e.target.value),
                                },
                              }),
                            );
                            setSaving("idle");
                          }}
                          className="h-10 w-full bg-transparent text-right text-[15px] font-semibold outline-none"
                        />
                        <span className="pl-1 text-[13px] text-ink/50">회</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </fieldset>
          <div className="mt-3">
            <PhotoButton
              label="통계 캡처 사진 올리기"
              onPick={readCapturePhoto}
              busy={reading}
              className="w-full"
            />
            <p className="mt-1 text-[12px] text-ink/45">
              인스타·블로그·플레이스 통계 화면을 올리면 AI가 채널·조회수·문의
              수를 읽어 채워요. 고객 이름이 보이는 화면은 가려 주세요.
            </p>
            {captureNote && (
              <p
                role="status"
                className="mt-2 rounded-lg bg-mint-soft px-3 py-2 text-[13px]"
              >
                {captureNote}
              </p>
            )}
          </div>

          <form
            className="mt-4 grid grid-cols-2 gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            {(
              [
                ["views", "총 조회수", "회", "채널별로 적으면 자동 합계"],
                ["inquiries", "문의 수", "건", "DM·전화·예약 문의"],
              ] as const
            ).map(([key, label, unit, hint]) => (
              <label key={key} className="flex flex-col gap-1">
                <span className="text-[14px] font-semibold">{label}</span>
                <span className="flex items-center rounded-xl border border-line bg-white px-3 focus-within:border-navy">
                  <input
                    inputMode="numeric"
                    value={form[key]}
                    readOnly={
                      key === "views" &&
                      Object.values(form.channels).some((v) => v !== "")
                    }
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
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <DailyChart data={data} end={today} days={period} metric="views" />
          <DailyChart
            data={data}
            end={today}
            days={period}
            metric="inquiries"
          />
        </div>
        <div className="mt-6 grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <ChannelBars data={data} end={today} days={period} />
          <RateDonut
            label="최근 30일 업로드 달성률"
            done={
              Array.from(
                { length: 30 },
                (_, i) => data[addDays(today, -i)]?.uploaded,
              ).filter(Boolean).length
            }
            goal={30}
          />
        </div>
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
        <div className="mt-5">
          <BeforeAfter
            rows={compare.map((c) => ({
              label: c.label,
              before: c.before,
              after: c.after,
              unit: c.unit,
            }))}
          />
        </div>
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
