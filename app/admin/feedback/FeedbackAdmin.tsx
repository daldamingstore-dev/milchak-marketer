"use client";

import { useEffect, useState } from "react";
import { authHeader } from "@/lib/supabase/client";
import {
  FEEDBACK_SOURCES,
  FEEDBACK_STATUSES,
  SOURCE_LABELS,
  STATUS_LABELS,
  type FeedbackItem,
  type FeedbackSource,
  type FeedbackStatus,
} from "@/lib/feedback";

type State =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error" }
  | { status: "ready"; items: FeedbackItem[] };

async function load(source: string, status: string): Promise<State> {
  try {
    const params = new URLSearchParams();
    if (source) params.set("source", source);
    if (status) params.set("status", status);
    const res = await fetch(`/api/admin/feedback?${params}`, {
      headers: await authHeader(),
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) return { status: "forbidden" };
    const data = (await res.json()) as { ok?: boolean; items?: FeedbackItem[] };
    if (!data.ok || !Array.isArray(data.items)) return { status: "error" };
    return { status: "ready", items: data.items };
  } catch {
    return { status: "error" };
  }
}

function formatTime(at: string): string {
  const d = new Date(at);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" });
}

// 엑셀에서 수식으로 읽히지 않게 막고(=,+,-,@ 로 시작), 따옴표로 감쌉니다.
function csvCell(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(items: FeedbackItem[]) {
  const header = ["id", "작성(KST)", "출처", "상태", "회원", "내용"];
  const rows = items.map((it) => [
    String(it.id),
    formatTime(it.created_at),
    SOURCE_LABELS[it.source] ?? it.source,
    STATUS_LABELS[it.status] ?? it.status,
    it.member ? "회원" : "비회원",
    it.content,
  ]);
  // 엑셀이 한글을 깨뜨리지 않도록 BOM을 붙입니다.
  const text = "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  a.href = url;
  a.download = `feedback-${today}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const selectClass =
  "h-11 rounded-xl border border-ink/15 bg-white px-3 text-[15px] outline-none focus:border-point";

export default function FeedbackAdmin() {
  const [source, setSource] = useState<"" | FeedbackSource>("");
  const [status, setStatus] = useState<"" | FeedbackStatus>("");
  const [state, setState] = useState<State>({ status: "loading" });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    load(source, status).then((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
    };
  }, [source, status, reload]);

  async function markReviewed(id: number, next: FeedbackStatus) {
    const res = await fetch("/api/admin/feedback", {
      method: "PATCH",
      headers: { "content-type": "application/json", ...(await authHeader()) },
      body: JSON.stringify({ id, status: next }),
    }).catch(() => null);
    if (res?.ok) setReload((n) => n + 1);
  }

  return (
    <section className="pb-12">
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <select
          aria-label="출처"
          value={source}
          onChange={(e) => setSource(e.target.value as "" | FeedbackSource)}
          className={selectClass}
        >
          <option value="">출처 전체</option>
          {FEEDBACK_SOURCES.map((s) => (
            <option key={s} value={s}>
              {SOURCE_LABELS[s]}
            </option>
          ))}
        </select>
        <select
          aria-label="상태"
          value={status}
          onChange={(e) => setStatus(e.target.value as "" | FeedbackStatus)}
          className={selectClass}
        >
          <option value="">상태 전체</option>
          {FEEDBACK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={state.status !== "ready" || state.items.length === 0}
          onClick={() => state.status === "ready" && downloadCsv(state.items)}
          className="ml-auto h-11 rounded-xl bg-point px-4 text-[15px] font-semibold text-white disabled:bg-ink/15 disabled:text-ink/40"
        >
          CSV 내려받기
        </button>
      </div>

      <div className="mt-4">
        {state.status === "loading" && <p className="py-10 text-center text-ink/60">불러오는 중…</p>}
        {state.status === "forbidden" && (
          <p className="rounded-xl bg-ink/5 p-4 text-[16px] text-ink/70">운영자만 볼 수 있는 화면이에요.</p>
        )}
        {state.status === "error" && (
          <p className="rounded-xl bg-red-50 p-4 text-[16px] text-red-800">
            목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.
          </p>
        )}
        {state.status === "ready" && state.items.length === 0 && (
          <p className="rounded-xl border border-dashed border-ink/15 p-6 text-center text-ink/60">
            조건에 맞는 의견이 없어요.
          </p>
        )}
        {state.status === "ready" && state.items.length > 0 && (
          <>
            <p className="mb-2 text-[14px] text-ink/50">{state.items.length}건</p>
            <ul className="flex flex-col gap-2">
              {state.items.map((it) => (
                <li key={it.id} className="rounded-xl border border-line bg-white shadow-sm p-4">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="rounded-full bg-point-soft px-2 py-0.5 text-point-strong">
                      {SOURCE_LABELS[it.source] ?? it.source}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        it.status === "new" ? "bg-ink text-white" : "bg-ink/10 text-ink/60"
                      }`}
                    >
                      {STATUS_LABELS[it.status] ?? it.status}
                    </span>
                    <span className="text-ink/50">{it.member ? "회원" : "비회원"}</span>
                    <span className="ml-auto text-ink/50">{formatTime(it.created_at)}</span>
                  </div>
                  <p className="mt-2 text-[16px] leading-relaxed whitespace-pre-wrap">{it.content}</p>
                  <button
                    type="button"
                    onClick={() => markReviewed(it.id, it.status === "new" ? "reviewed" : "new")}
                    className="mt-2 h-10 rounded-lg border border-ink/15 px-3 text-[14px] font-semibold active:bg-ink/5"
                  >
                    {it.status === "new" ? "확인함으로 표시" : "새 의견으로 되돌리기"}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
