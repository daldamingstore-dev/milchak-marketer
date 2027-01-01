"use client";

import { useEffect, useMemo, useState } from "react";
import PhotoButton from "@/components/PhotoButton";
import { fileToDataUrl } from "@/lib/photo";
import { authHeader } from "@/lib/supabase/client";
import { readStores, storeIndex, STORE_CHANGED_EVENT } from "@/lib/stores";
import { addMemoryNote } from "@/lib/storeMemory";
import {
  METRIC_FIELDS,
  METRICS_CHANGED_EVENT,
  PLATFORM_LABELS,
  addMetric,
  diffMetrics,
  fmtMetric,
  readMetrics,
  removeMetric,
  successBadgeText,
  type MetricEntry,
  type MetricNumberKey,
  type MetricPlatform,
  type ParsedMetrics,
} from "@/lib/metrics";
import { announceRemaining } from "@/lib/usageEvents";

// 📸 인사이트·후기 캡처 1장 올리기 (2027-01-01 신규)
// - 캡처 1장 → POST /api/metrics/parse → AI(비전)가 숫자 자동 추출 → [맞아요 · 저장] 1탭 확인
// - 매장별 metrics[] 누적 · Before → After 변화 · 2건 이상이면 '작은 성공 배지'(저장 +N · 좋아요 +N)
// - 후기 칭찬 1줄(note_quote)이 있으면 기억 카드에 자동 추가 제안
// - AI 설정이 없거나 실패하면 수동 입력 폼으로 우아하게 폴백(크래시 0)

const card =
  "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";
const inputClass =
  "h-11 w-full rounded-xl border border-line bg-white px-3 text-[15px] font-semibold outline-none focus:border-mint";

type Draft = {
  platform: MetricPlatform;
  views: string;
  likes: string;
  comments: string;
  saves: string;
  shares: string;
  reach: string;
  inquiries_or_clicks: string;
  note_quote: string;
};

const EMPTY_DRAFT: Draft = {
  platform: "unknown",
  views: "",
  likes: "",
  comments: "",
  saves: "",
  shares: "",
  reach: "",
  inquiries_or_clicks: "",
  note_quote: "",
};

const onlyDigits = (v: string) => v.replace(/[^0-9]/g, "").slice(0, 7);

function draftFromParsed(p: ParsedMetrics): Draft {
  const s = (n: number | null | undefined) => (typeof n === "number" ? String(n) : "");
  return {
    platform: (p.platform as MetricPlatform) || "unknown",
    views: s(p.views),
    likes: s(p.likes),
    comments: s(p.comments),
    saves: s(p.saves),
    shares: s(p.shares),
    reach: s(p.reach),
    inquiries_or_clicks: s(p.inquiries_or_clicks),
    note_quote: p.note_quote ?? "",
  };
}

function parsedFromDraft(d: Draft): ParsedMetrics {
  const n = (v: string) => (v.trim() === "" ? null : Number(v));
  return {
    platform: d.platform,
    views: n(d.views),
    likes: n(d.likes),
    comments: n(d.comments),
    saves: n(d.saves),
    shares: n(d.shares),
    reach: n(d.reach),
    inquiries_or_clicks: n(d.inquiries_or_clicks),
    note_quote: d.note_quote.trim() ? d.note_quote.trim() : null,
  };
}

export default function MetricsCaptureCard() {
  const [list, setList] = useState<MetricEntry[]>([]);
  const [storeName, setStoreName] = useState("1호점");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved">("idle");
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [readyForManual, setReadyForManual] = useState(false);
  const [addToMemory, setAddToMemory] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (!alive) return;
      const st = readStores();
      const idx = storeIndex(st, st.activeStoreId);
      setStoreName(st.stores[idx]?.name ?? "1호점");
      setList(readMetrics(st.activeStoreId));
    };
    Promise.resolve().then(load);
    const onChange = () => load();
    window.addEventListener(STORE_CHANGED_EVENT, onChange);
    window.addEventListener(METRICS_CHANGED_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      alive = false;
      window.removeEventListener(STORE_CHANGED_EVENT, onChange);
      window.removeEventListener(METRICS_CHANGED_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const latest = list.length ? list[list.length - 1] : null;
  const prev = list.length >= 2 ? list[list.length - 2] : null;
  const changes = useMemo(
    () => (latest && prev ? diffMetrics(prev, latest) : []),
    [latest, prev],
  );
  const badge = successBadgeText(changes);

  async function pickCapture(file: File) {
    setBusy(true);
    setMessage("");
    setStatus("idle");
    setDraft(null);
    setReadyForManual(false);
    try {
      const image = await fileToDataUrl(file, 1600);
      setPreview(image);
    } catch {
      setBusy(false);
      setMessage("사진 파일을 열 수 없어요. JPG·PNG·WEBP 캡처를 올려 주세요.");
      return;
    }
    try {
      const image = await fileToDataUrl(file, 1600);
      const res = await fetch("/api/metrics/parse", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ image }),
        signal: AbortSignal.timeout(45_000),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        metrics?: ParsedMetrics;
        message?: string;
        remaining?: number;
      };
      announceRemaining(d.remaining);
      if (d.ok && d.metrics) {
        setDraft(draftFromParsed(d.metrics));
        setAddToMemory(!!d.metrics.note_quote);
        setMessage(
          d.metrics.note_quote
            ? "캡처에서 숫자와 후기 칭찬 1줄을 읽었어요. 맞는지 확인하고 저장해 주세요."
            : "캡처에서 숫자를 읽었어요. 안 보이는 칸은 비워 두었어요. 확인 후 저장해 주세요.",
        );
      } else {
        setDraft({ ...EMPTY_DRAFT });
        setReadyForManual(true);
        setMessage(
          d.message || "캡처를 읽지 못했어요. 아래에 숫자를 직접 적어 주세요.",
        );
      }
    } catch {
      setDraft({ ...EMPTY_DRAFT });
      setReadyForManual(true);
      setMessage("지금은 캡처를 읽지 못했어요. 아래에 숫자를 직접 적어 주세요.");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (!draft) return;
    const parsed = parsedFromDraft(draft);
    const hasAny =
      METRIC_FIELDS.some((f) => parsed[f.key] !== null && parsed[f.key] !== undefined) ||
      !!parsed.note_quote;
    if (!hasAny) {
      setMessage("저장할 숫자나 후기가 없어요. 한 칸 이상 적어 주세요.");
      return;
    }
    const { entry, list: next } = addMetric(parsed);
    if (!entry) {
      setMessage("저장할 숫자를 읽지 못했어요. 다시 확인해 주세요.");
      return;
    }
    setList(next);
    if (addToMemory && entry.note_quote) {
      addMemoryNote(`후기 캡처: ${entry.note_quote}`, "capture");
    }
    setDraft(null);
    setPreview(null);
    setReadyForManual(false);
    setStatus("saved");
    setMessage(
      addToMemory && entry.note_quote
        ? "✓ 저장했어요. 후기 칭찬 1줄은 내 가게 기억 카드에도 담았어요."
        : "✓ 저장했어요. 다음 글 만들기에 이 수치가 반영돼요.",
    );
  }

  function deleteEntry(id: string) {
    const st = readStores();
    setList(removeMetric(id, st.activeStoreId));
  }

  return (
    <section aria-label="인사이트·후기 캡처 1장 올리기" className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[19px] leading-snug font-extrabold tracking-[-0.02em]">
          📸 인사이트·후기 캡처 1장 올리기
        </h2>
        <span className="rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold whitespace-nowrap text-mint-strong">
          숫자 타이핑 없이 · {storeName}
        </span>
      </div>
      <p className="mt-1 text-[13px] leading-relaxed text-ink/60">
        인스타그램·플레이스·당근·구글·스레드·블로그의 인사이트나 후기 캡처 1장을 올리면
        보이는 숫자만 읽어요. 안 보이는 칸은 비워 두고, 확인한 뒤 [맞아요 · 저장] 한 번으로
        쌓입니다. 고객 이름이 보이는 부분은 가려 주세요.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <PhotoButton
          label={busy ? "캡처 읽는 중…" : "캡처 1장 올리기"}
          busyLabel="캡처 읽는 중…"
          busy={busy}
          onPick={pickCapture}
        />
        {preview && (
          // 방금 고른 캡처의 미리보기(data URL)라 next/image 를 쓰지 않습니다.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="올린 인사이트·후기 캡처"
            className="h-16 w-16 rounded-xl border border-line object-cover shadow-sm"
          />
        )}
        <button
          type="button"
          onClick={() => {
            setDraft({ ...EMPTY_DRAFT });
            setReadyForManual(true);
            setMessage("숫자를 직접 적어 저장할 수 있어요. 보이는 칸만 적어 주세요.");
            setStatus("idle");
          }}
          className="h-10 rounded-xl border border-line bg-white px-3 text-[12.5px] font-semibold text-ink/70 hover:bg-bg"
        >
          숫자 직접 입력
        </button>
      </div>

      {message && (
        <p
          role="status"
          className={`mt-3 rounded-xl px-3 py-2 text-[13px] leading-snug ${
            status === "saved"
              ? "bg-mint-soft font-semibold text-mint-strong"
              : "bg-slate-50 text-ink/70"
          }`}
        >
          {message}
        </p>
      )}

      {/* 추출된 숫자 미리보기 · 수정 · [맞아요 · 저장] */}
      {draft && (
        <div className="mt-3 rounded-2xl border border-[#F2DFE8] bg-[#FDF9FB] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13.5px] font-extrabold text-ink">
              {readyForManual ? "숫자 직접 입력" : "AI가 읽은 숫자 · 맞는지 확인해 주세요"}
            </p>
            <label className="flex items-center gap-1.5 text-[12px] font-semibold text-ink/65">
              <span>채널</span>
              <select
                value={draft.platform}
                aria-label="캡처 채널"
                onChange={(e) =>
                  setDraft({ ...draft, platform: e.target.value as MetricPlatform })
                }
                className="h-9 rounded-lg border border-line bg-white px-2 text-[12.5px] font-semibold"
              >
                {(Object.keys(PLATFORM_LABELS) as MetricPlatform[]).map((p) => (
                  <option key={p} value={p}>
                    {PLATFORM_LABELS[p]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {METRIC_FIELDS.map((f) => (
              <label key={f.key} className="flex flex-col gap-1">
                <span className="text-[11.5px] font-bold text-ink/60">
                  {f.label} <span className="font-normal text-ink/40">(안 보이면 비움)</span>
                </span>
                <span className="flex items-center rounded-xl border border-line bg-white px-2.5 focus-within:border-mint">
                  <input
                    inputMode="numeric"
                    value={draft[f.key as MetricNumberKey]}
                    placeholder="–"
                    aria-label={`${f.label} 숫자`}
                    onChange={(e) =>
                      setDraft({ ...draft, [f.key]: onlyDigits(e.target.value) })
                    }
                    className="h-10 w-full min-w-0 bg-transparent text-[15px] font-bold tabular-nums outline-none"
                  />
                  <span className="pl-1 text-[11px] text-ink/45">{f.unit}</span>
                </span>
              </label>
            ))}
          </div>

          <label className="mt-2.5 flex flex-col gap-1">
            <span className="text-[11.5px] font-bold text-ink/60">
              후기 칭찬 1줄 (후기 캡처일 때만)
            </span>
            <input
              type="text"
              value={draft.note_quote}
              maxLength={120}
              placeholder="예) 딸기가 진짜 많이 들어 있어요"
              onChange={(e) => setDraft({ ...draft, note_quote: e.target.value })}
              className={inputClass}
            />
          </label>

          {draft.note_quote.trim() && (
            <label className="mt-2 flex items-center gap-2 text-[12.5px] font-semibold text-ink/75">
              <input
                type="checkbox"
                checked={addToMemory}
                onChange={(e) => setAddToMemory(e.target.checked)}
                className="h-4 w-4 accent-[#10b981]"
              />
              이 칭찬 문장을 내 가게 기억 카드에도 추가
            </label>
          )}

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={save}
              className="h-12 flex-1 rounded-xl bg-navy text-[15px] font-extrabold text-white shadow-sm hover:bg-slate-800"
            >
              맞아요 · 저장
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setPreview(null);
                setReadyForManual(false);
                setMessage("");
              }}
              className="h-12 rounded-xl border border-line bg-white px-4 text-[14px] font-semibold text-ink/70"
            >
              취소
            </button>
          </div>
        </div>
      )}

      {/* 작은 성공 배지 · 직전 대비 변화 */}
      {latest && (
        <div className="mt-4 rounded-2xl border border-[#F1E3EA] bg-white p-3.5">
          {prev ? (
            <>
              {badge ? (
                <p className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#FDE9F1] px-3 py-1.5 text-[13px] leading-none font-extrabold tracking-[-0.01em] text-[#A82A66]">
                  <span aria-hidden>🎉</span>
                  <span className="break-keep">직전 캡처 대비 {badge}</span>
                </p>
              ) : (
                <p className="text-[13px] font-bold text-ink/60">
                  직전 캡처와 숫자가 같아요. 다음 캡처에서 변화를 확인해요.
                </p>
              )}
              <ul className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {changes.map((c) => (
                  <li key={c.key} className="rounded-xl bg-[#FBF7F9] px-2.5 py-2">
                    <p className="text-[11px] font-bold text-[#8A7797]">{c.label}</p>
                    <p className="mt-0.5 flex items-baseline gap-1 text-[13px] font-semibold tabular-nums">
                      <span className="text-ink/45">{fmtMetric(c.before)}</span>
                      <span className="text-ink/30">→</span>
                      <span className="text-[18px] font-extrabold text-ink">
                        {fmtMetric(c.after)}
                      </span>
                    </p>
                    <p
                      className={`text-[11.5px] font-bold tabular-nums ${
                        c.diff > 0
                          ? "text-mint-strong"
                          : c.diff < 0
                            ? "text-red-700"
                            : "text-ink/45"
                      }`}
                    >
                      {c.diff > 0
                        ? `▲ +${c.diff.toLocaleString("ko-KR")}`
                        : c.diff < 0
                          ? `▼ ${c.diff.toLocaleString("ko-KR")}`
                          : "변화 없음"}
                    </p>
                  </li>
                ))}
              </ul>
              {changes.length > 0 && (
                <div className="mt-2.5 flex flex-col gap-1.5">
                  {changes.slice(0, 4).map((c) => {
                    const max = Math.max(c.before, c.after, 1);
                    return (
                      <div
                        key={`bar-${c.key}`}
                        className="grid grid-cols-[58px_1fr_68px] items-center gap-2 text-[11.5px]"
                      >
                        <span className="font-bold text-ink/55">{c.label}</span>
                        <span className="flex flex-col gap-1">
                          <span className="block h-1.5 rounded-full bg-slate-200">
                            <span
                              className="block h-1.5 rounded-full bg-slate-400"
                              style={{ width: `${Math.round((c.before / max) * 100)}%` }}
                            />
                          </span>
                          <span className="block h-1.5 rounded-full bg-[#F7D9E5]">
                            <span
                              className="block h-1.5 rounded-full bg-[#E23D8B]"
                              style={{ width: `${Math.round((c.after / max) * 100)}%` }}
                            />
                          </span>
                        </span>
                        <span className="text-right text-[10.5px] font-semibold whitespace-nowrap text-ink/45 tabular-nums">
                          {fmtMetric(c.before)} → {fmtMetric(c.after)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <p className="text-[13px] leading-relaxed text-ink/65">
              첫 캡처 수치를 저장했어요. 캡처가 2장 쌓이면 직전 대비{" "}
              <b className="text-ink">작은 성공 배지(저장 +N · 좋아요 +N)</b>가 이곳에 떠요.
            </p>
          )}

          {/* 저장된 캡처 목록 */}
          <ul className="mt-3 flex flex-col gap-1.5">
            {[...list]
              .reverse()
              .slice(0, 5)
              .map((m) => {
                const parts = METRIC_FIELDS.filter((f) => m[f.key] !== null).map(
                  (f) => `${f.label} ${fmtMetric(m[f.key])}${f.unit}`,
                );
                return (
                  <li
                    key={m.id}
                    className="flex items-start gap-2 rounded-xl border border-line/70 px-2.5 py-2 text-[12px] leading-snug text-ink/75"
                  >
                    <span className="mt-0.5 shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap text-ink/60">
                      {PLATFORM_LABELS[m.platform]}
                    </span>
                    <span className="min-w-0 flex-1 break-keep">
                      {parts.join(" · ") || "숫자 없음"}
                      {m.note_quote ? ` · “${m.note_quote}”` : ""}
                      <span className="ml-1 text-[10.5px] text-ink/40">
                        {new Date(m.at).toLocaleDateString("ko-KR", {
                          month: "numeric",
                          day: "numeric",
                        })}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteEntry(m.id)}
                      aria-label="이 캡처 수치 지우기"
                      className="shrink-0 text-[11px] text-ink/35 hover:text-red-600"
                    >
                      ✕
                    </button>
                  </li>
                );
              })}
          </ul>
        </div>
      )}
    </section>
  );
}
