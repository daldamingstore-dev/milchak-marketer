"use client";

import { addDays, todayKey, type TrackerData } from "@/lib/tracker";

// 한 달 실천 캘린더: 업로드한 날은 민트 불, 기록만 한 날은 회색 점.

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export default function MonthCalendar({
  data,
  month,
  selected,
  onSelect,
  onMonth,
}: {
  data: TrackerData;
  /** YYYY-MM */
  month: string;
  selected: string;
  onSelect: (date: string) => void;
  onMonth: (month: string) => void;
}) {
  const today = todayKey();
  const first = `${month}-01`;
  const firstDow = new Date(`${first}T00:00:00Z`).getUTCDay();
  const daysInMonth = new Date(
    Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0),
  ).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i)),
  ];
  const done = cells.filter((d) => d && data[d]?.uploaded).length;
  const shift = (n: number) => {
    const d = new Date(
      Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1),
    );
    onMonth(d.toISOString().slice(0, 7));
  };
  const isCurrent = month >= today.slice(0, 7);

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => shift(-1)}
          aria-label="이전 달"
          className="h-9 w-9 rounded-lg border border-line bg-white text-ink/60 hover:bg-bg"
        >
          ‹
        </button>
        <p className="text-[15px] font-bold">
          {Number(month.slice(0, 4))}년 {Number(month.slice(5, 7))}월
          <span className="ml-2 text-[13px] font-semibold text-mint-strong">
            업로드 {done}일
          </span>
        </p>
        <button
          type="button"
          onClick={() => shift(1)}
          disabled={isCurrent}
          aria-label="다음 달"
          className="h-9 w-9 rounded-lg border border-line bg-white text-ink/60 hover:bg-bg disabled:opacity-30"
        >
          ›
        </button>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="text-[12px] font-semibold text-ink/40">
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`b${i}`} />;
          const log = data[d];
          const future = d > today;
          const lit = log?.uploaded;
          return (
            <button
              key={d}
              type="button"
              disabled={future}
              onClick={() => onSelect(d)}
              aria-pressed={selected === d}
              aria-label={`${Number(d.slice(8))}일${lit ? " 업로드 완료" : log ? " 기록 있음" : ""}`}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-lg text-[13px] font-semibold disabled:opacity-30 ${
                lit
                  ? "bg-mint text-night shadow-[0_0_10px_rgba(242,166,190,0.55)]"
                  : "bg-bg text-ink/70 hover:bg-line"
              } ${selected === d ? "ring-2 ring-navy ring-offset-1" : ""} ${d === today && !lit ? "border border-navy" : ""}`}
            >
              {Number(d.slice(8))}
              {log && !lit && (
                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-ink/40" />
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2 flex items-center gap-3 text-[12px] text-ink/50">
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-mint" /> 업로드한 날
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1 w-1 rounded-full bg-ink/40" /> 숫자만 기록
        </span>
        <span>날짜를 누르면 그날 기록을 고칠 수 있어요</span>
      </p>
    </div>
  );
}
