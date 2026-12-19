"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { STORAGE_KEYS } from "@/lib/brand";
import {
  QUICK_CHANNELS,
  detectQuickChannel,
  quickChannelLabel,
  quickTotal,
} from "@/lib/quick";
import { authHeader } from "@/lib/supabase/client";
import { announceRemaining } from "@/lib/usageEvents";
import type {
  QuickChannelKey,
  QuickDiagnosisResult,
} from "@/types";

// 가게 링크 30초 진단: 주소(또는 붙여넣은 글) → 유입·신뢰·전환 0~10점 + 잘한 점·보완점 + 우선 행동 3가지.

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";
const inputClass =
  "w-full rounded-xl border border-line bg-white px-3.5 py-3 text-[16px] leading-relaxed placeholder:text-ink/35 focus:border-navy focus:outline-none focus:ring-2 focus:ring-mint/30";

const AREAS: {
  key: "inflow" | "trust" | "conversion";
  label: string;
  emoji: string;
  color: string;
  soft: string;
  border: string;
}[] = [
  {
    key: "inflow",
    label: "유입",
    emoji: "📣",
    color: "#1d4ed8",
    soft: "#eff6ff",
    border: "#bfdbfe",
  },
  {
    key: "trust",
    label: "신뢰",
    emoji: "🤝",
    color: "#b45309",
    soft: "#fffbeb",
    border: "#fde68a",
  },
  {
    key: "conversion",
    label: "전환",
    emoji: "💬",
    color: "#7c3aed",
    soft: "#f5f3ff",
    border: "#ddd6fe",
  },
];

interface SavedQuick {
  url: string;
  text: string;
  channel: QuickChannelKey;
  channelLabel: string;
  result: QuickDiagnosisResult;
  fallback: boolean;
  savedAt: string;
}

function readSaved(): SavedQuick | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.quickLast);
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<SavedQuick>;
    if (!o || typeof o.url !== "string" || !o.result) return null;
    if (
      typeof o.result.summary !== "string" ||
      !o.result.inflow ||
      !o.result.trust ||
      !o.result.conversion
    )
      return null;
    return o as SavedQuick;
  } catch {
    return null;
  }
}

function writeSaved(s: SavedQuick) {
  try {
    localStorage.setItem(STORAGE_KEYS.quickLast, JSON.stringify(s));
  } catch {
    // 저장 실패해도 화면은 그대로
  }
}

export default function QuickView() {
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<QuickDiagnosisResult | null>(null);
  const [channel, setChannel] = useState<QuickChannelKey>("other");
  const [channelLabel, setChannelLabel] = useState("");
  const [fallback, setFallback] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const s = readSaved();
    let alive = true;
    Promise.resolve().then(() => {
      if (!alive || !s) return;
      setUrl(s.url);
      setText(s.text);
      setChannel(s.channel);
      setChannelLabel(s.channelLabel);
      setResult(s.result);
      setFallback(!!s.fallback);
    });
    return () => {
      alive = false;
    };
  }, []);

  const detected = url.trim()
    ? detectQuickChannel(url, text)
    : text.trim()
      ? detectQuickChannel("", text)
      : channel;
  const detectedLabel = quickChannelLabel(detected);
  const detectedSpec = QUICK_CHANNELS[detected];
  const canRun =
    (url.trim().length > 0 || text.trim().replace(/\s/g, "").length >= 5) &&
    !busy;

  async function run() {
    if (!canRun) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/quick", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ url: url.trim(), text: text.trim() }),
        signal: AbortSignal.timeout(60_000),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        result?: QuickDiagnosisResult;
        fallback?: boolean;
        needText?: boolean;
        channel?: QuickChannelKey;
        channelLabel?: string;
        notice?: string;
        message?: string;
        remaining?: number;
      };
      announceRemaining(d.remaining);
      if (!d.ok) {
        setError(d.message || "진단하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
        return;
      }
      if (d.needText) {
        setResult(null);
        setNotice(d.notice || "프로필 글을 붙여넣으면 바로 짚어 드려요.");
        setChannel(d.channel ?? detected);
        setChannelLabel(d.channelLabel ?? detectedLabel);
        textRef.current?.focus();
        return;
      }
      if (!d.result) {
        setError("결과를 받지 못했어요. 잠시 뒤 다시 시도해 주세요.");
        return;
      }
      const ch = d.channel ?? detected;
      const label = d.channelLabel ?? quickChannelLabel(ch);
      setResult(d.result);
      setFallback(!!d.fallback);
      setChannel(ch);
      setChannelLabel(label);
      setNotice(d.message || "");
      writeSaved({
        url: url.trim(),
        text: text.trim(),
        channel: ch,
        channelLabel: label,
        result: d.result,
        fallback: !!d.fallback,
        savedAt: new Date().toISOString(),
      });
    } catch {
      setError("연결이 원활하지 않아요. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className={card}>
        <h2 className="text-[17px] font-bold">1. 가게 링크 또는 프로필 글</h2>
        <label htmlFor="quick-url" className="mt-3 block">
          <span className="mb-1.5 block text-[15px] font-semibold">
            네이버 플레이스 · 인스타그램 · 구글 지도 주소
          </span>
          <input
            id="quick-url"
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            maxLength={500}
            placeholder="https://m.place.naver.com/... 또는 https://www.instagram.com/내아이디"
            className={inputClass}
          />
        </label>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink/60">
          <span className="rounded-full bg-mint-soft px-2.5 py-1 text-[12px] font-bold text-mint-strong">
            {detectedSpec.emoji} {detectedLabel}
          </span>
          <span>{detectedSpec.hint}</span>
        </p>

        <label htmlFor="quick-text" className="mt-4 block">
          <span className="mb-1.5 block text-[15px] font-semibold">
            또는 프로필 소개글·최근 글 붙여넣기{" "}
            <span className="font-normal text-ink/50">(권장)</span>
          </span>
          <textarea
            id="quick-text"
            ref={textRef}
            rows={5}
            value={text}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            placeholder="예) 구미 신평동 출근길 커피 ☕ 미리 주문하면 바로 픽업! DM 주세요 / 바이오·소개글·최근 게시물을 그대로 붙여넣어 주세요."
            className={`${inputClass} resize-none`}
          />
          <span className="mt-1 block text-right text-[12px] text-ink/45">
            {Array.from(text).length.toLocaleString("ko-KR")} / 2,000자
          </span>
        </label>
        <p className="mt-1 text-[13px] leading-relaxed text-ink/55">
          🔒 손님 이름·전화번호·댓글 같은 개인정보는 지우고 붙여넣어 주세요.
          인스타그램은 로그인 화면만 보여 링크만으로는 내용을 읽지 못할 수 있어요.
        </p>

        <button
          type="button"
          onClick={run}
          disabled={!canRun}
          className="mt-4 h-14 w-full rounded-2xl bg-navy text-[17px] font-bold text-white shadow-sm hover:bg-slate-800 disabled:bg-ink/15 disabled:text-ink/45"
        >
          {busy ? "링크를 읽고 점검하는 중… (30초 안에 끝나요)" : "⚡ 30초 진단 시작"}
        </button>
        {!canRun && !busy && (
          <p className="mt-2 text-center text-[13px] text-ink/55">
            주소를 넣거나 프로필 글을 5자 이상 붙여넣으면 버튼이 열려요.
          </p>
        )}
      </section>

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[14px] leading-relaxed text-amber-900"
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[14px] text-red-800"
        >
          {error}
        </p>
      )}
      {busy && (
        <p
          role="status"
          className="rounded-xl bg-mint-soft px-4 py-3 text-[14px] text-ink/80"
        >
          주소가 열리면 제목·소개를 읽고, 유입 → 신뢰 → 전환 순서로 보완점을
          정리하고 있어요.
        </p>
      )}

      {result && !busy && (
        <div className="flex flex-col gap-5" aria-live="polite">
          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-mint-strong">
                  {detectedSpec.emoji} {channelLabel || detectedLabel} · 30초
                  진단 결과
                </p>
                <h2 className="mt-1 text-[19px] leading-snug font-bold">
                  {result.summary}
                </h2>
              </div>
              <div className="flex flex-col items-center rounded-2xl bg-navy px-4 py-3 text-white">
                <span className="text-[11px] font-semibold text-white/70">
                  종합 (30점 만점)
                </span>
                <span className="text-[26px] leading-none font-bold tabular-nums">
                  {result.inflow.score + result.trust.score + result.conversion.score}
                  <span className="text-[13px] font-semibold text-white/70">
                    {" "}
                    / 30
                  </span>
                </span>
                <span className="mt-0.5 text-[11px] text-white/70">
                  100점 환산 {quickTotal(result)}점
                </span>
              </div>
            </div>
            {fallback && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
                AI 대신 기본 점검표로 짚었어요. 문장은 참고용으로 보고, 채널 최적화
                도구에서 바로 고쳐 보세요.
              </p>
            )}
          </section>

          <div className="grid gap-4 md:grid-cols-3">
            {AREAS.map((a) => {
              const r = result[a.key];
              return (
                <section
                  key={a.key}
                  className="rounded-2xl border p-5 shadow-sm"
                  style={{ background: a.soft, borderColor: a.border }}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3
                      className="text-[17px] font-bold"
                      style={{ color: a.color }}
                    >
                      {a.emoji} {a.label}
                    </h3>
                    <span className="text-[20px] font-bold tabular-nums">
                      {r.score}
                      <span className="text-[13px] font-semibold text-ink/50">
                        {" "}
                        / 10
                      </span>
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/80"
                    role="meter"
                    aria-label={`${a.label} 점수`}
                    aria-valuemin={0}
                    aria-valuemax={10}
                    aria-valuenow={r.score}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${r.score * 10}%`,
                        background: a.color,
                      }}
                    />
                  </div>
                  <p className="mt-3 text-[14px] leading-relaxed text-ink/80">
                    <b className="text-ink">잘한 점</b> · {r.good}
                  </p>
                  <p className="mt-2 rounded-xl bg-white/85 px-3 py-2.5 text-[14px] leading-relaxed text-ink">
                    <b style={{ color: a.color }}>보완점</b> · {r.fix}
                  </p>
                </section>
              );
            })}
          </div>

          <section className={card}>
            <h2 className="text-[18px] font-bold">이번 주 바로 고칠 3가지</h2>
            <ol className="mt-3 flex flex-col gap-3">
              {result.priority.map((p, i) => (
                <li
                  key={`${i}-${p}`}
                  className="flex items-start gap-3 rounded-xl bg-bg px-4 py-3 text-[15px] leading-relaxed"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[14px] font-bold text-white">
                    {i + 1}
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ol>
            {result.notices.length > 0 && (
              <ul className="mt-3 flex flex-col gap-1.5">
                {result.notices.map((n) => (
                  <li key={n} className="text-[13px] leading-relaxed text-ink/60">
                    · {n}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/channel-kit"
                className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 py-2 text-[14px] font-semibold text-white shadow-sm hover:bg-slate-800"
              >
                채널 최적화로 소개글 고치기 →
              </Link>
              <Link
                href="/checkup"
                className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 py-2 text-[14px] font-semibold shadow-sm hover:bg-bg"
              >
                100점 정밀 진단으로 이어서 보기 →
              </Link>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
