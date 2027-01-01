"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { authHeader } from "@/lib/supabase/client";
import { copyText } from "@/lib/clipboard";
import { BOTTLENECK_TYPES, CHECKUP_QUESTION_MAP } from "@/lib/checkup";
import { LEAN_CANVAS_QUESTIONS } from "@/lib/leanCanvas";
import { printFeedbackReport } from "@/lib/feedbackReportHtml";
import ReportLogsAdmin from "./ReportLogsAdmin";
import MemberDetailDrawer from "./MemberDetailDrawer";
import type { BottleneckType, CheckupQuestionId } from "@/types";

// 대표 전용 /admin — 회원 이용권 On/Off · 만료일 연장 · 쿠폰 코드 발급/현황 · 요금제 결제 신청 1클릭 승인.
// 011 SQL 마이그레이션 전이면 dbReady:false 안내를 보여 주고 크래시 없이 넘어갑니다.

const card = "rounded-2xl border border-line bg-white shadow-sm";
const btn =
  "h-9 rounded-lg border border-line bg-white px-2.5 text-[12px] font-semibold shadow-sm hover:bg-slate-50 disabled:opacity-40";
const btnDark =
  "h-9 rounded-lg bg-navy px-3 text-[12px] font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-40";

interface MemberCheckupDetail {
  createdAt: string;
  timing: string;
  total: number | null;
  areas: Record<string, number> | null;
  bottleneckType: string | null;
  weeklyInquiries: number | null;
  memo: string;
  scores: Record<string, number> | null;
  store: {
    name: string;
    industryKey: string;
    industryCustom: string;
    area: string;
    tenure: string;
    staff: string;
    marketingBudget: string;
  } | null;
  storeIndustry: string;
  dna: Record<string, number> | null;
  inflowType: string;
  strengthType: string;
  leanCanvas: Record<string, { choice: string; custom: string }> | null;
  compassAngle: number | null;
  dnaType: { emoji: string; name: string; tagline: string; strategy: string } | null;
  compass: {
    angle: number;
    zoneLabel: string;
    primaryChannel: string;
    secondChannel: string;
  } | null;
}

interface Member {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  plan: string | null;
  planLabel: string;
  status: "active" | "locked";
  entitlementStatus: string | null;
  source: string | null;
  expiresAt: string | null;
  daysLeft: number | null;
  isAdmin: boolean;
  storeName?: string;
  industry?: string;
  compassAngle?: number | null;
  dnaTypeName?: string;
  aiTotal?: number;
  aiMonth?: number;
  couponCode?: string;
  couponChannel?: string;
  /** 멀티 매장(2027-01-01): 매장 수/한도와 매장별 이름·최근 점수 (API 데이터 없으면 안전하게 1곳) */
  storeCount?: number;
  storeLimit?: number;
  stores?: { id: string; name: string; recentScore: number | null }[];
  latestCheckup?: MemberCheckupDetail | null;
}

interface Coupon {
  code: string;
  days: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string | null;
  note: string;
  createdAt: string;
  state: "active" | "off" | "expired" | "used_up";
}

interface RequestRow {
  id: number;
  userId: string;
  email: string;
  plan: "light" | "pro" | "vip";
  planLabel: string;
  price: number;
  note: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  processedAt: string | null;
}

interface ChannelStat {
  prefix: string;
  label: string;
  couponUsers: number;
  paidUsers: number;
  rate: number | null;
}

interface ChannelStatsData {
  channels: ChannelStat[];
  total: { couponUsers: number; paidUsers: number; rate: number | null };
}

function fmt(iso: string | null): string {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" });
}

const STATE_LABEL: Record<Coupon["state"], string> = {
  active: "사용 가능",
  off: "꺼짐",
  expired: "기간 만료",
  used_up: "소진",
};

// 유입 채널 빠른 선택 칩 — 누르면 코드 앞부분(prefix)과 메모에 자동 반영
export const COUPON_CHANNELS = [
  { prefix: "CARD-", label: "명함 구매" },
  { prefix: "CLASS-", label: "강의·수강생" },
  { prefix: "EDU-", label: "소셜에듀텍" },
  { prefix: "CONSULT-", label: "1:1 컨설팅" },
  { prefix: "INSTA-", label: "인스타·SNS" },
  { prefix: "VIP-", label: "VIP 초대" },
] as const;

function couponChannelOf(code: string): { prefix: string; label: string } | null {
  const upper = code.toUpperCase();
  return COUPON_CHANNELS.find((c) => upper.startsWith(c.prefix)) ?? null;
}

interface FeedbackRoadmapRow {
  week: string;
  focus: string;
  task: string;
}

interface FeedbackReport {
  overview?: string;
  strengths: string;
  bottleneck: string;
  solution: string;
  actions: string[];
  roadmap?: FeedbackRoadmapRow[];
  clientMessage: string;
}

/** 회원별 '진단 상세 보기' 펼침 패널 — 최신 진단 상세 + 편집 가능한 AI 1:1 피드백 초안 + PDF 저장(관리자 전용) */
function CheckupDetailPanel({
  detail,
  memberId,
  storeLabel,
}: {
  detail: MemberCheckupDetail;
  memberId: string;
  storeLabel: string;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [report, setReport] = useState<FeedbackReport | null>(null);
  const [fullText, setFullText] = useState("");
  const [copied, setCopied] = useState<"" | "all" | "client">("");

  const dateStr = detail.createdAt
    ? new Date(detail.createdAt).toLocaleString("ko-KR", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  const bt = detail.bottleneckType
    ? BOTTLENECK_TYPES[detail.bottleneckType as BottleneckType]
    : null;
  const s = detail.store;
  const timingLabel = detail.timing === "after" ? "4주차 After" : "1주차 Before";

  function patchReport(patch: Partial<FeedbackReport>) {
    setReport((prev) => (prev ? { ...prev, ...patch } : prev));
    setCopied("");
  }

  function patchAction(i: number, value: string) {
    setReport((prev) => {
      if (!prev) return prev;
      const actions = [...prev.actions];
      actions[i] = value;
      return { ...prev, actions };
    });
    setCopied("");
  }

  async function makeDraft() {
    setBusy(true);
    setErr("");
    setCopied("");
    try {
      const res = await fetch("/api/admin/feedback-draft", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ userId: memberId }),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        report?: FeedbackReport;
        text?: string;
        message?: string;
      };
      if (!d.ok || !d.report) {
        setErr(d.message || "초안을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.");
        return;
      }
      setReport(d.report);
      setFullText(d.text || "");
    } catch {
      setErr("초안을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function copyAll() {
    if (!report) return;
    const text =
      fullText ||
      [
        "[밀착마케터 1:1 서면 피드백 초안]",
        "",
        "🧭 종합 총평",
        report.overview || "",
        "",
        "📊 1) 강점",
        report.strengths,
        "",
        "⚠️ 2) 핵심 약점·병목",
        report.bottleneck,
        "",
        "🎯 3) 대표님용 컨설팅 확답 & 실행 해결책",
        report.solution,
        ...report.actions.map((a, i) => `- 실행 ${i + 1}. ${a}`),
        ...(report.roadmap?.length
          ? ["", "🗓️ 4주 실행 로드맵", ...report.roadmap.map((w) => `- ${w.week} · ${w.focus} → ${w.task}`)]
          : []),
        "",
        "💌 4) 고객 전달용 1:1 서면 피드백 초안",
        report.clientMessage,
      ].join("\n");
    const ok = await copyText(text);
    setCopied(ok ? "all" : "");
  }

  function pdfInput() {
    if (!report) return null;
    return {
      storeName: s?.name || storeLabel || "",
      industry: detail.storeIndustry || s?.industryKey || "",
      area: s?.area || "",
      ownerLabel: storeLabel,
      dateStr,
      timingLabel,
      total: detail.total,
      areas: detail.areas as { inflow?: number; trust?: number; conversion?: number } | null,
      bottleneckLabel: bt ? `${bt.emoji} ${bt.label}` : "",
      compassAngle: detail.compassAngle,
      dnaTypeName: detail.dnaType?.name ?? "",
      dnaTagline: detail.dnaType?.tagline ?? "",
      dnaStrategy: detail.dnaType?.strategy ?? "",
      zoneLabel: detail.compass?.zoneLabel ?? "",
      primaryChannel: detail.compass?.primaryChannel ?? "",
      secondChannel: detail.compass?.secondChannel ?? "",
      storeMeta: {
        tenure: s?.tenure ?? "",
        staff: s?.staff ?? "",
        marketingBudget: s?.marketingBudget ?? "",
      },
      lean: detail.leanCanvas ?? null,
      report,
    };
  }

  function savePdf(variant: "full" | "summary") {
    const input = pdfInput();
    if (!input) return;
    printFeedbackReport(input, variant);
  }

  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[14.5px] font-bold">
          🩺 최신 진단 상세{" "}
          <span className="text-[12px] font-normal text-ink/50">
            ({timingLabel}
            {dateStr ? ` · ${dateStr}` : ""})
          </span>
        </h3>
        {detail.total !== null && (
          <span className="rounded-full bg-navy px-2.5 py-1 text-[12px] font-bold text-white tabular-nums">
            {detail.total} / 100점
          </span>
        )}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {/* ① 가게 기본 정보 */}
        <section className="rounded-xl border border-line bg-slate-50 p-3.5">
          <p className="text-[12px] font-bold text-mint-strong">① 가게 기본 정보</p>
          {s ? (
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12.5px]">
              {[
                ["상호명", s.name || "–"],
                ["업종", detail.storeIndustry || s.industryKey || "–"],
                ["지역/상권", s.area || "–"],
                ["운영 기간", s.tenure || "–"],
                ["종사자 수", s.staff || "–"],
                ["월 마케팅 비용", s.marketingBudget || "–"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] font-semibold text-ink/45">{k}</dt>
                  <dd className="font-semibold break-keep text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-1.5 text-[12.5px] text-ink/50">가게 기본 정보가 없어요.</p>
          )}
        </section>

        {/* ② 100점 점수 · 병목 유형 */}
        <section className="rounded-xl border border-line bg-slate-50 p-3.5">
          <p className="text-[12px] font-bold text-mint-strong">② 100점 점수 · 병목 유형</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
            {detail.areas &&
              (
                [
                  ["유입", detail.areas.inflow, 30],
                  ["신뢰", detail.areas.trust, 40],
                  ["전환", detail.areas.conversion, 30],
                ] as [string, number | undefined, number][]
              ).map(([label, v, max]) => (
                <span
                  key={label}
                  className="rounded-full bg-white px-2.5 py-1 font-semibold text-ink ring-1 ring-line tabular-nums"
                >
                  {label} {Number(v ?? 0)}/{max}
                </span>
              ))}
            {bt && (
              <span
                className="rounded-full px-2.5 py-1 font-bold"
                style={{ background: bt.soft, color: bt.color }}
              >
                {bt.emoji} {bt.label}
              </span>
            )}
          </div>
          {bt && <p className="mt-1.5 text-[11.5px] leading-snug text-ink/55">{bt.tagline}</p>}
          {detail.scores && (
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11.5px] text-ink/70">
              {Object.entries(detail.scores).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2">
                  <span className="truncate">
                    {CHECKUP_QUESTION_MAP[k as CheckupQuestionId]?.title ?? k}
                  </span>
                  <b className="shrink-0 tabular-nums">{v}점</b>
                </div>
              ))}
            </div>
          )}
          {(detail.weeklyInquiries !== null || detail.memo) && (
            <p className="mt-2 text-[11.5px] leading-snug text-ink/60">
              {detail.weeklyInquiries !== null ? `최근 1주 문의 ${detail.weeklyInquiries}건` : ""}
              {detail.weeklyInquiries !== null && detail.memo ? " · " : ""}
              {detail.memo ? `고객 메모: ${detail.memo}` : ""}
            </p>
          )}
        </section>

        {/* ③ 밀착 나침반 각도 · 비즈니스 DNA */}
        <section className="rounded-xl border border-line bg-slate-50 p-3.5">
          <p className="text-[12px] font-bold text-mint-strong">③ 밀착 나침반 각도 · 비즈니스 DNA</p>
          {detail.compassAngle !== null && detail.dnaType ? (
            <>
              <p className="mt-2 text-[15px] leading-snug font-extrabold text-ink">
                {detail.compassAngle}° · {detail.dnaType.emoji} {detail.dnaType.name}
              </p>
              <p className="mt-0.5 text-[12px] text-ink/65">{detail.dnaType.tagline}</p>
              {detail.compass && (
                <p className="mt-1 text-[12px] text-ink/65">
                  {detail.compass.zoneLabel} · 1순위{" "}
                  <b className="text-ink">{detail.compass.primaryChannel}</b> · 2순위{" "}
                  {detail.compass.secondChannel}
                </p>
              )}
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink/55">
                1순위 채널 전략 · {detail.dnaType.strategy}
              </p>
            </>
          ) : (
            <p className="mt-1.5 text-[12.5px] text-ink/50">밀착 나침반 기록이 없어요.</p>
          )}
          {detail.dna && (
            <p className="mt-2 text-[11px] leading-relaxed text-ink/45 tabular-nums">
              DNA 응답:{" "}
              {Object.entries(detail.dna)
                .map(([k, v]) => `${k.toUpperCase()} ${v}`)
                .join(" · ")}
            </p>
          )}
        </section>

        {/* ④ 비즈니스 캔버스 응답 */}
        <section className="rounded-xl border border-line bg-slate-50 p-3.5">
          <p className="text-[12px] font-bold text-mint-strong">
            ④ 비즈니스 캔버스 응답 (칩 + 기타 직접 입력)
          </p>
          <div className="mt-2 grid gap-2">
            {LEAN_CANVAS_QUESTIONS.map((q) => {
              const ans = detail.leanCanvas?.[q.key];
              return (
                <div key={q.key} className="rounded-lg bg-white px-3 py-2 ring-1 ring-line">
                  <p className="text-[12px] font-bold text-ink">
                    {q.no} {q.title}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-1 text-[11.5px]">
                    <span className="font-semibold text-ink/45">칩 선택</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        ans?.choice ? "bg-mint-soft text-mint-strong" : "bg-slate-100 text-ink/40"
                      }`}
                    >
                      {ans?.choice || "선택 없음"}
                    </span>
                  </p>
                  <p className="mt-1 text-[11.5px] leading-snug">
                    <span className="font-semibold text-ink/45">기타(직접 입력) · </span>
                    <span className={ans?.custom ? "font-semibold text-ink" : "text-ink/40"}>
                      {ans?.custom || "–"}
                    </span>
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* 🤖 관리자 전용: AI 1:1 피드백 초안 뽑기 → 수정 → 복사 / PDF 저장 */}
      <section
        className="mt-4 rounded-xl border border-navy/15 bg-navy/[0.03] p-4"
        aria-label="AI 1:1 피드백 초안"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-bold text-ink">
              🤖 대표님용 AI 1:1 피드백 초안 뽑기{" "}
              <span className="rounded-full bg-navy px-1.5 py-0.5 text-[10px] font-bold text-mint">
                관리자 전용
              </span>
            </p>
            <p className="mt-0.5 text-[11.5px] text-ink/55">
              이 회원의 최신 진단(가게·100점·나침반·DNA·비즈니스 캔버스)만으로 4섹션 피드백 리포트를
              만듭니다. VIP 고객에게 보낼 1:1 서면 확답·카피 첨삭용. (VIP 5쪽 풀 컨설팅 보고서 · 프로 2쪽 요약)
            </p>
          </div>
          <button
            type="button"
            onClick={() => void makeDraft()}
            disabled={busy}
            className={`${btnDark} h-10 px-3.5 text-[12.5px]`}
          >
            {busy ? "AI가 초안을 쓰는 중…" : report ? "🤖 다시 뽑기" : "🤖 대표님용 AI 1:1 피드백 초안 뽑기"}
          </button>
        </div>
        {err && (
          <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[12.5px] font-semibold text-red-700">
            {err}
          </p>
        )}
        {report && (
          <div className="mt-3 flex flex-col gap-2.5">
            <p className="text-[11.5px] text-ink/55">
              초안이에요. 문구를 살짝 고친 뒤 복사하거나 PDF로 저장하세요. (AI 초안이므로 발송 전 대표님 확인)
            </p>
            {(report.overview !== undefined || true) && (
              <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
                <label className="text-[12.5px] font-bold text-ink" htmlFor={`fb-overview-${memberId}`}>
                  🧭 종합 총평
                </label>
                <textarea
                  id={`fb-overview-${memberId}`}
                  value={report.overview ?? ""}
                  onChange={(e) => patchReport({ overview: e.target.value })}
                  rows={2}
                  placeholder="진단을 한 문장으로 요약한 종합 총평"
                  className="mt-1 w-full resize-y rounded-lg border border-line bg-white p-2.5 text-[12.5px] leading-relaxed text-ink focus:border-navy focus:outline-none"
                />
              </div>
            )}
            <div className="rounded-xl border border-mint/40 bg-white p-3">
              <label className="text-[12.5px] font-bold text-ink" htmlFor={`fb-strengths-${memberId}`}>
                📊 1) 강점
              </label>
              <textarea
                id={`fb-strengths-${memberId}`}
                value={report.strengths}
                onChange={(e) => patchReport({ strengths: e.target.value })}
                rows={4}
                className="mt-1 w-full resize-y rounded-lg border border-line bg-slate-50 p-2.5 text-[12.5px] leading-relaxed text-ink focus:border-navy focus:bg-white focus:outline-none"
              />
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <label className="text-[12.5px] font-bold text-ink" htmlFor={`fb-bottleneck-${memberId}`}>
                ⚠️ 2) 핵심 약점·병목
              </label>
              <textarea
                id={`fb-bottleneck-${memberId}`}
                value={report.bottleneck}
                onChange={(e) => patchReport({ bottleneck: e.target.value })}
                rows={4}
                className="mt-1 w-full resize-y rounded-lg border border-line bg-white p-2.5 text-[12.5px] leading-relaxed text-ink focus:border-navy focus:outline-none"
              />
            </div>
            <div className="rounded-xl border border-line bg-white p-3">
              <label className="text-[12.5px] font-bold text-ink" htmlFor={`fb-solution-${memberId}`}>
                🎯 3) 대표님용 컨설팅 확답 &amp; 실행 해결책
              </label>
              <textarea
                id={`fb-solution-${memberId}`}
                value={report.solution}
                onChange={(e) => patchReport({ solution: e.target.value })}
                rows={3}
                className="mt-1 w-full resize-y rounded-lg border border-line bg-slate-50 p-2.5 text-[12.5px] leading-relaxed text-ink focus:border-navy focus:bg-white focus:outline-none"
              />
              <div className="mt-2 flex flex-col gap-1.5">
                {report.actions.map((a, i) => (
                  <label key={i} className="flex items-center gap-2 rounded-lg bg-navy/[0.04] px-2.5 py-1.5">
                    <span className="shrink-0 text-[12px] font-bold text-mint-strong">
                      실행 {i + 1}
                    </span>
                    <input
                      value={a}
                      onChange={(e) => patchAction(i, e.target.value)}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-semibold text-ink focus:border-navy focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-mint/50 bg-mint-soft/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[12.5px] font-bold text-ink" htmlFor={`fb-client-${memberId}`}>
                  💌 4) 고객 전달용 1:1 서면 피드백 초안{" "}
                  <span className="font-normal text-ink/50">(박미희 대표 말투 · 원터치 복사)</span>
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyText(report.clientMessage);
                    setCopied(ok ? "client" : "");
                  }}
                  className={`${btnDark} h-8 px-3 text-[12px]`}
                >
                  {copied === "client" ? "✓ 복사됐어요" : "📋 고객 전달용 복사"}
                </button>
              </div>
              <textarea
                id={`fb-client-${memberId}`}
                value={report.clientMessage}
                onChange={(e) => patchReport({ clientMessage: e.target.value })}
                rows={9}
                className="mt-2 w-full resize-y rounded-lg border border-line bg-white p-3 text-[12.5px] leading-relaxed text-ink focus:border-navy focus:outline-none"
              />
            </div>
            {report.roadmap && report.roadmap.length > 0 && (
              <div className="rounded-xl border border-line bg-white p-3">
                <p className="text-[12.5px] font-bold text-ink">🗓️ 4주 실행 로드맵 (PDF 5쪽)</p>
                <div className="mt-1.5 grid gap-1.5">
                  {report.roadmap.map((w, i) => (
                    <div key={i} className="flex gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[12px] leading-snug">
                      <span className="shrink-0 font-bold text-mint-strong">{w.week || `${i + 1}주차`}</span>
                      <span className="min-w-0 text-ink/80">
                        <b className="text-ink">{w.focus}</b>
                        {w.task ? ` — ${w.task}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => savePdf("full")}
                className={`${btnDark} h-9 px-3.5 text-[12px]`}
              >
                📄 VIP용 5쪽 풀 컨설팅 보고서 PDF 저장
              </button>
              <button
                type="button"
                onClick={() => savePdf("summary")}
                className={`${btn} h-9 px-3.5 text-[12px]`}
              >
                📄 프로·일반용 2쪽 요약 리포트 PDF 저장
              </button>
              <button type="button" onClick={() => void copyAll()} className={`${btn} h-9 px-3.5 text-[12px]`}>
                {copied === "all" ? "✓ 복사됐어요" : "📋 4섹션 전체 복사"}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default function BillingAdmin() {
  const [members, setMembers] = useState<Member[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [channelStats, setChannelStats] = useState<ChannelStatsData | null>(null);
  const [dbReady, setDbReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [busyKey, setBusyKey] = useState("");

  // 쿠폰 발급 폼
  const [cDays, setCDays] = useState("7");
  const [cMax, setCMax] = useState("999");
  const [cExpires, setCExpires] = useState("");
  const [cNote, setCNote] = useState("");
  const [cPrefix, setCPrefix] = useState("");
  const [couponFilter, setCouponFilter] = useState("");
  const [openMemberId, setOpenMemberId] = useState<string | null>(null);
  /** 회원 1명 360° 상세 서랍 (P4) */
  const [drawerId, setDrawerId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const headers = await authHeader();
      const [m, c, r, s] = await Promise.all([
        fetch("/api/admin/members", { headers, cache: "no-store" }).then((x) => x.json()),
        fetch("/api/admin/coupons", { headers, cache: "no-store" }).then((x) => x.json()),
        fetch("/api/admin/requests", { headers, cache: "no-store" }).then((x) => x.json()),
        fetch("/api/admin/channel-stats", { headers, cache: "no-store" })
          .then((x) => x.json())
          .catch(() => null),
      ]);
      setMembers(Array.isArray(m.members) ? m.members : []);
      setCoupons(Array.isArray(c.coupons) ? c.coupons : []);
      setRequests(Array.isArray(r.requests) ? r.requests : []);
      if (s && s.ok && Array.isArray(s.channels)) {
        setChannelStats({ channels: s.channels, total: s.total ?? { couponUsers: 0, paidUsers: 0, rate: null } });
      }
      setDbReady(m.dbReady !== false && c.dbReady !== false && r.dbReady !== false);
    } catch {
      setNotice("관리 정보를 불러오지 못했어요.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function memberAction(userId: string, action: "grant" | "extend" | "revoke", plan?: string, days = 30) {
    setBusyKey(`${userId}-${action}`);
    setNotice("");
    try {
      const res = await fetch("/api/admin/members", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ userId, action, plan, days }),
      });
      const d = (await res.json()) as { ok?: boolean; message?: string };
      setNotice(d.message || (d.ok ? "처리했어요." : "처리하지 못했어요."));
      if (d.ok) await load();
    } catch {
      setNotice("처리하지 못했어요.");
    } finally {
      setBusyKey("");
    }
  }

  async function createCoupon() {
    setBusyKey("coupon-new");
    setNotice("");
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({
          days: Number(cDays) || 7,
          maxUses: Number(cMax) || 999,
          expiresAt: cExpires || null,
          note: cNote,
          prefix: cPrefix || undefined,
        }),
      });
      const d = (await res.json()) as { ok?: boolean; code?: string; message?: string };
      setNotice(d.message || (d.ok ? "쿠폰을 발급했어요." : "발급하지 못했어요."));
      if (d.ok) {
        setCNote("");
        setCPrefix("");
        await load();
      }
    } catch {
      setNotice("쿠폰을 발급하지 못했어요.");
    } finally {
      setBusyKey("");
    }
  }

  async function toggleCoupon(code: string, active: boolean) {
    setBusyKey(`coupon-${code}`);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ code, active }),
      });
      const d = (await res.json()) as { ok?: boolean; message?: string };
      setNotice(d.message || "");
      if (d.ok) await load();
    } catch {
      setNotice("쿠폰 상태를 바꾸지 못했어요.");
    } finally {
      setBusyKey("");
    }
  }

  async function requestAction(id: number, action: "approve" | "reject") {
    setBusyKey(`req-${id}`);
    setNotice("");
    try {
      const res = await fetch("/api/admin/requests", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ id, action }),
      });
      const d = (await res.json()) as { ok?: boolean; message?: string };
      setNotice(d.message || "");
      if (d.ok) await load();
    } catch {
      setNotice("처리하지 못했어요.");
    } finally {
      setBusyKey("");
    }
  }

  if (loading) return <p className="py-10 text-center text-ink/55">이용권·쿠폰 정보를 불러오는 중…</p>;

  const pending = requests.filter((r) => r.status === "pending");
  const visibleCoupons = couponFilter
    ? coupons.filter((c) => c.code.toUpperCase().startsWith(couponFilter))
    : coupons;

  return (
    <div className="flex flex-col gap-6">
      {!dbReady && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
          <b>마이그레이션 필요</b> · 이용권·쿠폰 표가 아직 없어요. Supabase SQL 편집기에서{" "}
          <code className="rounded bg-white/70 px-1 font-mono text-[12px]">
            supabase/migrations/011_entitlements_coupons.sql
          </code>{" "}
          을 실행하면 쿠폰 발급·회원 관리·결제 승인이 켜집니다. (대표 계정은 지금도 항상 통과)
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-2xl bg-mint-soft px-4 py-3 text-[13px] font-semibold text-mint-strong">
          {notice}
        </p>
      )}

      {/* 0) 📊 채널별 유입 · 유료 전환 통계 */}
      <section className={`${card} p-5`} aria-labelledby="channel-stats">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="channel-stats" className="text-[17px] font-bold">
            📊 채널별 유입 · 유료 전환 통계
          </h2>
          <span className="text-[12px] text-ink/45">
            쿠폰 코드 앞부분 기준 · 유료 전환 = 라이트/프로/VIP
          </span>
        </div>
        {!channelStats ? (
          <p className="mt-3 text-[13px] text-ink/50">
            통계를 불러오는 중… (011·012 SQL 전이면 숫자가 비어 있을 수 있어요)
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[13px]">
              <thead className="bg-slate-50 text-[12px] text-ink/55">
                <tr>
                  <th className="px-3 py-2 font-semibold">유입 채널</th>
                  <th className="px-3 py-2 text-right font-semibold">쿠폰 유입(체험)</th>
                  <th className="px-3 py-2 text-right font-semibold">유료 전환</th>
                  <th className="px-3 py-2 text-right font-semibold">전환율</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {channelStats.channels.map((ch) => (
                  <tr key={ch.prefix}>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-ink">{ch.label}</span>{" "}
                      <span className="font-mono text-[11px] text-ink/45">{ch.prefix}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                      {ch.couponUsers.toLocaleString("ko-KR")}명
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-mint-strong">
                      {ch.paidUsers.toLocaleString("ko-KR")}명
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${
                          ch.rate === null
                            ? "bg-slate-100 text-ink/45"
                            : ch.rate >= 20
                              ? "bg-mint-soft text-mint-strong"
                              : "bg-slate-100 text-ink/70"
                        }`}
                      >
                        {ch.rate === null ? "–" : `${ch.rate}%`}
                      </span>
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold">
                  <td className="px-3 py-2.5">전체</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {channelStats.total.couponUsers.toLocaleString("ko-KR")}명
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-mint-strong">
                    {channelStats.total.paidUsers.toLocaleString("ko-KR")}명
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {channelStats.total.rate === null ? "–" : `${channelStats.total.rate}%`}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 1) 요금제 결제 신청 */}
      <section className={`${card} p-5`} aria-labelledby="requests">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="requests" className="text-[17px] font-bold">
            결제 신청 <span className="text-[13px] font-semibold text-mint-strong">대기 {pending.length}건</span>
          </h2>
          <span className="text-[12px] text-ink/45">
            라이트 29,000원 · 프로 59,000원(추천) · VIP 올인원 129,000원 · 승인 시 30일 열림
          </span>
        </div>
        <p className="mt-1.5 text-[12px] leading-relaxed text-ink/50">
          이메일 원문은 관리자에게만 표시돼요. 입금자명과 이메일을 대조해 입금을 확인한 뒤 승인해
          주세요.
        </p>
        {requests.length === 0 ? (
          <p className="mt-3 text-[13.5px] text-ink/55">아직 결제 신청이 없어요.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {requests.slice(0, 30).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold">
                    #{r.id} · {r.planLabel} <span className="tabular-nums text-ink/60">{r.price.toLocaleString("ko-KR")}원</span>
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        r.status === "pending"
                          ? "bg-amber-100 text-amber-800"
                          : r.status === "approved"
                            ? "bg-mint-soft text-mint-strong"
                            : "bg-slate-100 text-ink/55"
                      }`}
                    >
                      {r.status === "pending" ? "대기" : r.status === "approved" ? "승인됨" : "거절"}
                    </span>
                  </p>
                  <p className="mt-1 text-[12px] text-ink/60">
                    <span className="font-semibold text-ink/45">계정(이메일)</span>{" "}
                    <span className="font-semibold text-ink/80">{r.email}</span> · {fmt(r.createdAt)}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-[12.5px]">
                    <span className="rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                      입금자명
                    </span>
                    <span
                      data-request-note
                      className={
                        r.note
                          ? "text-[13.5px] font-extrabold text-ink"
                          : "text-[12px] font-semibold text-ink/35"
                      }
                    >
                      {r.note || "미입력"}
                    </span>
                  </p>
                </div>
                {r.status === "pending" && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={busyKey === `req-${r.id}`}
                      onClick={() => void requestAction(r.id, "approve")}
                      className={btnDark}
                    >
                      1클릭 승인
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `req-${r.id}`}
                      onClick={() => void requestAction(r.id, "reject")}
                      className={btn}
                    >
                      거절
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2) 회원 이용권 관리 */}
      <section className={`${card} p-5`} aria-labelledby="members">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="members" className="text-[17px] font-bold">회원 이용권 관리</h2>
          <span className="text-[12px] text-ink/45">이메일은 일부 가려서 표시 · 총 {members.length}명</span>
        </div>
        {members.length === 0 ? (
          <p className="mt-3 text-[13.5px] text-ink/55">회원이 아직 없어요.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left text-[13px]">
              <thead className="bg-slate-50 text-[12px] text-ink/55">
                <tr>
                  <th className="px-3 py-2 font-semibold">회원</th>
                  <th className="px-3 py-2 font-semibold">매장 수</th>
                  <th className="px-3 py-2 font-semibold">가게 · 진단</th>
                  <th className="px-3 py-2 font-semibold">AI 사용</th>
                  <th className="px-3 py-2 font-semibold">이용권</th>
                  <th className="px-3 py-2 font-semibold">만료일</th>
                  <th className="px-3 py-2 text-right font-semibold">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {members.map((m) => (
                  <Fragment key={m.id}>
                  <tr>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold">{m.name || "(이름 없음)"}</p>
                      <p className="text-[11.5px] text-ink/50">{m.email} · 가입 {fmt(m.createdAt)}</p>
                      <button
                        type="button"
                        onClick={() => setDrawerId(m.id)}
                        className="mt-1.5 inline-flex h-7 items-center rounded-lg bg-navy px-2.5 text-[11px] font-bold text-mint hover:bg-slate-800"
                      >
                        360° 상세 보기
                      </button>
                    </td>
                    <td className="px-3 py-2.5 align-top">
                      <span className="inline-flex items-center rounded-full bg-[#FDE9F1] px-2 py-0.5 text-[11.5px] font-extrabold whitespace-nowrap text-[#A82A66] tabular-nums">
                        매장 {m.storeCount ?? 1}/{m.storeLimit ?? 1}
                      </span>
                      <ul className="mt-1 flex flex-col gap-0.5">
                        {(m.stores && m.stores.length > 0
                          ? m.stores
                          : [{ id: "store-1", name: m.storeName || "1호점", recentScore: m.latestCheckup?.total ?? null }]
                        ).map((st) => (
                          <li key={st.id} className="text-[11px] leading-snug text-ink/65">
                            <span className="font-semibold text-ink/80">{st.name}</span>
                            {st.recentScore !== null && st.recentScore !== undefined
                              ? ` · 최근 ${st.recentScore}점`
                              : " · 점수 전"}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-3 py-2.5">
                      {m.storeName || m.industry ? (
                        <p className="text-[12.5px] font-semibold text-ink">
                          {m.storeName || "상호 없음"}{" "}
                          <span className="font-normal text-ink/55">· {m.industry || "업종 없음"}</span>
                        </p>
                      ) : (
                        <p className="text-[12.5px] text-ink/45">진단 전</p>
                      )}
                      <p className="mt-0.5 text-[11.5px] text-ink/65">
                        {m.compassAngle !== null && m.compassAngle !== undefined
                          ? `${m.compassAngle}° · ${m.dnaTypeName || "비즈니스 DNA"}`
                          : "밀착 나침반 전"}
                      </p>
                      {m.couponCode && (
                        <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px]">
                          {m.couponChannel && (
                            <span className="rounded-full bg-navy px-1.5 py-0.5 font-bold text-mint">
                              {m.couponChannel}
                            </span>
                          )}
                          <span className="font-mono text-ink/55">{m.couponCode}</span>
                        </p>
                      )}
                      {m.latestCheckup && (
                        <button
                          type="button"
                          onClick={() => setOpenMemberId(openMemberId === m.id ? null : m.id)}
                          aria-expanded={openMemberId === m.id}
                          className="mt-1.5 inline-flex h-7 items-center rounded-lg border border-line bg-white px-2 text-[11px] font-semibold text-ink hover:bg-slate-50"
                        >
                          {openMemberId === m.id ? "진단 상세 접기 ▴" : "진단 상세 보기 ▾"}
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[12px] tabular-nums">
                      <p className="font-semibold text-ink">누적 {m.aiTotal ?? 0}회</p>
                      <p className="text-ink/50">이번 달 {m.aiMonth ?? 0}회</p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          m.status === "active" ? "bg-mint-soft text-mint-strong" : "bg-slate-100 text-ink/55"
                        }`}
                      >
                        {m.status === "active" ? "열림" : "잠김"}
                      </span>
                      <span className="ml-1.5 text-[12px] text-ink/60">
                        {m.planLabel}
                        {m.daysLeft !== null ? ` · ${m.daysLeft}일 남음` : ""}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-ink/60 tabular-nums">{fmt(m.expiresAt)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={busyKey === `${m.id}-grant`}
                          onClick={() => void memberAction(m.id, "grant", "light", 30)}
                          className={btn}
                        >
                          라이트 30일
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${m.id}-grant`}
                          onClick={() => void memberAction(m.id, "grant", "pro", 30)}
                          className={btn}
                        >
                          프로 30일
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${m.id}-grant`}
                          onClick={() => void memberAction(m.id, "grant", "vip", 30)}
                          className={btn}
                        >
                          VIP 30일
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${m.id}-extend`}
                          onClick={() => void memberAction(m.id, "extend", undefined, 30)}
                          className={btnDark}
                        >
                          +30일 연장
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${m.id}-revoke` || m.isAdmin}
                          onClick={() => void memberAction(m.id, "revoke")}
                          className={btn}
                        >
                          끄기
                        </button>
                      </div>
                    </td>
                  </tr>
                  {openMemberId === m.id && m.latestCheckup && (
                    <tr>
                      <td colSpan={7} className="bg-slate-50/70 px-3 py-4">
                        <CheckupDetailPanel
                          detail={m.latestCheckup}
                          memberId={m.id}
                          storeLabel={m.storeName || m.name || ""}
                        />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3) 쿠폰 발급·현황 */}
      <section className={`${card} p-5`} aria-labelledby="coupons">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="coupons" className="text-[17px] font-bold">무료 체험 쿠폰 발급 · 현황</h2>
          <span className="text-[12px] text-ink/45">카드 등록·자동 결제 0원 · 등록일부터 정확히 N일 · 초대 쿠폰 계정당 1회</span>
        </div>

        {/* 유입 채널 빠른 선택 칩 */}
        <div className="mt-3 flex flex-col gap-1.5">
          <span className="text-[11.5px] font-semibold text-ink/60">
            유입 채널 빠른 선택 (코드 앞부분 · 메모 자동 반영)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {COUPON_CHANNELS.map((ch) => {
              const on = cPrefix === ch.prefix;
              return (
                <button
                  key={ch.prefix}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setCPrefix(on ? "" : ch.prefix);
                    setCNote((prev) => {
                      const t = prev.trim();
                      if (!t || COUPON_CHANNELS.some((x) => x.label === t))
                        return on ? "" : ch.label;
                      return prev;
                    });
                  }}
                  className={`h-8 rounded-full border px-2.5 text-[12px] font-semibold transition ${
                    on
                      ? "border-navy bg-navy text-white"
                      : "border-line bg-white text-ink/70 hover:bg-slate-50"
                  }`}
                >
                  {ch.label}{" "}
                  <span className={`font-mono text-[11px] ${on ? "text-mint" : "opacity-60"}`}>
                    ({ch.prefix})
                  </span>
                </button>
              );
            })}
          </div>
          {cPrefix && (
            <span className="text-[11.5px] font-semibold text-mint-strong">
              새 쿠폰 코드는 {cPrefix}XXXXXX 형식으로 발급되고, 메모에 “
              {COUPON_CHANNELS.find((x) => x.prefix === cPrefix)?.label}”이 자동 입력돼요.
            </span>
          )}
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-5">
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/60">무료 일수</span>
            <input
              type="number"
              min={1}
              max={365}
              value={cDays}
              onChange={(e) => setCDays(e.target.value)}
              className="mil-input !py-2 !text-[13px]"
            />
            <span className="mt-1 flex gap-1">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setCDays(String(d))}
                  className={`h-6 rounded-md border px-1.5 text-[11px] font-semibold tabular-nums ${
                    Number(cDays) === d
                      ? "border-navy bg-navy text-white"
                      : "border-line bg-white text-ink/60 hover:bg-slate-50"
                  }`}
                >
                  {d}일
                </button>
              ))}
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/60">사용 가능 횟수(인원)</span>
            <input
              type="number"
              min={1}
              max={100000}
              value={cMax}
              onChange={(e) => setCMax(e.target.value)}
              className="mil-input !py-2 !text-[13px]"
            />
            <span className="mt-1 flex flex-wrap gap-1">
              {[1, 30, 100, 999].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCMax(String(n))}
                  className={`h-6 rounded-md border px-1.5 text-[11px] font-semibold tabular-nums ${
                    Number(cMax) === n
                      ? "border-navy bg-navy text-white"
                      : "border-line bg-white text-ink/60 hover:bg-slate-50"
                  }`}
                >
                  {n}명
                </button>
              ))}
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/60">쿠폰 유효기간(선택)</span>
            <input
              type="date"
              value={cExpires}
              onChange={(e) => setCExpires(e.target.value)}
              className="mil-input !py-2 !text-[13px]"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/60">메모(선택)</span>
            <div className="flex gap-1.5">
              <input
                value={cNote}
                onChange={(e) => setCNote(e.target.value)}
                placeholder="예) 12월 오픈 기념"
                className="mil-input !py-2 !text-[13px]"
              />
              <button
                type="button"
                onClick={() => void createCoupon()}
                disabled={busyKey === "coupon-new"}
                className={`${btnDark} !h-[38px] shrink-0`}
              >
                쿠폰 발급
              </button>
            </div>
          </label>
        </div>
        {coupons.length === 0 ? (
          <p className="mt-4 text-[13.5px] text-ink/55">아직 발급한 쿠폰이 없어요.</p>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="유입 채널별 쿠폰 보기">
              {([{ prefix: "", label: "전체" }, ...COUPON_CHANNELS] as const).map((ch) => {
                const on = couponFilter === ch.prefix;
                const count = ch.prefix
                  ? coupons.filter((c) => c.code.toUpperCase().startsWith(ch.prefix)).length
                  : coupons.length;
                return (
                  <button
                    key={ch.prefix || "all"}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setCouponFilter(ch.prefix)}
                    className={`h-7 rounded-full border px-2.5 text-[11.5px] font-semibold ${
                      on
                        ? "border-navy bg-navy text-white"
                        : "border-line bg-white text-ink/60 hover:bg-slate-50"
                    }`}
                  >
                    {ch.label}{" "}
                    <span className={`tabular-nums ${on ? "text-mint" : "text-ink/40"}`}>{count}</span>
                  </button>
                );
              })}
            </div>
            {visibleCoupons.length === 0 ? (
              <p className="mt-3 text-[13px] text-ink/50">이 채널로 발급한 쿠폰이 아직 없어요.</p>
            ) : (
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {visibleCoupons.map((c) => {
              const ch = couponChannelOf(c.code);
              return (
              <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-bold">
                    <span className="font-mono tracking-wide">{c.code}</span>
                    {ch && (
                      <span className="rounded-full bg-navy px-2 py-0.5 text-[10.5px] font-bold text-mint">
                        {ch.label}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        c.state === "active" ? "bg-mint-soft text-mint-strong" : "bg-slate-100 text-ink/55"
                      }`}
                    >
                      {STATE_LABEL[c.state]}
                    </span>
                  </p>
                  <p className="text-[12px] text-ink/55 tabular-nums">
                    {c.days}일 무료 · {c.usedCount}/{c.maxUses}회 사용 · 유효기간 {c.expiresAt ? fmt(c.expiresAt) : "무기한"}
                    {c.note ? ` · ${c.note}` : ""}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyText(c.code);
                      setNotice(ok ? `쿠폰 ${c.code} 복사했어요.` : "복사하지 못했어요.");
                    }}
                    className={btn}
                  >
                    복사
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `coupon-${c.code}`}
                    onClick={() => void toggleCoupon(c.code, !c.active)}
                    className={btn}
                  >
                    {c.active ? "끄기" : "켜기"}
                  </button>
                </div>
              </li>
              );
            })}
          </ul>
            )}
          </>
        )}
      </section>

      {/* 4) 📄 고객 PDF 리포트 발행 기록 (P2 · 018) */}
      <ReportLogsAdmin />

      {/* 회원 1명 360° 상세 서랍 (P4) */}
      {drawerId && (() => {
        const m = members.find((x) => x.id === drawerId);
        return m ? <MemberDetailDrawer member={m} onClose={() => setDrawerId(null)} /> : null;
      })()}
    </div>
  );
}
