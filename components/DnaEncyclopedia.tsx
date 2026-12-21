"use client";

import { useEffect, useState } from "react";
import {
  DNA_TYPES,
  dnaTypeForAngle,
  dnaTypeRangeLabel,
  type DnaType,
} from "@/lib/dna";

// 비즈니스 DNA 유형 상세(강점·주의점·추천 채널·핵심 액션) + '16가지 비즈니스 DNA 전체 보기' 모달.
// - 내 유형뿐 아니라 16가지 유형 전체를 한눈에 둘러볼 수 있습니다.
// - currentAngle 을 주면 16종 목록에서 내 유형에 '내 유형' 배지가 붙고 기본으로 펼쳐집니다.

export function DnaTypeProfile({
  type,
  className = "",
}: {
  type: DnaType;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-bg px-3.5 py-3">
          <p className="text-[12px] font-bold text-mint-strong">💪 강점</p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {type.strengths.map((s) => (
              <li key={s} className="flex gap-1.5 text-[13px] leading-relaxed text-ink/80">
                <span className="font-bold text-mint-strong" aria-hidden>
                  ✓
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
          <p className="text-[12px] font-bold text-amber-800">⚠️ 주의점</p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {type.cautions.map((s) => (
              <li key={s} className="flex gap-1.5 text-[13px] leading-relaxed text-amber-900/85">
                <span className="font-bold" aria-hidden>
                  ·
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-[12px] font-bold text-ink/55">추천 채널</span>
        {type.channels.map((ch) => (
          <span
            key={ch}
            className="rounded-full bg-navy px-2.5 py-1 text-[12px] font-bold text-white"
          >
            {ch}
          </span>
        ))}
      </div>

      <div className="mt-2.5 rounded-xl border border-line bg-white px-3.5 py-3">
        <p className="text-[12px] font-bold text-mint-strong">핵심 액션 3가지</p>
        <ol className="mt-1.5 flex flex-col gap-1.5">
          {type.actions.map((a, i) => (
            <li key={a} className="flex gap-2 text-[13px] leading-snug text-ink/80">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint-soft text-[11px] font-bold text-mint-strong">
                {i + 1}
              </span>
              <span>{a}</span>
            </li>
          ))}
        </ol>
      </div>

      <p className="mt-2.5 text-[12px] leading-relaxed text-ink/55">
        1순위 채널 전략 · {type.strategy}
      </p>
    </div>
  );
}

/** '16가지 비즈니스 DNA 전체 보기' 버튼 + 모달 */
export function DnaEncyclopediaLauncher({
  currentAngle,
  label = "16가지 비즈니스 DNA 전체 보기",
  className = "",
  tone = "light",
}: {
  currentAngle?: number;
  label?: string;
  className?: string;
  tone?: "light" | "dark" | "rose";
}) {
  const [open, setOpen] = useState(false);
  const current = typeof currentAngle === "number" ? dnaTypeForAngle(currentAngle) : null;
  const [openId, setOpenId] = useState<string>(current?.id ?? "");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function show() {
    setOpenId(current?.id ?? "");
    setOpen(true);
  }

  const btnClass =
    tone === "dark"
      ? "border-white/25 bg-white/[0.06] text-white hover:bg-white/10"
      : tone === "rose"
        ? "mil-cta-rose text-white border-transparent"
        : "border-line bg-white text-ink hover:bg-[#fbf4f7]";

  return (
    <>
      <button
        type="button"
        onClick={show}
        className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-[13.5px] font-bold shadow-sm transition active:scale-[0.99] ${btnClass} ${className}`}
      >
        🧬 {label}
        {current ? (
          <span className="rounded-full bg-black/10 px-2 py-0.5 text-[11px] font-bold tabular-nums">
            내 유형 · {current.emoji} {current.name}
          </span>
        ) : null}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[130] flex items-end justify-center bg-night/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dna-book-title"
            className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-[0.16em] text-mint-strong">
                  BUSINESS DNA 16
                </p>
                <h2
                  id="dna-book-title"
                  className="mt-0.5 text-[19px] leading-snug font-extrabold text-ink"
                >
                  16가지 비즈니스 DNA 전체 보기
                </h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink/55">
                  0°~359° 밀착 나침반을 22.5°씩 16칸으로 나눈 유형이에요. 유형을 누르면
                  강점·주의점·추천 채널·핵심 액션이 펼쳐져요.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="닫기"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-[16px] text-ink/60 hover:bg-slate-50"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              <ul className="flex flex-col gap-2">
                {DNA_TYPES.map((t) => {
                  const mine = current?.id === t.id;
                  const expanded = openId === t.id;
                  return (
                    <li
                      key={t.id}
                      className={`overflow-hidden rounded-2xl border ${
                        mine ? "border-mint bg-mint-soft/30" : "border-line bg-white"
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setOpenId(expanded ? "" : t.id)}
                        className="flex w-full items-center gap-3 px-3.5 py-3 text-left"
                      >
                        <span className="text-[22px] leading-none" aria-hidden>
                          {t.emoji}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <b className="text-[14.5px] font-extrabold text-ink">
                              {t.name}
                            </b>
                            {mine && (
                              <span className="rounded-full bg-navy px-2 py-0.5 text-[10px] font-bold text-white">
                                내 유형
                              </span>
                            )}
                            <span className="ml-auto font-mono text-[11px] font-bold text-mint-strong tabular-nums">
                              {t.center}° · {dnaTypeRangeLabel(t)}
                            </span>
                          </span>
                          <span className="mt-0.5 block text-[12.5px] leading-snug text-ink/55">
                            {t.tagline}
                          </span>
                        </span>
                        <span
                          className="shrink-0 text-[13px] text-ink/40"
                          aria-hidden
                        >
                          {expanded ? "▴" : "▾"}
                        </span>
                      </button>
                      {expanded && (
                        <div className="border-t border-line px-3.5 py-3.5">
                          <DnaTypeProfile type={t} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 pb-1 text-center text-[11.5px] leading-relaxed text-ink/45">
                나의 비즈니스 DNA 유형은 100점 정밀 진단의 16문항 답으로 정해져요.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
