"use client";

import { useEffect, useState } from "react";
import { printFeedbackReport, type FeedbackReportPdfInput } from "@/lib/feedbackReportHtml";
import { authHeader } from "@/lib/supabase/client";

// 대표 전용 /admin · 📄 고객 PDF 리포트 발행 기록 (2027-01-01 P2)
// - 고객이 프로(2쪽 요약)·VIP(5쪽 풀 컨설팅) PDF를 받을 때마다 /api/report/log 가 남긴 기록을 보여 줍니다.
// - '같은 리포트 다시 열기' → 그때 고객이 받은 그대로의 snapshot 을 다시 인쇄 창(→ PDF 저장)으로 엽니다.
// - 018_report_logs.sql 전이어도 크래시 없이 안내 문구만 보여 줍니다.

const card = "rounded-2xl border border-line bg-white shadow-sm";
const btn =
  "h-9 rounded-lg border border-line bg-white px-2.5 text-[12px] font-semibold shadow-sm hover:bg-slate-50 disabled:opacity-40";

interface ReportLogRow {
  id: number;
  email: string;
  plan: string;
  reportType: string;
  variant: "summary" | "full";
  storeName: string;
  createdAt: string;
}

const PLAN_TEXT: Record<string, string> = {
  pro: "프로",
  vip: "VIP 올인원",
  admin: "대표 계정",
};

const TYPE_TEXT: Record<string, string> = {
  pro_summary: "프로 · 2쪽 요약 (100점 진단표 + 4주 로드맵)",
  vip_full: "VIP · 5쪽 풀 컨설팅 보고서",
};

function fmtDateTime(iso: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function fetchReports(): Promise<{
  rows: ReportLogRow[];
  ready: boolean;
  error?: string;
}> {
  try {
    const res = await fetch("/api/admin/reports", {
      headers: await authHeader(),
      cache: "no-store",
    });
    const d = (await res.json()) as {
      ok?: boolean;
      dbReady?: boolean;
      reports?: ReportLogRow[];
      message?: string;
    };
    return {
      rows: Array.isArray(d.reports) ? d.reports : [],
      ready: d.dbReady !== false,
      error: d.ok === false ? d.message ?? "발행 기록을 불러오지 못했어요." : undefined,
    };
  } catch {
    return { rows: [], ready: true, error: "발행 기록을 불러오지 못했어요." };
  }
}

export default function ReportLogsAdmin() {
  const [rows, setRows] = useState<ReportLogRow[]>([]);
  const [ready, setReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetchReports().then((r) => {
      if (!alive) return;
      setRows(r.rows);
      setReady(r.ready);
      if (r.error) setNotice(r.error);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function refresh() {
    setNotice("");
    const r = await fetchReports();
    setRows(r.rows);
    setReady(r.ready);
    if (r.error) setNotice(r.error);
  }

  async function reopen(id: number) {
    setBusyId(id);
    setNotice("");
    try {
      const res = await fetch(`/api/admin/reports?id=${id}`, {
        headers: await authHeader(),
        cache: "no-store",
      });
      const d = (await res.json()) as {
        ok?: boolean;
        report?: { snapshot?: FeedbackReportPdfInput; variant?: "summary" | "full" };
        message?: string;
      };
      const snap = d.report?.snapshot;
      if (!d.ok || !snap || typeof snap !== "object") {
        setNotice(d.message || "리포트를 열 수 없어요.");
        return;
      }
      printFeedbackReport(snap, d.report?.variant === "full" ? "full" : "summary");
      setNotice("같은 리포트를 인쇄 창으로 열었어요. 인쇄 대상에서 ‘PDF로 저장’을 고르세요.");
    } catch {
      setNotice("리포트를 열지 못했어요.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className={`${card} p-5`} aria-labelledby="report-logs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="report-logs" className="text-[17px] font-bold">
          📄 고객 PDF 리포트 발행 기록
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-ink/45">최신순 · {rows.length}건</span>
          <button type="button" onClick={() => void refresh()} className={btn}>
            ↻ 새로고침
          </button>
        </div>
      </div>
      <p className="mt-1.5 text-[12px] leading-relaxed text-ink/50">
        고객이 프로·VIP PDF 리포트를 받을 때마다 자동으로 쌓여요. ‘같은 리포트 다시 열기’를 누르면 그때
        고객이 받은 그대로의 내용을 다시 인쇄·PDF 저장할 수 있어요.
      </p>
      {!ready && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[12.5px] leading-relaxed text-amber-900">
          발행 기록 표가 아직 없어요. Supabase SQL 편집기에서{" "}
          <code className="rounded bg-white/70 px-1 font-mono text-[11.5px]">
            supabase/migrations/018_report_logs.sql
          </code>
          을 실행하면 여기에 기록이 쌓입니다. (고객 PDF 받기는 지금도 그대로 열려요)
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="mt-2 rounded-lg bg-mint-soft px-3 py-2 text-[12.5px] leading-relaxed font-semibold text-mint-strong"
        >
          {notice}
        </p>
      )}
      {loading ? (
        <p className="mt-3 text-[13px] text-ink/50">불러오는 중…</p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-[13.5px] text-ink/55">아직 고객이 받은 PDF 리포트가 없어요.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-[13px]">
            <thead className="bg-slate-50 text-[12px] text-ink/55">
              <tr>
                <th className="px-3 py-2 font-semibold">회원 이메일</th>
                <th className="px-3 py-2 font-semibold">플랜</th>
                <th className="px-3 py-2 font-semibold">리포트 유형</th>
                <th className="px-3 py-2 font-semibold">발행 시각</th>
                <th className="px-3 py-2 text-right font-semibold">다시 보기</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-ink">{r.email}</p>
                    {r.storeName && <p className="text-[11.5px] text-ink/50">{r.storeName}</p>}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded-full bg-navy px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-mint">
                      {PLAN_TEXT[r.plan] ?? r.plan}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[12.5px]">
                    {TYPE_TEXT[r.reportType] ?? r.reportType}
                  </td>
                  <td className="px-3 py-2.5 text-[12px] whitespace-nowrap text-ink/60 tabular-nums">
                    {fmtDateTime(r.createdAt)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void reopen(r.id)}
                      className={`${btn} whitespace-nowrap`}
                    >
                      {busyId === r.id ? "여는 중…" : "📄 같은 리포트 다시 열기"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
