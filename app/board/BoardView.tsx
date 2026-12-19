"use client";

import { useEffect, useRef, useState } from "react";
import CopyButton from "@/components/CopyButton";
import {
  BOARD_CHANNELS,
  DAY_LABELS,
  addDaysKey,
  buildReviewPromo,
  channelWeekCount,
  dayLabel,
  emptyBoardState,
  normalizeBoardState,
  seoulToday,
  weekDays,
  weekRangeLabel,
  weekStartOf,
  type BoardDbStatus,
} from "@/lib/board";
import { STORAGE_KEYS } from "@/lib/brand";
import { normalizeBrand } from "@/lib/questions";
import { authHeader } from "@/lib/supabase/client";
import type {
  BoardChannelKey,
  BoardReview,
  BoardState,
  BoardWeekNumbers,
} from "@/types";

// 실행 보드: ① 이번 주 콘텐츠 발행 체크 ② 주간 문의·매출 트래킹 ③ 고객 후기 모음/홍보문구 변환.
// 이 기기에 먼저 저장하고, /api/board(DB)가 연결되면 계정에도 함께 저장합니다.

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";
const inputClass =
  "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[16px] focus:border-navy focus:outline-none focus:ring-2 focus:ring-mint/30";

const EMPTY_WEEK: BoardWeekNumbers = { inquiries: null, sales: null, memo: "" };

function readLocal(): BoardState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.board);
    return raw ? normalizeBoardState(JSON.parse(raw)) : emptyBoardState();
  } catch {
    return emptyBoardState();
  }
}

function brandFromDraft(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    if (!raw) return "";
    return normalizeBrand(JSON.parse(raw)).name;
  } catch {
    return "";
  }
}

function MiniBars({
  title,
  values,
  format,
  color,
}: {
  title: string;
  values: { label: string; value: number | null; current: boolean }[];
  format: (n: number) => string;
  color: string;
}) {
  const W = 320;
  const H = 148;
  const TOP = 26;
  const BOTTOM = 26;
  const LEFT = 4;
  const plotH = H - TOP - BOTTOM;
  const plotW = W - LEFT * 2;
  const slot = plotW / values.length;
  const barW = Math.min(30, slot * 0.56);
  const max = Math.max(1, ...values.map((v) => v.value ?? 0));
  const base = H - BOTTOM;
  const aria = values
    .map((v) => `${v.label} ${v.value === null ? "기록 없음" : format(v.value)}`)
    .join(", ");
  return (
    <figure>
      <figcaption className="text-[14px] font-bold">{title}</figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 w-full"
        role="img"
        aria-label={`${title} 최근 6주 막대그래프: ${aria}`}
      >
        {[0, 0.5, 1].map((r) => (
          <line
            key={r}
            x1={LEFT}
            x2={W - LEFT}
            y1={TOP + plotH * (1 - r)}
            y2={TOP + plotH * (1 - r)}
            stroke="#e5e7eb"
            strokeWidth="1"
          />
        ))}
        {values.map((v, i) => {
          const cx = LEFT + slot * i + slot / 2;
          const val = v.value ?? 0;
          const bh = v.value === null ? 0 : Math.max(2, plotH * (val / max));
          return (
            <g key={v.label}>
              {v.value !== null && (
                <>
                  <rect
                    x={cx - barW / 2}
                    y={base - bh}
                    width={barW}
                    height={bh}
                    rx={4}
                    fill={v.current ? color : "#cbd5e1"}
                  />
                  <text
                    x={cx}
                    y={Math.max(12, base - bh - 5)}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={v.current ? "700" : "500"}
                    fill={v.current ? "#0f172a" : "#64748b"}
                  >
                    {format(v.value)}
                  </text>
                </>
              )}
              {v.value === null && (
                <text
                  x={cx}
                  y={base - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#94a3b8"
                >
                  –
                </text>
              )}
              <text
                x={cx}
                y={H - 8}
                textAnchor="middle"
                fontSize="11"
                fontWeight={v.current ? "700" : "500"}
                fill={v.current ? "#0f172a" : "#64748b"}
              >
                {v.label}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function StarPicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label="별점 (선택)">
      {[1, 2, 3, 4, 5].map((n) => {
        const on = value !== null && n <= value;
        return (
          <button
            key={n}
            type="button"
            aria-label={`별점 ${n}점`}
            aria-pressed={value === n}
            onClick={() => onChange(value === n ? null : n)}
            className={`h-10 w-10 rounded-lg border text-[20px] leading-none ${
              on
                ? "border-amber-300 bg-amber-50 text-amber-500"
                : "border-line bg-white text-ink/25"
            }`}
          >
            ★
          </button>
        );
      })}
      {value !== null && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="ml-1 h-10 rounded-lg px-2 text-[13px] text-ink/55 underline"
        >
          별점 지우기
        </button>
      )}
    </div>
  );
}

export default function BoardView() {
  const today = seoulToday();
  const thisMonday = weekStartOf(today);
  const [weekStart, setWeekStart] = useState(thisMonday);
  const [state, setState] = useState<BoardState>(emptyBoardState);
  const [loaded, setLoaded] = useState(false);
  const [db, setDb] = useState<BoardDbStatus | "loading">("loading");
  const [brandName, setBrandName] = useState("");
  // 후기 입력
  const [reviewText, setReviewText] = useState("");
  const [reviewCustomer, setReviewCustomer] = useState("");
  const [reviewService, setReviewService] = useState("");
  const [reviewRating, setReviewRating] = useState<number | null>(5);
  const [reviewError, setReviewError] = useState("");
  const [openPromoId, setOpenPromoId] = useState<string | null>(null);
  const hydratedRef = useRef(false);

  useEffect(() => {
    let alive = true;
    const local = readLocal();
    Promise.resolve().then(() => {
      if (!alive) return;
      setBrandName(brandFromDraft());
      setState(local);
      setLoaded(true);
    });
    (async () => {
      try {
        const res = await fetch("/api/board", {
          headers: await authHeader(),
          cache: "no-store",
        });
        const d = (await res.json()) as {
          ok?: boolean;
          db?: boolean;
          state?: unknown;
        };
        if (!alive) return;
        if (d.ok && d.state) {
          const remote = normalizeBoardState(d.state);
          if (remote.updatedAt && remote.updatedAt > (local.updatedAt || "")) {
            setState(remote);
          }
          setDb(true);
        } else {
          setDb(d.db === false ? false : null);
        }
      } catch {
        if (alive) setDb(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // 바뀐 내용은 이 기기에 바로, 계정에는 조금 뒤에 저장합니다.
  useEffect(() => {
    if (!loaded) return;
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEYS.board, JSON.stringify(state));
    } catch {
      // 저장 공간이 없어도 화면은 그대로
    }
    const id = setTimeout(async () => {
      try {
        const res = await fetch("/api/board", {
          method: "POST",
          headers: { "content-type": "application/json", ...(await authHeader()) },
          body: JSON.stringify({ state }),
          signal: AbortSignal.timeout(8_000),
        });
        const d = (await res.json()) as { ok?: boolean; db?: boolean };
        setDb(d.ok ? true : d.db === false ? false : null);
      } catch {
        setDb(null);
      }
    }, 700);
    return () => clearTimeout(id);
  }, [state, loaded]);

  function mutate(fn: (prev: BoardState) => BoardState) {
    setState((prev) => {
      const next = normalizeBoardState(fn(prev));
      next.updatedAt = new Date().toISOString();
      return next;
    });
  }

  function toggleCheck(dateKey: string, channel: BoardChannelKey) {
    mutate((prev) => {
      const cur = prev.checks[dateKey] ?? [];
      const has = cur.includes(channel);
      const nextList = has
        ? cur.filter((c) => c !== channel)
        : [...cur, channel];
      const checks = { ...prev.checks };
      if (nextList.length) checks[dateKey] = nextList;
      else delete checks[dateKey];
      return { ...prev, checks };
    });
  }

  function patchWeek(patch: Partial<BoardWeekNumbers>) {
    mutate((prev) => ({
      ...prev,
      weeks: {
        ...prev.weeks,
        [weekStart]: { ...(prev.weeks[weekStart] ?? EMPTY_WEEK), ...patch },
      },
    }));
  }

  function addReview() {
    const text = reviewText.trim();
    if (text.length < 2) {
      setReviewError("후기 내용을 2자 이상 적어 주세요.");
      return;
    }
    setReviewError("");
    const review: BoardReview = {
      id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      customer: reviewCustomer.trim().slice(0, 30),
      service: reviewService.trim().slice(0, 40),
      rating: reviewRating,
      text: text.slice(0, 500),
      createdAt: new Date().toISOString(),
    };
    mutate((prev) => ({ ...prev, reviews: [review, ...prev.reviews].slice(0, 100) }));
    setReviewText("");
    setReviewCustomer("");
    setReviewService("");
    setReviewRating(5);
  }

  function removeReview(id: string) {
    if (typeof window !== "undefined" && !window.confirm("이 후기를 지울까요?"))
      return;
    mutate((prev) => ({
      ...prev,
      reviews: prev.reviews.filter((r) => r.id !== id),
    }));
    if (openPromoId === id) setOpenPromoId(null);
  }

  const days = weekDays(weekStart);
  const weekNumbers = state.weeks[weekStart] ?? EMPTY_WEEK;
  const prevNumbers = state.weeks[addDaysKey(weekStart, -7)] ?? EMPTY_WEEK;
  const uploadTotal = days.reduce(
    (sum, d) => sum + (state.checks[d]?.length ?? 0),
    0,
  );
  const prevUpload = weekDays(addDaysKey(weekStart, -7)).reduce(
    (sum, d) => sum + (state.checks[d]?.length ?? 0),
    0,
  );
  const sixWeeks = Array.from({ length: 6 }, (_, i) =>
    addDaysKey(thisMonday, -7 * (5 - i)),
  );

  const diffText = (cur: number | null, prev: number | null, unit: string) => {
    if (cur === null || prev === null) return null;
    const d = cur - prev;
    if (d === 0) return `지난주와 같음`;
    return `지난주 대비 ${d > 0 ? "+" : ""}${d.toLocaleString("ko-KR")}${unit}`;
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 주간 이동 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white px-3 py-2.5 shadow-sm">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWeekStart((w) => addDaysKey(w, -7))}
            aria-label="이전 주"
            className="h-10 w-10 rounded-xl border border-line bg-white text-[18px] font-bold"
          >
            ‹
          </button>
          <span className="px-2 text-[16px] font-bold">
            {weekRangeLabel(weekStart)}
          </span>
          <button
            type="button"
            onClick={() => setWeekStart((w) => addDaysKey(w, 7))}
            aria-label="다음 주"
            className="h-10 w-10 rounded-xl border border-line bg-white text-[18px] font-bold"
          >
            ›
          </button>
        </div>
        <div className="flex items-center gap-2">
          {weekStart !== thisMonday && (
            <button
              type="button"
              onClick={() => setWeekStart(thisMonday)}
              className="h-10 rounded-xl bg-mint-soft px-3 text-[13px] font-bold text-mint-strong"
            >
              이번 주로
            </button>
          )}
          <span className="text-[12px] text-ink/50">
            {db === "loading"
              ? "불러오는 중…"
              : db === true
                ? "계정에 저장됨 ✓"
                : db === false
                  ? "이 기기에만 저장 중"
                  : "이 기기에 저장됨"}
          </span>
        </div>
      </div>

      {/* ① 콘텐츠 발행 상태 체크 */}
      <section className={card}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-bold">① 콘텐츠 발행 상태 체크</h2>
          <span className="text-[13px] text-ink/55">
            올린 칸을 누르면 체크돼요 · 이번 주{" "}
            <b className="text-[15px] text-ink">{uploadTotal}개</b>
          </span>
        </div>
        <p className="mt-1 text-[13px] text-ink/55">
          날짜 × 채널 칸을 눌러 그날 올린 콘텐츠를 체크하세요. 채널 하나에 하루
          한 칸이에요.
        </p>

        <div className="mt-4 overflow-x-auto pb-1">
          <div className="min-w-[330px]">
            <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] gap-1">
              <span />
              {days.map((d, i) => {
                const isToday = d === today;
                return (
                  <span
                    key={d}
                    className={`text-center text-[11px] leading-tight ${isToday ? "font-bold text-mint-strong" : "text-ink/55"}`}
                  >
                    <span className="block">{DAY_LABELS[i]}</span>
                    <span className="block tabular-nums">{dayLabel(d)}</span>
                  </span>
                );
              })}
            </div>
            {BOARD_CHANNELS.map((ch) => (
              <div
                key={ch.key}
                className="mt-1 grid grid-cols-[64px_repeat(7,minmax(0,1fr))] items-center gap-1"
              >
                <span className="flex items-center gap-1 text-[12px] leading-tight font-semibold text-ink/75">
                  <span aria-hidden>{ch.emoji}</span>
                  <span className="truncate">{ch.short}</span>
                </span>
                {days.map((d) => {
                  const on = (state.checks[d] ?? []).includes(ch.key);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={on}
                      aria-label={`${dayLabel(d)} ${ch.label} ${on ? "체크 해제" : "발행 체크"}`}
                      onClick={() => toggleCheck(d, ch.key)}
                      className={`h-9 rounded-lg border text-[14px] font-bold transition-colors ${
                        on
                          ? "border-mint bg-mint text-white"
                          : "border-line bg-bg text-transparent hover:border-ink/25"
                      }`}
                    >
                      ✓
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {BOARD_CHANNELS.map((ch) => (
            <span
              key={ch.key}
              className="rounded-full border border-line bg-bg px-2.5 py-1 text-[12px] font-semibold text-ink/70"
            >
              {ch.emoji} {ch.short}{" "}
              <b className="text-ink">{channelWeekCount(state, weekStart, ch.key)}</b>
            </span>
          ))}
        </div>
        <p className="mt-2 text-[13px] text-ink/55">
          지난주 체크 {prevUpload}개 · 이번 주 {uploadTotal}개
          {uploadTotal >= 3
            ? " · 주 3개 목표 달성! 👏"
            : uploadTotal > 0
              ? ` · 주 3개까지 ${3 - uploadTotal}개 남았어요`
              : " · 이번 주 첫 발행을 체크해 보세요"}
        </p>
      </section>

      {/* ② 주간 문의 · 매출 트래킹 */}
      <section className={card}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-bold">② 주간 문의 · 매출 트래킹</h2>
          <span className="text-[13px] text-ink/55">
            {weekRangeLabel(weekStart)} 기준
          </span>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label htmlFor="board-inquiries" className="block">
            <span className="mb-1.5 block text-[15px] font-semibold">
              이번 주 온라인 문의·예약
            </span>
            <span className="flex items-center gap-2">
              <input
                id="board-inquiries"
                type="text"
                inputMode="numeric"
                value={weekNumbers.inquiries ?? ""}
                placeholder="예) 5"
                onChange={(e) => {
                  const t = e.target.value.replace(/\D/g, "").slice(0, 7);
                  patchWeek({ inquiries: t === "" ? null : Number(t) });
                }}
                className={inputClass}
              />
              <span className="shrink-0 text-[15px] text-ink/60">건</span>
            </span>
            {diffText(weekNumbers.inquiries, prevNumbers.inquiries, "건") && (
              <span className="mt-1 block text-[12px] font-semibold text-mint-strong">
                {diffText(weekNumbers.inquiries, prevNumbers.inquiries, "건")}
              </span>
            )}
          </label>
          <label htmlFor="board-sales" className="block">
            <span className="mb-1.5 block text-[15px] font-semibold">
              이번 주 매출
            </span>
            <span className="flex items-center gap-2">
              <input
                id="board-sales"
                type="text"
                inputMode="numeric"
                value={weekNumbers.sales ?? ""}
                placeholder="예) 350000"
                onChange={(e) => {
                  const t = e.target.value.replace(/\D/g, "").slice(0, 12);
                  patchWeek({ sales: t === "" ? null : Number(t) });
                }}
                className={inputClass}
              />
              <span className="shrink-0 text-[15px] text-ink/60">원</span>
            </span>
            {weekNumbers.sales !== null && (
              <span className="mt-1 block text-[12px] text-ink/55 tabular-nums">
                {weekNumbers.sales.toLocaleString("ko-KR")}원
                {diffText(weekNumbers.sales, prevNumbers.sales, "원")
                  ? ` · ${diffText(weekNumbers.sales, prevNumbers.sales, "원")}`
                  : ""}
              </span>
            )}
          </label>
          <label htmlFor="board-week-memo" className="block sm:col-span-2">
            <span className="mb-1.5 block text-[15px] font-semibold">
              이번 주 메모{" "}
              <span className="font-normal text-ink/50">(선택)</span>
            </span>
            <input
              id="board-week-memo"
              type="text"
              value={weekNumbers.memo}
              maxLength={120}
              onChange={(e) => patchWeek({ memo: e.target.value })}
              placeholder="예) 릴스 2편 올림 · 당근 문의 3건 유입"
              className={inputClass}
            />
          </label>
        </div>

        <div className="mt-5 grid gap-5 border-t border-line pt-4 sm:grid-cols-2">
          <MiniBars
            title="최근 6주 문의 (건)"
            format={(n) => `${n}`}
            color="#10b981"
            values={sixWeeks.map((w) => ({
              label: `${Number(w.slice(5, 7))}/${Number(w.slice(8))}`,
              value: state.weeks[w]?.inquiries ?? null,
              current: w === thisMonday,
            }))}
          />
          <MiniBars
            title="최근 6주 매출 (만원)"
            format={(n) => (n >= 10000 ? `${Math.round(n / 10000)}만` : `${n}`)}
            color="#0f172a"
            values={sixWeeks.map((w) => ({
              label: `${Number(w.slice(5, 7))}/${Number(w.slice(8))}`,
              value: state.weeks[w]?.sales ?? null,
              current: w === thisMonday,
            }))}
          />
        </div>
      </section>

      {/* ③ 고객 후기 모음 · 홍보문구 변환 */}
      <section className={card}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-bold">③ 고객 후기 모음 · 홍보문구</h2>
          <span className="text-[13px] text-ink/55">
            모은 후기 {state.reviews.length}건
          </span>
        </div>
        <p className="mt-1 text-[13px] text-ink/55">
          받은 후기를 저장해 두고, 버튼 한 번으로 인스타·카드·사장님 답글 문구로
          바꿔 복사하세요. 손님 이름은 이니셜·별명으로 적어 주세요.
        </p>

        <div className="mt-4 rounded-2xl border border-line bg-bg p-4">
          <label htmlFor="review-text" className="block">
            <span className="mb-1.5 block text-[15px] font-semibold">
              받은 후기 내용
            </span>
            <textarea
              id="review-text"
              rows={3}
              value={reviewText}
              maxLength={500}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="예) 아침에 미리 주문하고 픽업했는데 3분 만에 나와서 좋았어요. 원두 향도 진하고 친절하셨어요!"
              className={`${inputClass} resize-none`}
            />
          </label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label htmlFor="review-customer" className="block">
              <span className="mb-1 block text-[13px] font-semibold text-ink/70">
                손님 표시명{" "}
                <span className="font-normal text-ink/45">(선택)</span>
              </span>
              <input
                id="review-customer"
                type="text"
                value={reviewCustomer}
                maxLength={30}
                onChange={(e) => setReviewCustomer(e.target.value)}
                placeholder="예) 김*희 님"
                className={inputClass}
              />
            </label>
            <label htmlFor="review-service" className="block">
              <span className="mb-1 block text-[13px] font-semibold text-ink/70">
                받은 메뉴·서비스{" "}
                <span className="font-normal text-ink/45">(선택)</span>
              </span>
              <input
                id="review-service"
                type="text"
                value={reviewService}
                maxLength={40}
                onChange={(e) => setReviewService(e.target.value)}
                placeholder="예) 딸기 라떼"
                className={inputClass}
              />
            </label>
          </div>
          <div className="mt-3">
            <span className="mb-1 block text-[13px] font-semibold text-ink/70">
              별점 <span className="font-normal text-ink/45">(선택)</span>
            </span>
            <StarPicker value={reviewRating} onChange={setReviewRating} />
          </div>
          {reviewError && (
            <p role="alert" className="mt-2 text-[13px] text-red-700">
              {reviewError}
            </p>
          )}
          <button
            type="button"
            onClick={addReview}
            disabled={reviewText.trim().length < 2}
            className="mt-3 h-12 w-full rounded-xl bg-navy text-[15px] font-bold text-white shadow-sm hover:bg-slate-800 disabled:bg-ink/15 disabled:text-ink/45"
          >
            후기 저장하기
          </button>
        </div>

        {state.reviews.length === 0 ? (
          <p className="mt-4 rounded-xl bg-mint-soft px-4 py-3 text-[14px] text-ink/70">
            아직 모은 후기가 없어요. 첫 후기를 저장하면 바로 홍보 문구로 바꿀 수
            있어요.
          </p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {state.reviews.map((r) => {
              const open = openPromoId === r.id;
              const promo = open
                ? buildReviewPromo(r, brandName || "우리 가게")
                : null;
              return (
                <li key={r.id} className="rounded-2xl border border-line p-4">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {r.rating !== null && (
                      <span className="text-[14px] tracking-tight text-amber-500" aria-label={`별점 ${r.rating}점`}>
                        {"★".repeat(r.rating)}
                        <span className="text-ink/20">
                          {"★".repeat(5 - r.rating)}
                        </span>
                      </span>
                    )}
                    <span className="text-[14px] font-bold">
                      {r.customer || "방문 손님"}
                    </span>
                    {r.service && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-semibold text-slate-700">
                        {r.service}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeReview(r.id)}
                      aria-label="이 후기 지우기"
                      className="ml-auto h-8 rounded-lg px-2 text-[12px] text-ink/50 underline hover:text-ink"
                    >
                      지우기
                    </button>
                  </div>
                  <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-wrap">
                    {r.text}
                  </p>
                  <button
                    type="button"
                    onClick={() => setOpenPromoId(open ? null : r.id)}
                    aria-expanded={open}
                    className="mt-3 h-10 rounded-xl bg-mint px-3.5 text-[14px] font-bold text-navy shadow-sm hover:brightness-95"
                  >
                    {open ? "홍보 문구 접기" : "✨ 홍보 문구로 바꾸기"}
                  </button>

                  {open && promo && (
                    <div className="mt-3 flex flex-col gap-3" aria-live="polite">
                      <div className="rounded-xl bg-bg p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-bold">
                            📸 인스타 후기 카드 문구
                          </span>
                          <CopyButton text={promo.insta} label="인스타 후기 카드 문구" />
                        </div>
                        <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-wrap">
                          {promo.insta}
                        </p>
                      </div>
                      <div className="rounded-xl bg-bg p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-bold">
                            🖼️ 한 줄 후기 카드(상세페이지·소식용)
                          </span>
                          <CopyButton text={promo.card} label="한 줄 후기 카드 문구" />
                        </div>
                        <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-wrap">
                          {promo.card}
                        </p>
                      </div>
                      <div className="rounded-xl bg-bg p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-bold">
                            💬 사장님 감사 답글
                          </span>
                          <CopyButton text={promo.reply} label="사장님 감사 답글" />
                        </div>
                        <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-wrap">
                          {promo.reply}
                        </p>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
