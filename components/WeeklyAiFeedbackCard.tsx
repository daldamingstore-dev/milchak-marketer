"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AREA_LABEL, BOTTLENECK_TYPES, weakestAreaOf } from "@/lib/checkup";
import { PLATFORM_LABELS, diffMetrics, readMetrics } from "@/lib/metrics";
import { currentMatrixSummaryPayload } from "@/lib/matrixChecks";
import { readLocalCheckups } from "@/lib/redesignLocal";
import { authHeader } from "@/lib/supabase/client";
import { useEntitlement } from "@/lib/useEntitlement";
import { announceRemaining } from "@/lib/usageEvents";
import {
  WEEKLY_TREND_LABEL,
  currentWeekKey,
  latestWeeklyFeedback,
} from "@/lib/weeklyFeedback";
import {
  readStoredWeeklyAiFeedback,
  saveStoredWeeklyAiFeedback,
  type StoredWeeklyAiFeedback,
  type WeeklyAiFeedbackReport,
} from "@/lib/weeklyAiFeedback";
import type { CheckupArea } from "@/types";

// ⑥ 주간 AI 성과 피드백 리포트 카드 (/tracker)
// - 이번 주 캡처 수치 · 직전 대비 변화 · 매트릭스 실행 체크 · 10초 체크 · 최신 100점 진단을 모아
//   POST /api/weekly-feedback 으로 주간 리포트(summary · wins · bottlenecks · nextAction · redesignHint)를 받습니다.
// - 결과는 localStorage 에 저장되고, 다음 주 원고·글감 프롬프트의 [재진단 · 다음 전략 재설계] 블록에 자동으로 들어갑니다.
// - 프로·VIP·대표 전용 (라이트는 업그레이드 안내, 7일 무료 체험은 1회 체험).

const card =
  "rounded-2xl border border-[#E7D8F2] bg-white p-5 shadow-sm lg:p-6";

interface ApiResponse {
  ok?: boolean;
  fallback?: boolean;
  locked?: boolean;
  limitReached?: boolean;
  upgradeTo?: string;
  trialLimitReached?: boolean;
  weekOf?: string;
  report?: WeeklyAiFeedbackReport;
  remaining?: number;
  message?: string;
}

function weekText(weekOf: string): string {
  if (!weekOf) return "";
  const d = new Date(`${weekOf}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return weekOf;
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 주`;
}

export default function WeeklyAiFeedbackCard() {
  const ent = useEntitlement();
  const [report, setReport] = useState<StoredWeeklyAiFeedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [upgrade, setUpgrade] = useState(false);

  useEffect(() => {
    Promise.resolve().then(() => setReport(readStoredWeeklyAiFeedback()));
  }, []);

  const planReady = ent.status === "active";
  const lockedByPlan = planReady && ent.plan === "light";
  const canUse = planReady && !lockedByPlan;

  async function run() {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setUpgrade(false);
    const weekOf = currentWeekKey();
    const list = readMetrics();
    const recent = list.slice(-5).map((m) => ({
      platform: PLATFORM_LABELS[m.platform],
      views: m.views,
      likes: m.likes,
      comments: m.comments,
      saves: m.saves,
      shares: m.shares,
      reach: m.reach,
      inquiries_or_clicks: m.inquiries_or_clicks,
      note_quote: m.note_quote,
      at: m.at,
    }));
    const diff =
      list.length >= 2
        ? diffMetrics(list[list.length - 2], list[list.length - 1]).map((c) => ({
            label: c.label,
            before: c.before,
            after: c.after,
            diff: c.diff,
            unit: c.unit,
          }))
        : [];
    const matrix = currentMatrixSummaryPayload();
    const fb = latestWeeklyFeedback();
    const rec = readLocalCheckups()[0] ?? null;
    const weakestArea: CheckupArea | null = rec
      ? weakestAreaOf(rec.areas)
      : null;
    const checkupSummary =
      rec && weakestArea
        ? `${rec.total}점/100 (유입 ${rec.areas.inflow} · 신뢰 ${rec.areas.trust} · 전환 ${rec.areas.conversion}) · 병목 ${BOTTLENECK_TYPES[rec.type].label} · 약한 영역 ${AREA_LABEL[weakestArea]}`
        : "";
    try {
      const res = await fetch("/api/weekly-feedback", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(await authHeader()),
        },
        body: JSON.stringify({
          weekOf,
          metrics: recent,
          diffMetrics: diff,
          matrixCheckSummary: matrix,
          weeklyFeedback: fb
            ? {
                weekOf: fb.weekOf,
                trend: fb.trend,
                bestTopic: fb.bestTopic,
                savedAt: fb.savedAt,
              }
            : null,
          checkupSummary,
          weakestArea,
        }),
        signal: AbortSignal.timeout(60_000),
      });
      const d = (await res.json()) as ApiResponse;
      announceRemaining(d.remaining);
      if (d.locked) {
        setUpgrade(true);
        setNotice(
          d.message ||
            "주간 AI 성과 피드백 리포트는 프로·VIP 전용이에요. 프로로 올리면 매주 받을 수 있어요.",
        );
        return;
      }
      if (d.report) {
        const saved = saveStoredWeeklyAiFeedback({
          summary: d.report.summary,
          wins: d.report.wins ?? [],
          bottlenecks: d.report.bottlenecks ?? [],
          nextAction: d.report.nextAction,
          redesignHint: d.report.redesignHint,
          weekOf: d.weekOf || weekOf,
          source: d.ok ? "ai" : "rule",
        });
        if (saved) setReport(saved);
      }
      setNotice(
        d.message ||
          (d.ok
            ? "✓ 주간 AI 성과 피드백 리포트를 받았어요. 다음 주 원고·글감에 자동으로 반영돼요."
            : d.report
              ? "규칙 기반 요약으로 대신했어요. 한도는 차감되지 않았어요."
              : "지금은 리포트를 받지 못했어요. 잠시 뒤 다시 눌러 주세요."),
      );
    } catch {
      setNotice("연결이 원활하지 않아요. 잠시 뒤 다시 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="주간 AI 성과 피드백 리포트" className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[19px] leading-snug font-extrabold tracking-[-0.02em]">
          🤖 주간 AI 성과 피드백 리포트
        </h2>
        <span className="rounded-full bg-[#F3EAFB] px-2.5 py-1 text-[11px] font-bold whitespace-nowrap text-[#6E3F90]">
          프로·VIP · 주 1회 · AI 1회 차감
        </span>
      </div>
      <p className="mt-1 text-[13px] leading-relaxed text-ink/60">
        이번 주 캡처 수치 · 직전 대비 변화 · 매트릭스 실행 체크 · 10초 체크 · 100점 진단을
        모아 AI가 <b className="text-ink">요약 · 성공 · 병목 · 다음 행동 · 재설계 힌트</b>를
        정리해요. 받은 리포트는 다음 주 원고·글감의{" "}
        <b className="text-ink">[재진단 · 다음 전략 재설계]</b> 블록에 자동으로 들어가요.
      </p>

      {lockedByPlan && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-900">
          지금은 <b>라이트 플랜</b>이에요. 주간 AI 성과 피드백 리포트와 다음 주 자동 처방은{" "}
          <b>프로·VIP</b>에서 열려요.{" "}
          <Link href="/pricing" className="font-bold underline">
            프로 요금제 보기 →
          </Link>
        </p>
      )}
      {!planReady && ent.status !== "loading" && (
        <p className="mt-3 rounded-xl border border-line bg-bg px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink/70">
          초대 쿠폰으로 7일 무료 체험을 시작하면 주간 AI 피드백을 체험할 수 있어요.{" "}
          <Link href="/pricing" className="font-bold text-mint-strong underline">
            요금제·체험 안내 →
          </Link>
        </p>
      )}

      {canUse && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void run()}
            disabled={busy}
            className="h-12 rounded-xl bg-navy px-4 text-[14.5px] font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
          >
            {busy ? "이번 주 성과를 정리하는 중… (최대 30초)" : "주간 AI 피드백 받기"}
          </button>
          <span className="text-[11.5px] leading-snug text-ink/45">
            실패하면 규칙 기반 요약으로 대신하고 한도는 차감하지 않아요.
          </span>
        </div>
      )}

      {notice && (
        <p
          role="status"
          className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[12.5px] leading-snug font-semibold text-ink/75"
        >
          {notice}
          {upgrade && (
            <>
              {" "}
              <Link href="/pricing" className="font-bold text-mint-strong underline">
                프로 요금제 보기 →
              </Link>
            </>
          )}
        </p>
      )}

      {report && (
        <div className="mt-4 rounded-2xl border border-[#E7D8F2] bg-[#FBF8FD] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] font-bold text-[#6E3F90]">
              {weekText(report.weekOf)} ·{" "}
              {report.source === "ai" ? "AI 리포트" : "규칙 기반 요약"}
            </p>
            {report.at && (
              <span className="text-[11px] text-ink/40">
                {new Date(report.at).toLocaleString("ko-KR", {
                  month: "numeric",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            )}
          </div>
          <p className="mt-2 text-[14.5px] leading-relaxed font-semibold break-keep text-ink">
            {report.summary}
          </p>

          {report.wins.length > 0 && (
            <div className="mt-3">
              <p className="text-[12.5px] font-extrabold text-mint-strong">✅ 이번 주 성공</p>
              <ul className="mt-1 flex flex-col gap-1">
                {report.wins.map((w) => (
                  <li key={w} className="flex gap-1.5 text-[13px] leading-snug text-ink/80">
                    <span aria-hidden className="text-mint-strong">·</span>
                    <span className="break-keep">{w}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.bottlenecks.length > 0 && (
            <div className="mt-3">
              <p className="text-[12.5px] font-extrabold text-[#A82A66]">⚠️ 이번 주 병목</p>
              <ul className="mt-1 flex flex-col gap-1">
                {report.bottlenecks.map((b) => (
                  <li key={b} className="flex gap-1.5 text-[13px] leading-snug text-ink/80">
                    <span aria-hidden className="text-[#A82A66]">·</span>
                    <span className="break-keep">{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.nextAction && (
            <p className="mt-3 rounded-xl bg-navy px-3.5 py-2.5 text-[13.5px] leading-snug font-bold break-keep text-white">
              🎯 이번 주 다음 행동 · {report.nextAction}
            </p>
          )}
          {report.redesignHint && (
            <p className="mt-2 rounded-xl border border-[#F2DFE8] bg-white px-3.5 py-2.5 text-[12.5px] leading-relaxed font-semibold break-keep text-[#A82A66]">
              ↻ 재설계 힌트 · {report.redesignHint}
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/photo"
              className="inline-flex h-10 items-center rounded-xl bg-[#E23D8B] px-3.5 text-[13px] font-bold text-white shadow-sm hover:brightness-105"
            >
              다음 원고에 반영하고 만들기 →
            </Link>
            <Link
              href="/studio"
              className="inline-flex h-10 items-center rounded-xl border border-line bg-white px-3.5 text-[13px] font-semibold text-ink hover:bg-slate-50"
            >
              다음 주 글감 추천 →
            </Link>
          </div>
          <p className="mt-2 text-[11.5px] leading-snug text-ink/45">
            이 리포트는 다음 주 원고·글감 프롬프트의 [재진단 · 다음 전략 재설계] 블록으로
            자동 주입돼요. (지난주 체감:{" "}
            {latestWeeklyFeedback()
              ? WEEKLY_TREND_LABEL[latestWeeklyFeedback()!.trend]
              : "아직 체크 전"}
            )
          </p>
        </div>
      )}
    </section>
  );
}
