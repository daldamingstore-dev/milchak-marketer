"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readStores, storeIndex } from "@/lib/stores";
import {
  EMPTY_MEMORY,
  MEMORY_FIELDS,
  addMemoryNote,
  memoryFilledCount,
  memoryLineCount,
  readStoreMemory,
  removeMemoryNote,
  subscribeStoreChange,
  updateStoreMemory,
  type MemoryFieldKey,
  type StoreMemory,
} from "@/lib/storeMemory";
import { hasDeepIntake, subscribeDeepIntakeChange } from "@/lib/deepIntake";
import { fileToDataUrl } from "@/lib/photo";
import { authHeader } from "@/lib/supabase/client";

const CAPTURE_KIND_LABEL: Record<"review" | "faq" | "praise", string> = {
  review: "손님 후기",
  faq: "자주 묻는 질문",
  praise: "손님 칭찬",
};

// 살아 있는 '내 가게 기억 카드' 미니 카드 (2027-01-01)
// - 홈에서 확인·편집하고, 매장별(activeStoreId)로 따로 저장됩니다.
// - 새 후기·칭찬·손님 질문 1줄을 여기서 바로 추가하거나 /photo · /studio 입력줄에서 자동으로 쌓입니다.
// - 여기 적은 사실만 AI 프롬프트의 {{store_memory}} 에 들어가고, 없는 숫자는 지어내지 않습니다.

export default function StoreMemoryCard({ className = "" }: { className?: string }) {
  const [mem, setMem] = useState<StoreMemory>(EMPTY_MEMORY);
  const [storeName, setStoreName] = useState("1호점");
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StoreMemory>(EMPTY_MEMORY);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const [deepDone, setDeepDone] = useState(false);
  // 📷 후기·DM 캡처 1장 → 핵심 1줄 자동 추출 (POST /api/memory/parse)
  const [captureBusy, setCaptureBusy] = useState(false);
  const [captureMsg, setCaptureMsg] = useState("");
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureLine, setCaptureLine] = useState("");
  const [captureKind, setCaptureKind] = useState<"review" | "faq" | "praise">("review");

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (!alive) return;
      const st = readStores();
      const idx = storeIndex(st, st.activeStoreId);
      setStoreName(st.stores[idx]?.name ?? "1호점");
      setMem(readStoreMemory(st.activeStoreId));
      setDeepDone(hasDeepIntake(st.activeStoreId));
      setReady(true);
    };
    Promise.resolve().then(load);
    const off = subscribeStoreChange(load);
    const offDeep = subscribeDeepIntakeChange(load);
    return () => {
      alive = false;
      off();
      offDeep();
    };
  }, []);

  const filled = memoryFilledCount(mem);
  const lines = memoryLineCount(mem);

  function startEdit() {
    setDraft({ ...mem, notes: mem.notes });
    setEditing(true);
    setSaved(false);
  }

  function saveEdit() {
    const next = updateStoreMemory({
      industry: draft.industry,
      area: draft.area,
      years: draft.years,
      products: draft.products,
      reviewCount: draft.reviewCount,
      praise: draft.praise,
      regulars: draft.regulars,
      hesitation: draft.hesitation,
      channels: draft.channels,
      goal3m: draft.goal3m,
      burden: draft.burden,
      wish: draft.wish,
    });
    setMem(next);
    setEditing(false);
    setSaved(true);
  }

  function addNote() {
    const text = note.trim();
    if (!text) return;
    const next = addMemoryNote(text, "manual");
    setMem(next);
    setNote("");
    setSaved(true);
  }

  async function onCaptureFile(file: File | null | undefined) {
    if (!file) return;
    setCaptureBusy(true);
    setCaptureMsg("");
    setSaved(false);
    try {
      const dataUrl = await fileToDataUrl(file, 1280);
      const res = await fetch("/api/memory/parse", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ image: dataUrl }),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        line?: string;
        kind?: string;
        message?: string;
      };
      if (d.ok && d.line) {
        setCaptureLine(d.line.slice(0, 120));
        setCaptureKind(d.kind === "faq" ? "faq" : d.kind === "praise" ? "praise" : "review");
        setCaptureOpen(true);
        setCaptureMsg("캡처에서 1줄을 뽑았어요. 확인하거나 고친 뒤 [기억에 추가]를 누르세요.");
      } else {
        setCaptureOpen(false);
        setCaptureMsg(d.message || "캡처를 읽지 못했어요. 아래 칸에 한 줄로 직접 적어 주세요.");
      }
    } catch {
      setCaptureOpen(false);
      setCaptureMsg("캡처를 읽지 못했어요. 아래 칸에 한 줄로 직접 적어 주세요.");
    } finally {
      setCaptureBusy(false);
    }
  }

  function saveCapture() {
    const text = captureLine.trim();
    if (!text) return;
    const next = addMemoryNote(text, "capture");
    setMem(next);
    setCaptureOpen(false);
    setCaptureLine("");
    setCaptureMsg("✓ 캡처에서 뽑은 1줄을 기억 카드에 추가했어요.");
    setSaved(true);
  }

  return (
    <section
      aria-label="내 가게 기억 카드"
      className={`rounded-2xl border border-[#F1E3EA] bg-white p-4 shadow-[0_10px_28px_-20px_rgba(36,18,54,0.35),0_1px_2px_rgba(36,18,54,0.04)] ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-[17px] leading-none" aria-hidden>
            🧠
          </span>
          <h2 className="text-[15.5px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
            내 가게 기억 카드
          </h2>
          <span className="rounded-full bg-[#FDE9F1] px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap text-[#A82A66]">
            {storeName}
          </span>
        </div>
        <span className="text-[11.5px] font-bold whitespace-nowrap text-[#7A6787] tabular-nums">
          {ready ? `${filled}/${MEMORY_FIELDS.length}칸 · 기억 ${lines}줄` : "불러오는 중"}
        </span>
      </div>
      <p className="mt-1 text-[12px] leading-[1.45] text-[#7A6787]">
        여기 적은 사실만 AI가 씁니다. 없는 숫자는 지어내지 않아요.
      </p>

      {!editing && (
        <Link
          href="/deep-intake"
          className="mt-2.5 flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[#F2DFE8] bg-[#FDF5F8] px-3 py-2 text-[12.5px] leading-snug font-extrabold tracking-[-0.015em] text-[#8E2456] transition hover:border-[#F2A6BE] active:scale-[0.99]"
        >
          <span className="min-w-0 break-keep">
            📋 심층 질문지(23문항) {deepDone ? "수정하기" : "채우기"}
          </span>
          <span aria-hidden className="shrink-0 font-extrabold">
            →
          </span>
        </Link>
      )}

      {!editing && (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-1.5">
            {MEMORY_FIELDS.filter((f) => f.key !== "area" && f.key !== "years").map((f) => (
              <div
                key={f.key}
                className={`min-w-0 rounded-xl bg-[#FBF7F9] px-2.5 py-2 ${
                  f.key === "burden" ? "col-span-2" : ""
                }`}
              >
                <dt className="text-[10.5px] leading-none font-bold text-[#9A85A6]">
                  {f.label}
                </dt>
                <dd
                  className={`mt-1 text-[12.5px] leading-snug font-semibold text-ink ${
                    f.key === "burden" ? "line-clamp-4 break-keep" : "truncate"
                  }`}
                >
                  {mem[f.key]?.trim() || <span className="font-normal text-ink/35">아직 없음</span>}
                </dd>
              </div>
            ))}
          </dl>

          {mem.notes.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1.5">
              {mem.notes
                .slice(-4)
                .reverse()
                .map((n) => (
                  <li
                    key={n.id}
                    className="flex items-start gap-2 rounded-xl border border-[#F2DFE8] bg-white px-2.5 py-2 text-[12px] leading-snug text-ink/80"
                  >
                    <span aria-hidden className="mt-0.5 text-[11px]">
                      {n.source === "capture" ? "📸" : "✏️"}
                    </span>
                    <span className="min-w-0 flex-1 break-keep">{n.text}</span>
                    <button
                      type="button"
                      onClick={() => setMem(removeMemoryNote(n.id))}
                      aria-label="이 기억 줄 지우기"
                      className="shrink-0 text-[11px] text-ink/35 hover:text-red-600"
                    >
                      ✕
                    </button>
                  </li>
                ))}
            </ul>
          )}

          <div className="mt-3 flex gap-1.5">
            <input
              type="text"
              value={note}
              maxLength={120}
              onChange={(e) => {
                setNote(e.target.value);
                setSaved(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") addNote();
              }}
              placeholder="오늘 새 후기 / 들은 칭찬 / 손님 질문 1줄"
              aria-label="기억 카드에 오늘 재료 1줄 추가"
              className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[13px] font-medium outline-none placeholder:text-ink/35 focus:border-mint"
            />
            <button
              type="button"
              onClick={addNote}
              disabled={!note.trim()}
              className="h-10 shrink-0 rounded-xl bg-navy px-3 text-[12.5px] font-bold text-white disabled:opacity-40"
            >
              기억에 추가
            </button>
          </div>

          <div className="mt-2">
            <label
              className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#F2A6BE] bg-[#FDF5F8] px-3 py-2 text-[12.5px] font-extrabold tracking-[-0.01em] text-[#A82A66] transition hover:brightness-95 active:scale-[0.99] ${
                captureBusy ? "opacity-60" : ""
              }`}
            >
              <span aria-hidden>📷</span>
              {captureBusy ? "캡처를 읽는 중…" : "후기 캡처로 자동 추가"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={captureBusy}
                className="sr-only"
                onChange={(e) => {
                  void onCaptureFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {captureMsg && (
              <p role="status" className="mt-1.5 text-[11.5px] leading-snug font-semibold text-[#7A6787]">
                {captureMsg}
              </p>
            )}
            {captureOpen && (
              <div className="mt-2 rounded-xl border border-[#F2DFE8] bg-[#FFF7FA] p-2.5">
                <p className="text-[11px] font-bold text-[#A82A66]">
                  {CAPTURE_KIND_LABEL[captureKind]} · 캡처에서 뽑은 1줄 (고쳐도 돼요)
                </p>
                <div className="mt-1.5 flex gap-1.5">
                  <input
                    type="text"
                    value={captureLine}
                    maxLength={120}
                    onChange={(e) => setCaptureLine(e.target.value)}
                    aria-label="캡처에서 뽑은 기억 1줄"
                    className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[13px] font-semibold outline-none focus:border-mint"
                  />
                  <button
                    type="button"
                    onClick={saveCapture}
                    disabled={!captureLine.trim()}
                    className="h-10 shrink-0 rounded-xl bg-navy px-3 text-[12.5px] font-bold text-white disabled:opacity-40"
                  >
                    기억에 추가
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={startEdit}
              className="text-[12px] font-bold text-mint-strong underline underline-offset-2"
            >
              10가지 기억 카드 편집
            </button>
            {saved && (
              <span role="status" className="text-[11.5px] font-bold text-mint-strong">
                ✓ 기억 카드에 저장했어요
              </span>
            )}
          </div>
        </>
      )}

      {editing && (
        <div className="mt-3 flex flex-col gap-2">
          {MEMORY_FIELDS.map((f) => (
            <label key={f.key} className="flex flex-col gap-1">
              <span className="text-[12px] font-bold text-ink/70">
                {f.no} {f.label}
              </span>
              <input
                type="text"
                value={draft[f.key as MemoryFieldKey]}
                maxLength={300}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, [f.key]: e.target.value }))
                }
                placeholder={f.placeholder}
                className="h-10 rounded-xl border border-line bg-white px-3 text-[13.5px] font-medium outline-none placeholder:text-ink/30 focus:border-mint"
              />
            </label>
          ))}
          <div className="mt-1 flex gap-2">
            <button
              type="button"
              onClick={saveEdit}
              className="h-11 flex-1 rounded-xl bg-navy text-[14px] font-bold text-white"
            >
              기억 카드 저장
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="h-11 rounded-xl border border-line px-4 text-[14px] font-semibold text-ink/70"
            >
              닫기
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
