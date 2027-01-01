"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import CustomerCompass from "@/components/CustomerCompass";
import CompassAngleGuide from "@/components/CompassAngleGuide";
import MatrixPlanCard from "@/components/MatrixPlanCard";
import {
  DnaEncyclopediaLauncher,
  DnaTypeProfile,
} from "@/components/DnaEncyclopedia";
import { StartCta, SubscribeButton } from "@/components/landing/LandingClient";
import CouponSourceGuide, { INSTA_COUPON_CODE } from "@/components/CouponSourceGuide";
import TrialPreviewBox from "@/components/TrialPreviewBox";
import CheckupHookResult from "./CheckupHookResult";
import CustomerReportCard from "@/components/CustomerReportCard";
import ScoreDonut from "@/app/history/ScoreDonut";
import { STORAGE_KEYS } from "@/lib/brand";
import { trackFunnel, useFunnelVisit } from "@/lib/funnel";
import {
  CHECKUP_INFLOWS,
  CHECKUP_STRENGTHS,
  profileAnswersText,
  resolveCompassFromAnswers,
  saveCompass,
} from "@/lib/compass";
import {
  CHECKUP_DNA_QUESTIONS,
  DEFAULT_DNA_ANSWERS,
  dnaTypeForAngle,
  dnaTypeRangeLabel,
} from "@/lib/dna";
import {
  EMPTY_LEAN_CANVAS,
  LEAN_CANVAS_KEYS,
  hasLeanCanvasSignal,
  leanCanvasIndustryLabel,
  leanCanvasIndustryOf,
  leanCanvasPrescription,
  leanCanvasQuestions,
  leanCanvasRows,
  normalizeLeanCanvas,
} from "@/lib/leanCanvas";
import { saveLeanCanvas } from "@/lib/leanCanvasStore";
import { planCapability } from "@/lib/plans";
import {
  EMPTY_STORE,
  STORE_BUDGETS,
  STORE_INDUSTRIES,
  STORE_INDUSTRY_ETC,
  STORE_STAFFS,
  STORE_TENURES,
  storeActionTip,
  storeIndustry,
  storePrescriptionNote,
  storeProblem,
  storeSummaryText,
} from "@/lib/storeInfo";
import {
  BOTTLENECK_TYPES,
  CHECKUP_QUESTIONS,
  CHECKUP_QUESTION_MAP,
  CHECKUP_SECTIONS,
  DEFAULT_CHECKUP_SCORES,
  TIMING_LABEL,
  areaAdvice,
  areaScores,
  buildCheckup,
  compareCheckups,
  formatCheckupDate,
  latestOf,
  readCheckupRecord,
  sortCheckups,
} from "@/lib/checkup";
import { authHeader } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";
import { openPaywall, useEntitlement } from "@/lib/useEntitlement";
import type {
  CheckupComparison,
  CheckupDnaAnswers,
  CheckupDnaKey,
  CheckupLeanCanvas,
  CheckupLeanCanvasKey,
  CheckupQuestionId,
  CheckupRecord,
  CheckupStoreInfo,
  CheckupScores,
  CheckupTiming,
} from "@/types";

// 100점 정밀 진단: 10문항(각 0~10점) → 4대 병목 유형 판독 → Before/After 비교.
// 기록은 이 기기에 먼저 저장하고, /api/checkup(DB)이 연결되면 함께 저장합니다.

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";

function readLocalCheckups(): CheckupRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.checkups);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(list)) return [];
    return sortCheckups(
      list
        .map(readCheckupRecord)
        .filter((r): r is CheckupRecord => r !== null),
    );
  } catch {
    return [];
  }
}

function writeLocalCheckups(list: CheckupRecord[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.checkups, JSON.stringify(list));
  } catch {
    // 저장 공간이 없어도 화면은 그대로
  }
}

// ── 비회원 익명 요약 전송 ──────────────────────────────────────
// 개인정보(상호명·지역·전화·이메일·메모·캔버스 직접 입력)는 보내지 않습니다.
// 점수·업종 카테고리(직접 입력은 '기타')·유입/강점 선택·DNA 16문항 응답만 보냅니다.
function guestSummaryOf(rec: CheckupRecord) {
  const key = rec.profile?.store?.industryKey ?? "";
  const industry =
    key && (STORE_INDUSTRIES as readonly string[]).includes(key)
      ? key
      : key === STORE_INDUSTRY_ETC
        ? "기타"
        : "";
  return {
    timing: rec.timing,
    scores: rec.scores,
    industry,
    inflowType: rec.profile?.inflowType ?? "",
    strengthType: rec.profile?.strengthType ?? "",
    dna: rec.profile?.dna ?? null,
  };
}

/** 백그라운드 익명 전송 — 실패·미응답은 그냥 무시합니다(화면·저장 흐름을 막지 않음). */
async function postGuestSummary(rec: CheckupRecord): Promise<void> {
  try {
    await fetch("/api/checkup/guest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(guestSummaryOf(rec)),
      cache: "no-store",
      keepalive: true,
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    // 익명 통계는 실패해도 괜찮아요
  }
}

// ── 4단계 입력 중간 저장(이탈 방지) ──────────────────────────────
// Step 1~4 입력값을 localStorage 에 자동 저장하고, 다시 들어오면 이어서 작성합니다.
// 제출이 끝나면 지우고, 기록이 비어 있는 새 진단과 섞이지 않게 합니다.

export interface CheckupDraft {
  step: 1 | 2 | 3 | 4;
  timing: CheckupTiming;
  scores: CheckupScores;
  weeklyInquiries: string;
  memo: string;
  store: CheckupStoreInfo;
  dna: CheckupDnaAnswers;
  leanCanvas: CheckupLeanCanvas;
  inflowType: string;
  strengthType: string;
  savedAt: string;
}

function readCheckupDraft(): CheckupDraft | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.checkupDraft);
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<CheckupDraft> | null;
    if (!o || typeof o !== "object") return null;
    const step = o.step === 2 || o.step === 3 || o.step === 4 ? o.step : 1;
    const store: CheckupStoreInfo = { ...EMPTY_STORE, ...(o.store ?? {}) };
    const dna: CheckupDnaAnswers = { ...DEFAULT_DNA_ANSWERS };
    for (const k of Object.keys(DEFAULT_DNA_ANSWERS) as CheckupDnaKey[]) {
      const v = Number((o.dna as Record<string, unknown> | undefined)?.[k]);
      if (Number.isFinite(v)) dna[k] = Math.min(5, Math.max(1, Math.round(v)));
    }
    const leanCanvas = normalizeLeanCanvas(o.leanCanvas) ?? { ...EMPTY_LEAN_CANVAS };
    // 비어 있는 초기 초안(아무것도 안 적은 상태)은 무시합니다.
    const touched =
      !!store.name ||
      !!store.industryKey ||
      !!store.area ||
      !!store.tenure ||
      !!store.staff ||
      !!store.marketingBudget ||
      !!o.weeklyInquiries ||
      !!o.memo ||
      step > 1 ||
      hasLeanCanvasSignal(leanCanvas) ||
      Object.values(dna).some((v) => v !== 3);
    if (!touched) return null;
    const scores = { ...DEFAULT_CHECKUP_SCORES, ...(o.scores ?? {}) };
    for (const k of Object.keys(scores) as CheckupQuestionId[]) {
      const v = Number(scores[k]);
      scores[k] = Number.isFinite(v) ? Math.min(10, Math.max(0, Math.round(v))) : 5;
    }
    return {
      step,
      timing: o.timing === "after" ? "after" : "before",
      scores,
      weeklyInquiries: typeof o.weeklyInquiries === "string" ? o.weeklyInquiries : "",
      memo: typeof o.memo === "string" ? o.memo : "",
      store,
      dna,
      leanCanvas,
      inflowType: typeof o.inflowType === "string" ? o.inflowType : "",
      strengthType: typeof o.strengthType === "string" ? o.strengthType : "",
      savedAt: typeof o.savedAt === "string" ? o.savedAt : "",
    };
  } catch {
    return null;
  }
}

function writeCheckupDraft(draft: Omit<CheckupDraft, "savedAt">) {
  try {
    localStorage.setItem(
      STORAGE_KEYS.checkupDraft,
      JSON.stringify({ ...draft, savedAt: new Date().toISOString() }),
    );
  } catch {
    // 저장 공간이 없어도 화면은 그대로
  }
}

function clearCheckupDraft() {
  try {
    localStorage.removeItem(STORAGE_KEYS.checkupDraft);
  } catch {
    // ignore
  }
}

const recordKey = (r: CheckupRecord) => `${r.timing}|${r.createdAt}|${r.total}`;

/** 이 기기 기록과 DB 기록을 합칩니다(같은 기록은 DB id 를 우선). */
function mergeRecords(local: CheckupRecord[], db: CheckupRecord[]): CheckupRecord[] {
  const map = new Map<string, CheckupRecord>();
  for (const r of [...local, ...db]) {
    const key = recordKey(r);
    const prev = map.get(key);
    if (!prev || r.id.startsWith("db-")) map.set(key, r);
  }
  return sortCheckups([...map.values()]);
}

function diffText(n: number, unit = "점"): string {
  if (n > 0) return `+${n}${unit}`;
  if (n < 0) return `${n}${unit}`;
  return `±0${unit}`;
}

function diffClass(n: number): string {
  if (n > 0) return "bg-mint-soft text-mint-strong";
  if (n < 0) return "bg-red-50 text-red-700";
  return "bg-slate-100 text-slate-600";
}

function CompareChart({ c }: { c: CheckupComparison }) {
  const W = 360;
  const H = 210;
  const TOP = 26;
  const BOTTOM = 30;
  const LEFT = 8;
  const data = [
    ...c.areas.map((a) => ({
      label: a.label,
      before: a.before / a.max,
      after: a.after / a.max,
      bText: `${a.before}`,
      aText: `${a.after}`,
    })),
    {
      label: "총점",
      before: c.before.total / 100,
      after: c.after.total / 100,
      bText: `${c.before.total}`,
      aText: `${c.after.total}`,
    },
  ];
  const plotW = W - LEFT * 2;
  const plotH = H - TOP - BOTTOM;
  const slot = plotW / data.length;
  const barW = Math.min(26, slot / 3);
  const base = H - BOTTOM;
  const aria = data
    .map((d) => `${d.label} ${d.bText}점에서 ${d.aText}점`)
    .join(", ");

  return (
    <figure>
      <figcaption className="flex flex-wrap items-center gap-3 text-[12px] text-ink/60">
        <span className="flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
          Before (1주차)
        </span>
        <span className="flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-sm bg-navy" />
          After (4주차)
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-2 w-full"
        role="img"
        aria-label={`Before After 비교 막대그래프: ${aria}`}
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
        {data.map((d, i) => {
          const cx = LEFT + slot * i + slot / 2;
          const bh = plotH * d.before;
          const ah = plotH * d.after;
          return (
            <g key={d.label}>
              <rect
                x={cx - barW - 2}
                y={base - bh}
                width={barW}
                height={Math.max(0, bh)}
                rx={3}
                fill="#cbd5e1"
              />
              <rect
                x={cx + 2}
                y={base - ah}
                width={barW}
                height={Math.max(0, ah)}
                rx={3}
                fill="#0f172a"
              />
              <text
                x={cx - barW / 2 - 2}
                y={Math.max(12, base - bh - 4)}
                textAnchor="middle"
                fontSize="10"
                fill="#64748b"
              >
                {d.bText}
              </text>
              <text
                x={cx + barW / 2 + 2}
                y={Math.max(12, base - ah - 4)}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#0f172a"
              >
                {d.aText}
              </text>
              <text
                x={cx}
                y={H - 10}
                textAnchor="middle"
                fontSize="12"
                fontWeight="600"
                fill="#0f172a"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="text-[12px] text-ink/50">
        막대 높이는 각 영역 만점(유입 30 · 신뢰 40 · 전환 30 · 총점 100) 기준이에요.
      </p>
    </figure>
  );
}

function RecordDetail({ record }: { record: CheckupRecord }) {
  const info = BOTTLENECK_TYPES[record.type];
  const lowQ = CHECKUP_QUESTION_MAP[record.lowest];
  const compass = resolveCompassFromAnswers(record.profile, record.scores);
  const dnaType = dnaTypeForAngle(compass.angle);
  const store = record.profile?.store ?? null;
  const storeNote = storePrescriptionNote(store);
  const storeTip = storeActionTip(store);
  const lean = record.profile?.leanCanvas ?? null;
  const primaryForLean = compass.primaryChannel ?? compass.channels[0];
  return (
    <div className="flex flex-col gap-5">
      <section
        className="rounded-2xl border p-5 shadow-sm lg:p-6"
        style={{ background: info.soft, borderColor: info.border }}
      >
        <p className="text-[13px] font-semibold" style={{ color: info.color }}>
          {TIMING_LABEL[record.timing]} · {formatCheckupDate(record.createdAt)}
        </p>
        <div className="mt-2 flex items-start gap-3">
          <span className="text-[34px] leading-none" aria-hidden>
            {info.emoji}
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-ink/55">
              내 가게 병목 유형 판독
            </p>
            <h2
              className="text-[22px] leading-snug font-bold"
              style={{ color: info.color }}
            >
              {info.label}
            </h2>
            <p className="mt-1 text-[15px] font-semibold text-ink/80">
              {info.tagline}
            </p>
          </div>
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-ink/75">
          {info.summary}
        </p>
        {store && (
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="가게 기본 정보">
            {[
              store.name,
              storeIndustry(store),
              store.area,
              store.tenure,
              store.staff,
              store.marketingBudget ? `월 마케팅 ${store.marketingBudget}` : "",
            ]
              .filter(Boolean)
              .map((t) => (
                <span
                  key={t}
                  className="rounded-full border border-black/5 bg-white/80 px-2.5 py-1 text-[12px] font-semibold text-ink/70"
                >
                  {t}
                </span>
              ))}
          </div>
        )}
        <p className="mt-3 rounded-xl bg-white/85 px-4 py-3 text-[15px] leading-relaxed text-ink">
          <b>이번 주 처방</b> · {info.prescription}
        </p>
        {storeNote && (
          <p className="mt-2 rounded-xl bg-white/70 px-4 py-2.5 text-[13.5px] leading-relaxed text-ink/80">
            <b>가게 정보 기준</b> · {storeNote}
          </p>
        )}
        {storeTip && (
          <p className="mt-1.5 rounded-xl bg-white/70 px-4 py-2.5 text-[13px] leading-relaxed text-ink/75">
            <b>이번 주 실행</b> · {storeTip}
          </p>
        )}
      </section>

      {/* 🧭 밀착 나침반 (0°~359°) — 방향을 잡는 자리 */}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[18px] font-bold">
            🧭 밀착 나침반{" "}
            <span className="text-[13px] font-semibold text-ink/45">
              방향 나침반 · 0°~359° · 비즈니스 DNA
            </span>
          </h2>
          <span className="rounded-full bg-navy px-3 py-1 text-[13px] font-bold text-white tabular-nums">
            비즈니스 DNA 좌표 · {compass.angle}°
          </span>
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-ink/60">
          가게 기본 정보·100점 진단 점수·비즈니스 DNA 16문항으로 0°~359° 사이에서 계산한
          지금 우리 가게의 방향이에요. 나침반으로 방향을 잡고, 아래 밀착 매트릭스로
          매일의 6대 채널 실행을 짜요.{" "}
          <span className="text-ink/45">({profileAnswersText(record.profile)})</span>
        </p>
        <div className="mt-3">
          <CustomerCompass point={compass} highlightLabel="대표님의 현재 위치" />
        </div>
        <CompassAngleGuide point={compass} className="mt-4" />
      </section>

      {/* 🧬 내 비즈니스 DNA 유형 상세 (강점·주의점·추천 채널·핵심 액션) + 16종 전체 도감 */}
      <section className={card} aria-label="내 비즈니스 DNA 유형 상세">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[12px] font-bold text-mint-strong">
              🧬 비즈니스 DNA 16종 중 내 유형
            </p>
            <h2 className="mt-0.5 text-[20px] leading-snug font-extrabold">
              {dnaType.emoji} {dnaType.name}
            </h2>
            <p className="mt-0.5 text-[13px] text-ink/60">{dnaType.tagline}</p>
          </div>
          <span className="shrink-0 rounded-full bg-mint-soft px-2.5 py-1 text-[11.5px] font-bold text-mint-strong tabular-nums">
            {compass.angle}° · {dnaTypeRangeLabel(dnaType)}
          </span>
        </div>
        <DnaTypeProfile type={dnaType} className="mt-3" />
        <div className="mt-4 flex flex-wrap gap-2">
          <DnaEncyclopediaLauncher currentAngle={compass.angle} />
          <Link
            href="/channel-kit"
            className="inline-flex min-h-11 items-center rounded-xl bg-navy px-3.5 py-2 text-[14px] font-semibold text-white shadow-sm hover:bg-slate-800"
          >
            채널 최적화에서 1순위 채널로 만들기 →
          </Link>
          <Link
            href="/studio"
            className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3.5 py-2 text-[14px] font-semibold shadow-sm hover:bg-bg"
          >
            콘텐츠 스튜디오에서 원고 보기 →
          </Link>
        </div>
      </section>

      {/* 🗺️ 밀착 매트릭스 · 6대 채널 실행표 */}
      <MatrixPlanCard angle={compass.angle} />

      {/* 비즈니스 캔버스 · 고객 가치 설계 (Step 4) */}
      {lean && hasLeanCanvasSignal(lean) && (
        <section className={card} aria-label="비즈니스 캔버스 · 고객 가치 설계">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[18px] font-bold">🧩 비즈니스 캔버스 · 고객 가치 설계</h2>
            <span className="rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-semibold text-mint-strong">
              {store ? `${leanCanvasIndustryLabel(leanCanvasIndustryOf(store))} 기준` : "업종 기준"}
            </span>
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-ink/60">
            Step 4에서 고른 고객의 아픈 고민 · 원하는 결과 · 한 끗 차별점 · 재방문 장치를
            1순위 채널 문구와 매주 글감에 그대로 반영해요.
          </p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            {leanCanvasRows(lean).map((r) => (
              <div key={r.key} className="rounded-xl border border-line bg-slate-50 px-3.5 py-2.5">
                <dt className="text-[11.5px] font-bold text-mint-strong">
                  {r.no} {r.label}
                </dt>
                <dd className="mt-0.5 text-[13.5px] leading-snug font-semibold text-ink">
                  {r.text}
                </dd>
              </div>
            ))}
          </dl>
          {leanCanvasPrescription(lean, primaryForLean) && (
            <p className="mt-3 rounded-xl bg-[#0F172A] px-4 py-3 text-[13px] leading-relaxed text-white/85">
              💡 {leanCanvasPrescription(lean, primaryForLean)}
            </p>
          )}
        </section>
      )}

      <section className={`${card} grid items-center gap-5 sm:grid-cols-[auto_1fr]`}>
        <div className="flex flex-col items-center">
          <ScoreDonut score={record.total} max={100} />
          <p className="mt-1 text-[13px] text-ink/55">100점 만점</p>
        </div>
        <ul className="flex flex-col gap-4">
          {CHECKUP_SECTIONS.map((s) => {
            const v = record.areas[s.area];
            const pct = Math.round((v / s.max) * 100);
            return (
              <li key={s.area}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-[14px]">
                  <span className="font-semibold">
                    {s.emoji} {s.label}{" "}
                    <span className="font-normal text-ink/50">{s.desc}</span>
                  </span>
                  <span className="tabular-nums">
                    <b className="text-[16px]">{v}</b>
                    <span className="text-ink/45"> /{s.max}점</span>
                  </span>
                </div>
                <div
                  className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-line"
                  role="meter"
                  aria-label={`${s.label} 점수`}
                  aria-valuemin={0}
                  aria-valuemax={s.max}
                  aria-valuenow={v}
                >
                  <div
                    className="h-full rounded-full bg-mint"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-ink/60">
                  {areaAdvice(s.area, v)}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm lg:p-6">
        <p className="text-[13px] font-semibold text-amber-800">
          가장 급한 보완 1가지
        </p>
        <p className="mt-1 text-[17px] font-bold">
          {lowQ.title}{" "}
          <span className="text-[15px] font-semibold text-ink/60">
            — {record.scores[lowQ.id]}점
          </span>
        </p>
        <p className="mt-1 text-[15px] leading-relaxed text-ink/80">
          {lowQ.improve}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href="/channel-kit"
            className="inline-flex min-h-10 items-center rounded-xl bg-navy px-3.5 py-2 text-[14px] font-semibold text-white shadow-sm hover:bg-slate-800"
          >
            6대 채널 최적화로 소개글 고치기 →
          </Link>
          <Link
            href="/photo"
            className="inline-flex min-h-10 items-center rounded-xl border border-line bg-white px-3.5 py-2 text-[14px] font-semibold shadow-sm hover:bg-bg"
          >
            사진 1장으로 글·카드 만들기 →
          </Link>
        </div>
      </section>

      {(record.weeklyInquiries !== null || record.memo) && (
        <section className={`${card} flex flex-col gap-2`}>
          {record.weeklyInquiries !== null && (
            <p className="text-[15px]">
              <span className="text-ink/55">최근 1주일 온라인 문의·예약</span>{" "}
              <b className="text-[17px]">{record.weeklyInquiries}건</b>
            </p>
          )}
          {record.memo && (
            <p className="text-[15px] leading-relaxed text-ink/75">
              <span className="block text-[13px] font-semibold text-ink/50">
                고민 메모
              </span>
              {record.memo}
            </p>
          )}
        </section>
      )}

      {/* 결과 맨 아래 — '결과 저장하고 7일 먼저 써 보기' 전환 카드 */}
      <ResultConversionCard />
    </div>
  );
}

/** 진단 결과 맨 아래 전환 카드 — 비회원은 '결과 저장 + 7일 체험'으로, 회원은 내 홈/요금제로 이어 줍니다. */
function ResultConversionCard() {
  const auth = useAuth();
  const ent = useEntitlement();
  const active = auth.status === "in" && ent.status === "active";
  return (
    <section
      aria-label="진단 결과 저장 · 7일 무료 체험"
      className="mil-hero-grid relative overflow-hidden rounded-2xl border border-[#F2A6BE]/35 p-5 text-white shadow-[0_24px_60px_-30px_rgba(36,18,54,0.65)] lg:p-6"
    >
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F2A6BE]/30 bg-[#F2A6BE]/[0.08] px-3 py-1 text-[11.5px] font-bold text-[#F5B6CA]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#E8B89A]" aria-hidden />
        {active ? "진단 결과 저장 완료" : "무료 진단 · 7일 무료 체험"}
      </span>
      <h2 className="mt-3 text-[21px] leading-[1.35] font-extrabold tracking-[-0.02em] break-keep sm:text-[23px]">
        {active ? (
          <>
            이 진단 결과를 그대로 이어받아
            <br />
            <span className="mil-text-rosegold">내 홈에서 7일 체험을 이어가세요</span>
          </>
        ) : (
          <>
            진단 결과를 저장하고
            <br />
            <span className="mil-text-rosegold">7일 먼저 써 보세요</span>
          </>
        )}
      </h2>
      <p className="mt-2 text-[13px] leading-relaxed break-keep text-white/65">
        {active
          ? "진단에서 받은 1순위 채널·6대 채널 실행표·AI 밀착 코치를 내 홈에서 그대로 이어서 써요."
          : "초대 쿠폰을 넣으면 카드 등록 0원·자동 결제 없이 7일간 열려요. 진단에서 받은 1순위 채널·6대 채널 실행표를 그대로 이어받고, 3분 심층 질문지(23문항)로 내 가게 기억 카드까지 완성해요."}
      </p>
      <div className="mt-4 flex flex-col gap-3">
        {!active && <TrialPreviewBox />}
        {active ? (
          <Link
            href="/home"
            className="mil-cta-rose inline-flex h-14 w-full items-center justify-center gap-1.5 rounded-2xl px-5 text-[16px] font-extrabold whitespace-nowrap transition active:scale-[0.99]"
          >
            내 홈에서 이어서 쓰기 <span aria-hidden>→</span>
          </Link>
        ) : (
          <StartCta
            coupon={INSTA_COUPON_CODE}
            onClick={() => trackFunnel("coupon_click", { path: "/checkup" })}
            className="mil-cta-rose inline-flex h-14 w-full items-center justify-center gap-1.5 rounded-2xl px-4 text-[15.5px] font-extrabold whitespace-nowrap transition active:scale-[0.99]"
          >
            결과 저장하고 7일 먼저 써 보기 <span aria-hidden>→</span>
          </StartCta>
        )}
        {/* 쿠폰 출처 안내 — 인스타 DM에서 받은 7일 무료 쿠폰임을 먼저 알립니다 (2027-01-01) */}
        {!active && <CouponSourceGuide />}
        <div className="mt-3 flex flex-col items-center gap-1.5 text-[12.5px]">
          <SubscribeButton
            plan="pro"
            className="font-semibold text-[#F5D9C6] underline decoration-[#E8B89A]/60 underline-offset-4 hover:text-white"
          >
            바로 구독하기
          </SubscribeButton>
          <span className="text-[11.5px] leading-snug text-white/45">
            {active ? "카드 등록 0원 · 자동결제 없음" : "이 기기에 저장된 결과는 로그인 후에도 그대로 보여요"}
          </span>
        </div>
      </div>
    </section>
  );
}

const CHECKUP_STEPS: { n: 1 | 2 | 3 | 4; label: string; sub: string }[] = [
  { n: 1, label: "가게 정보", sub: "Step 1" },
  { n: 2, label: "100점 진단", sub: "Step 2" },
  { n: 3, label: "비즈니스 DNA", sub: "Step 3" },
  { n: 4, label: "비즈니스 캔버스", sub: "Step 4" },
];

export default function CheckupView() {
  const auth = useAuth();
  const ent = useEntitlement();
  // /checkup 첫 진입(visit)을 전환 퍼널에 남깁니다(개인정보 0건).
  useFunnelVisit("/checkup");
  // 비회원 익명 요약은 진단 1건당 1번만 보냅니다.
  const guestSentRef = useRef<Set<string>>(new Set());
  const [records, setRecords] = useState<CheckupRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<"form" | "result">("form");
  const [timing, setTiming] = useState<CheckupTiming>("before");
  const [scores, setScores] = useState<CheckupScores>({
    ...DEFAULT_CHECKUP_SCORES,
  });
  const [weeklyInquiries, setWeeklyInquiries] = useState("");
  const [memo, setMemo] = useState("");
  const [store, setStore] = useState<CheckupStoreInfo>({ ...EMPTY_STORE });
  const [storeError, setStoreError] = useState("");
  const [dna, setDna] = useState<CheckupDnaAnswers>({ ...DEFAULT_DNA_ANSWERS });
  const [leanCanvas, setLeanCanvas] = useState<CheckupLeanCanvas>({ ...EMPTY_LEAN_CANVAS });
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [inflowType, setInflowType] = useState("");
  const [strengthType, setStrengthType] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [recheckNotice, setRecheckNotice] = useState("");
  // 재진단 진입 시 보여 줄 지난 DNA 유형 (없으면 "")
  const [prevDnaLabel, setPrevDnaLabel] = useState("");
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const local = readLocalCheckups();
    const draft = readCheckupDraft();
    const initialTab: "form" | "result" = draft ? "form" : local.length > 0 ? "result" : "form";
    Promise.resolve().then(() => {
      if (!alive) return;
      setRecords(local);
      setLoaded(true);
      setTab(initialTab);
      setSelectedId(draft ? null : (local[0]?.id ?? null));
      if (draft) {
        // 이탈 전 입력 상태를 그대로 이어서 작성합니다.
        setStep(draft.step);
        setTiming(draft.timing);
        setScores(draft.scores);
        setWeeklyInquiries(draft.weeklyInquiries);
        setMemo(draft.memo);
        setStore(draft.store);
        setDna(draft.dna);
        setLeanCanvas(draft.leanCanvas);
        setInflowType(draft.inflowType);
        setStrengthType(draft.strengthType);
        setDraftRestored(true);
        // 이탈 전 Step 2 이상까지 갔다면 이미 진단을 시작한 방문자입니다.
        if (draft.step >= 2) trackFunnel("checkup_start", { path: "/checkup", once: true });
      } else {
        setTiming(latestOf(local, "before") ? "after" : "before");
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  // /checkup 으로 넘어오면 스티키 헤더(57px)에 첫 제목이 가리지 않도록 맨 위에서 시작합니다(2027-01-01 E2E).
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);

  // 로그인한 회원만 서버에 저장된 진단 기록을 불러와 이 기기 기록과 합칩니다.
  // (비로그인 상태로 GET /api/checkup 을 부르면 401 이 되어 브라우저 콘솔에 오류가 남으므로 auth.status === "in" 일 때만 호출)
  useEffect(() => {
    if (auth.status !== "in") return;
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/checkup", {
          headers: await authHeader(),
          cache: "no-store",
        });
        const d = (await res.json()) as { ok?: boolean; checkups?: unknown };
        if (!d.ok || !Array.isArray(d.checkups)) return;
        const local = readLocalCheckups();
        const draft = readCheckupDraft();
        const dbList = d.checkups
          .map(readCheckupRecord)
          .filter((r): r is CheckupRecord => r !== null);
        const merged = mergeRecords(local, dbList);
        writeLocalCheckups(merged);
        if (!alive) return;
        setRecords(merged);
        if (local.length === 0 && !draft && merged.length > 0) {
          setTab("result");
          setSelectedId(merged[0].id);
        }
        if (!draft) setTiming(latestOf(merged, "before") ? "after" : "before");
        setLoaded(true);
      } catch {
        // DB를 못 읽어도 이 기기 기록으로 화면은 그대로
      }
    })();
    return () => {
      alive = false;
    };
  }, [auth.status]);

  // 4단계 입력 중간 상태를 localStorage 에 자동 저장합니다(이탈해도 이어서 작성).
  useEffect(() => {
    if (tab !== "form" || !loaded) return;
    writeCheckupDraft({
      step,
      timing,
      scores,
      weeklyInquiries,
      memo,
      store,
      dna,
      leanCanvas,
      inflowType,
      strengthType,
    });
  }, [tab, loaded, step, timing, scores, weeklyInquiries, memo, store, dna, leanCanvas, inflowType, strengthType]);

  const liveAreas = areaScores(scores);
  const liveTotal = liveAreas.inflow + liveAreas.trust + liveAreas.conversion;
  const industry = storeIndustry(store);
  const leanIndustry = leanCanvasIndustryOf(store);
  const leanQuestions = leanCanvasQuestions(leanIndustry);
  const cap = planCapability(ent.plan);
  const monthOf = (iso: string) =>
    new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" }).slice(0, 7);
  // 이번 달 키는 브라우저에서 마운트된 뒤에 계산합니다(정적 prerender 중 new Date() 금지).
  const [thisMonthKey, setThisMonthKey] = useState("");
  useEffect(() => {
    Promise.resolve().then(() =>
      setThisMonthKey(
        new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" }).slice(0, 7),
      ),
    );
  }, []);
  const recheckBlocked =
    cap.recheckPerMonth === 1 &&
    !!thisMonthKey &&
    records.some((r) => monthOf(r.createdAt) === thisMonthKey);

  function setStoreField<K extends keyof CheckupStoreInfo>(
    k: K,
    v: CheckupStoreInfo[K],
  ) {
    setStore((prev) => ({ ...prev, [k]: v }));
    if (k === "industryKey") {
      // 업종을 바꾸면 새 업종 칩에 없는 비즈니스 캔버스 선택은 비워(맞지 않는 칩이 남지 않게).
      const nextStore = { ...store, [k]: v } as CheckupStoreInfo;
      const nextQs = leanCanvasQuestions(leanCanvasIndustryOf(nextStore));
      setLeanCanvas((lc) => {
        let changed = false;
        const out = { ...lc };
        for (const q of nextQs) {
          const cur = out[q.key];
          if (cur.choice && !q.chips.includes(cur.choice)) {
            out[q.key] = { ...cur, choice: "" };
            changed = true;
          }
        }
        return changed ? out : lc;
      });
    }
    setStoreError("");
  }

  function setDnaAnswer(id: CheckupDnaKey, value: number) {
    setDna((prev) => ({ ...prev, [id]: value }));
  }

  function setLeanChoice(key: CheckupLeanCanvasKey, choice: string) {
    setLeanCanvas((prev) => ({
      ...prev,
      [key]: { ...prev[key], choice: prev[key].choice === choice ? "" : choice },
    }));
  }

  function setLeanCustom(key: CheckupLeanCanvasKey, custom: string) {
    setLeanCanvas((prev) => ({
      ...prev,
      [key]: { ...prev[key], custom: custom.slice(0, 160) },
    }));
  }

  function goNextFromStep1() {
    const problem = storeProblem(store);
    if (problem) {
      setStoreError(problem);
      return;
    }
    setStoreError("");
    trackFunnel("checkup_start", { path: "/checkup", once: true });
    setStep(2);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setScore(id: CheckupQuestionId, value: number) {
    const v = Math.min(10, Math.max(0, Math.round(value)));
    trackFunnel("checkup_start", { path: "/checkup", once: true });
    setScores((s) => ({ ...s, [id]: v }));
  }

  function openForm() {
    setTiming(latestOf(records, "before") ? "after" : "before");
    setScores({ ...DEFAULT_CHECKUP_SCORES });
    setWeeklyInquiries("");
    setMemo("");
    // 같은 가게이므로 지난 가게 정보·밀착 DNA·비즈니스 캔버스·유입·강점은 그대로 이어받습니다.
    const prevRec = sortCheckups(records)[0] ?? null;
    const prev = prevRec?.profile;
    setStore(prev?.store ? { ...EMPTY_STORE, ...prev.store } : { ...EMPTY_STORE });
    setDna(prev?.dna ? { ...DEFAULT_DNA_ANSWERS, ...prev.dna } : { ...DEFAULT_DNA_ANSWERS });
    // ⑦ 재진단 진입: 지난 DNA와 달라진 점이 있으면 바꿀 수 있게 지난 유형을 안내합니다.
    const prevHasDna =
      !!prev?.dna && Object.values(prev.dna).some((v) => v !== 3);
    if (prevRec && prevHasDna) {
      const prevPoint = resolveCompassFromAnswers(prevRec.profile, prevRec.scores);
      const prevType = dnaTypeForAngle(prevPoint.angle);
      setPrevDnaLabel(`${prevType.emoji} ${prevType.name} · ${prevPoint.angle}°`);
    } else {
      setPrevDnaLabel("");
    }
    setLeanCanvas(
      prev?.leanCanvas ? { ...EMPTY_LEAN_CANVAS, ...prev.leanCanvas } : { ...EMPTY_LEAN_CANVAS },
    );
    setStoreError("");
    setInflowType(prev?.inflowType ?? inflowType);
    setStrengthType(prev?.strengthType ?? strengthType);
    setStep(1);
    setDraftRestored(false);
    setRecheckNotice("");
    setTab("form");
    setSaving(false);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function submit() {
    if (saving) return;
    if (recheckBlocked) {
      setRecheckNotice(
        "라이트 플랜은 밀착 나침반 재진단이 월 1회예요. 프로·VIP에서는 수시 무제한 재진단 + 매장 관리가 열려요.",
      );
      openPaywall("라이트 플랜은 나침반 재진단이 월 1회예요. 프로는 수시 무제한 재진단 + 매장 2곳 관리.");
      return;
    }
    const problem = storeProblem(store);
    if (problem) {
      setStoreError(problem);
      setStep(1);
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setSaving(true);
    const createdAt = new Date().toISOString();
    const inquiries =
      weeklyInquiries.trim() === "" ? null : Number(weeklyInquiries);
    const leanToSave = hasLeanCanvasSignal(leanCanvas) ? leanCanvas : null;
    const rec = buildCheckup({
      id: `local-${createdAt}-${Math.random().toString(36).slice(2, 8)}`,
      timing,
      scores,
      weeklyInquiries: Number.isFinite(inquiries) ? inquiries : null,
      memo,
      createdAt,
      profile: { industry, inflowType, strengthType, dna, store, leanCanvas: leanToSave },
    });
    // 4방향 고객 나침반 위치·비즈니스 캔버스를 저장 → 채널 최적화·콘텐츠 스튜디오 추천 주력 채널로 연결
    saveCompass(resolveCompassFromAnswers(rec.profile, rec.scores), "checkup");
    saveLeanCanvas(leanToSave);
    clearCheckupDraft();
    setDraftRestored(false);
    const next = mergeRecords([rec, ...records], []);
    writeLocalCheckups(next);
    setRecords(next);
    setSelectedId(rec.id);
    setTab("result");
    // 진단 완료(결과 화면 도달)를 전환 퍼널에 남깁니다.
    trackFunnel("checkup_complete", { path: "/checkup" });
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    // 비회원: 개인정보 없이 익명 요약만 백그라운드로 1회 전송하고 바로 끝냅니다.
    const isGuest = auth.status === "out" || auth.status === "unavailable";
    if (isGuest) {
      if (!guestSentRef.current.has(rec.id)) {
        guestSentRef.current.add(rec.id);
        void postGuestSummary(rec);
      }
      setSaving(false);
      return;
    }

    try {
      const res = await fetch("/api/checkup", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ checkup: rec }),
        signal: AbortSignal.timeout(8_000),
      });
      const d = (await res.json()) as { ok?: boolean; checkup?: unknown };
      const saved = d.ok ? readCheckupRecord(d.checkup) : null;
      if (saved) {
        const merged = mergeRecords(
          next.map((r) => (r.id === rec.id ? saved : r)),
          [],
        );
        writeLocalCheckups(merged);
        setRecords(merged);
        setSelectedId((id) => (id === rec.id ? saved.id : id));
      }
    } catch {
      // 이 기기에는 이미 저장됨
    } finally {
      setSaving(false);
    }
  }

  const isGuest = auth.status === "out" || auth.status === "unavailable";
  // 로그인 + 활성 이용권(7일 체험·구독·대표) 회원만 전체 결과(처방·Before/After)를 봅니다.
  // 비회원·미구독 회원에게는 갈고리 ② 결과(점수·약점 #1 공개 + 잠금)를 보여 줍니다.
  const isActiveMember = auth.status === "in" && ent.status === "active";
  const memberChecking = auth.status === "in" && ent.status === "loading";
  const before = latestOf(records, "before");
  const after = latestOf(records, "after");
  const comparison = before && after ? compareCheckups(before, after) : null;
  const selected =
    records.find((r) => r.id === selectedId) ?? records[0] ?? null;

  // 보고 있는 진단 기록의 나침반 위치를 최신 추천으로 저장합니다.
  const selectedProfileKey = selected
    ? `${selected.id}|${selected.profile?.inflowType ?? ""}|${selected.profile?.strengthType ?? ""}|${selected.profile?.industry ?? ""}|${JSON.stringify(selected.profile?.dna ?? null)}|${JSON.stringify(selected.profile?.leanCanvas ?? null)}`
    : "";
  useEffect(() => {
    if (!selected) return;
    saveCompass(resolveCompassFromAnswers(selected.profile, selected.scores), "checkup");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProfileKey]);

  const previewCompass = resolveCompassFromAnswers(
    { industry, inflowType, strengthType, dna, store, leanCanvas },
    scores,
  );
  const previewDnaType = dnaTypeForAngle(previewCompass.angle);
  const previewLeanPrescription = leanCanvasPrescription(
    leanCanvas,
    previewCompass.primaryChannel ?? previewCompass.channels[0],
  );

  return (
    <div ref={topRef} className="flex flex-col gap-5">
      {/* 탭 */}
      <div
        className="grid grid-cols-2 gap-2 rounded-2xl border border-line bg-white p-1.5 shadow-sm"
        role="tablist"
        aria-label="정밀 진단 화면"
      >
        <button
          type="button"
          role="tab"
          id="checkup-tab-form"
          aria-selected={tab === "form"}
          aria-controls="checkup-panel-form"
          onClick={() => setTab("form")}
          className={`h-11 rounded-xl text-[15px] font-bold ${
            tab === "form" ? "bg-navy text-white" : "text-ink/60 hover:bg-bg"
          }`}
        >
          ✏️ 진단하기
        </button>
        <button
          type="button"
          role="tab"
          id="checkup-tab-result"
          aria-selected={tab === "result"}
          aria-controls="checkup-panel-result"
          onClick={() => setTab("result")}
          className={`h-11 rounded-xl text-[15px] font-bold ${
            tab === "result" ? "bg-navy text-white" : "text-ink/60 hover:bg-bg"
          }`}
        >
          📈 결과 · 전후 비교
          {records.length > 0 && (
            <span className="ml-1 text-[13px] font-semibold opacity-80">
              {records.length}
            </span>
          )}
        </button>
      </div>

      {tab === "form" && (
        <div
          role="tabpanel"
          id="checkup-panel-form"
          aria-labelledby="checkup-tab-form"
          className="flex flex-col gap-5"
        >
          {isGuest && (
            <p className="rounded-2xl border border-[#F2A6BE]/35 bg-rose-soft px-4 py-3 text-[12.5px] leading-relaxed text-ink/70">
              <b className="font-bold text-ink">로그인 없이 바로 진단할 수 있어요.</b> 결과는
              이 기기에 저장되고, 점수·가장 아픈 약점 #1을 바로 보여 드려요. 맞춤 처방전은
              아래 <b>7일 무료로 열기</b> 버튼으로 이어서 볼 수 있어요.
            </p>
          )}
                    <nav aria-label="진단 단계" className="rounded-2xl border border-line bg-white p-2 shadow-sm">
                      <ol className="grid grid-cols-4 gap-1">
                        {CHECKUP_STEPS.map((st) => {
                          const on = step === st.n;
                          const done = step > st.n;
                          return (
                            <li key={st.n}>
                              <button
                                type="button"
                                onClick={() => {
                                  setStep(st.n);
                                  topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                                }}
                                aria-current={on ? "step" : undefined}
                                className={`flex w-full flex-col items-center rounded-xl px-0.5 py-2 text-center transition ${
                                  on
                                    ? "bg-navy text-white shadow-sm"
                                    : done
                                      ? "bg-mint-soft text-mint-strong"
                                      : "bg-bg text-ink/50"
                                }`}
                              >
                                <span className={`text-[9.5px] font-bold tracking-tight sm:text-[10.5px] ${on ? "text-mint" : ""}`}>
                                  {done ? "✓ " : ""}
                                  {st.sub}
                                </span>
                                <span className="mt-0.5 text-[10.5px] leading-tight font-bold tracking-tight whitespace-nowrap sm:text-[13px]">
                                  {st.label}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ol>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
                        <div
                          className="h-full rounded-full bg-mint transition-[width] duration-300"
                          style={{ width: `${(step / 4) * 100}%` }}
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 px-1">
                        <span className="text-[11.5px] leading-snug font-semibold text-mint-strong" role="status">
                          {draftRestored
                            ? "✓ 작성 중이던 내용을 불러왔어요 · 자동 저장 중"
                            : "입력 중인 내용은 이 기기에 자동 저장돼요"}
                        </span>
                        <span className="text-[11px] font-semibold text-ink/40 tabular-nums">{step} / 4 단계</span>
                      </div>
                    </nav>
                    {recheckBlocked && (
                      <section
                        role="status"
                        className="flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <p>
                          <b>라이트 플랜 · 이번 달 밀착 나침반 재진단 1회를 사용했어요.</b> 프로는
                          수시 무제한 재진단 + 매장 2곳 관리가 열려요.
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            openPaywall(
                              "라이트 플랜은 나침반 재진단이 월 1회예요. 프로는 수시 무제한 재진단 + 매장 2곳 관리.",
                            )
                          }
                          className="h-9 shrink-0 rounded-xl bg-navy px-3 text-[12.5px] font-bold text-white"
                        >
                          프로로 무제한 재진단 →
                        </button>
                      </section>
                    )}
                    {recheckNotice && !recheckBlocked && (
                      <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] font-semibold text-red-700">
                        {recheckNotice}
                      </p>
                    )}

                    {step === 1 && (
                      <>
                        <section className={`${card} scroll-mt-20`} id="checkup-store">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-navy px-2.5 py-1 text-[11.5px] font-bold text-mint">Step 1</span>
                            <h2 className="text-[18px] font-bold">우리 가게 기본 정보</h2>
                          </div>
                          <p className="mt-1 text-[13px] leading-relaxed text-ink/60">
                            1주차 설문과 같은 기본 정보예요. 상호명·업종·지역·운영 기간·종사자 수·월 마케팅 예산은
                            나침반 리포트와 AI 처방 문장에 그대로 반영됩니다.
                          </p>
                          <div className="mt-4 flex flex-col gap-4">
                            <label htmlFor="store-name" className="block">
                              <span className="mb-1.5 block text-[15px] font-semibold">
                                상호명(가게 이름) <span className="text-[12px] font-bold text-mint-strong">필수</span>
                              </span>
                              <input
                                id="store-name"
                                type="text"
                                value={store.name}
                                maxLength={40}
                                placeholder="예) 온기제과"
                                onChange={(e) => setStoreField("name", e.target.value)}
                                className="h-12 w-full rounded-xl border border-line bg-white px-3 text-[16px] focus:border-navy focus:outline-none"
                              />
                            </label>

                            <fieldset>
                              <legend className="text-[15px] font-semibold">
                                업종 <span className="text-[12px] font-bold text-mint-strong">필수</span>
                              </legend>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {STORE_INDUSTRIES.map((it) => {
                                  const on = store.industryKey === it;
                                  return (
                                    <button
                                      key={it}
                                      type="button"
                                      aria-pressed={on}
                                      onClick={() => setStoreField("industryKey", on ? "" : it)}
                                      className={`min-h-10 rounded-xl border px-3 py-2 text-[13px] font-semibold ${
                                        on ? "border-mint bg-mint-soft text-ink ring-2 ring-mint/30" : "border-line bg-white text-ink/65"
                                      }`}
                                    >
                                      {it}
                                    </button>
                                  );
                                })}
                              </div>
                              {store.industryKey === STORE_INDUSTRY_ETC && (
                                <input
                                  type="text"
                                  value={store.industryCustom}
                                  maxLength={30}
                                  placeholder="업종을 직접 적어 주세요 (예) 반려동물 미용"
                                  aria-label="업종 직접 입력"
                                  onChange={(e) => setStoreField("industryCustom", e.target.value)}
                                  className="mt-2 h-12 w-full rounded-xl border border-line bg-white px-3 text-[16px] focus:border-navy focus:outline-none"
                                />
                              )}
                            </fieldset>

                            <label htmlFor="store-area" className="block">
                              <span className="mb-1.5 block text-[15px] font-semibold">
                                지역/상권 <span className="text-[12px] font-bold text-mint-strong">필수</span>
                              </span>
                              <input
                                id="store-area"
                                type="text"
                                value={store.area}
                                maxLength={40}
                                placeholder="예) 구미 신평동 · 성수동 카페거리"
                                onChange={(e) => setStoreField("area", e.target.value)}
                                className="h-12 w-full rounded-xl border border-line bg-white px-3 text-[16px] focus:border-navy focus:outline-none"
                              />
                            </label>

                            <fieldset>
                              <legend className="text-[15px] font-semibold">
                                운영 기간 <span className="text-[12px] font-bold text-mint-strong">필수</span>
                              </legend>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {STORE_TENURES.map((it) => {
                                  const on = store.tenure === it;
                                  return (
                                    <button
                                      key={it}
                                      type="button"
                                      aria-pressed={on}
                                      onClick={() => setStoreField("tenure", on ? "" : it)}
                                      className={`min-h-10 rounded-xl border px-3 py-2 text-[13px] font-semibold ${
                                        on ? "border-mint bg-mint-soft text-ink ring-2 ring-mint/30" : "border-line bg-white text-ink/65"
                                      }`}
                                    >
                                      {it}
                                    </button>
                                  );
                                })}
                              </div>
                            </fieldset>

                            <fieldset>
                              <legend className="text-[15px] font-semibold">
                                종사자 수 <span className="text-[12px] font-bold text-mint-strong">필수</span>
                              </legend>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {STORE_STAFFS.map((it) => {
                                  const on = store.staff === it;
                                  return (
                                    <button
                                      key={it}
                                      type="button"
                                      aria-pressed={on}
                                      onClick={() => setStoreField("staff", on ? "" : it)}
                                      className={`min-h-10 rounded-xl border px-3 py-2 text-[13px] font-semibold ${
                                        on ? "border-mint bg-mint-soft text-ink ring-2 ring-mint/30" : "border-line bg-white text-ink/65"
                                      }`}
                                    >
                                      {it}
                                    </button>
                                  );
                                })}
                              </div>
                            </fieldset>

                            <fieldset>
                              <legend className="text-[15px] font-semibold">
                                월 온라인/마케팅 투자 비용 <span className="text-[12px] font-bold text-mint-strong">필수</span>
                              </legend>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {STORE_BUDGETS.map((it) => {
                                  const on = store.marketingBudget === it;
                                  return (
                                    <button
                                      key={it}
                                      type="button"
                                      aria-pressed={on}
                                      onClick={() => setStoreField("marketingBudget", on ? "" : it)}
                                      className={`min-h-10 rounded-xl border px-3 py-2 text-[13px] font-semibold ${
                                        on ? "border-mint bg-mint-soft text-ink ring-2 ring-mint/30" : "border-line bg-white text-ink/65"
                                      }`}
                                    >
                                      {it}
                                    </button>
                                  );
                                })}
                              </div>
                            </fieldset>
                          </div>
                          {storeError && (
                            <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] font-semibold text-red-700">
                              {storeError}
                            </p>
                          )}
                        </section>

              {/* 시점 · 주간 문의 */}
                        <section className={card}>
                          <h2 className="text-[17px] font-bold">언제 하는 진단인가요?</h2>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            {(["before", "after"] as CheckupTiming[]).map((t) => (
                              <button
                                key={t}
                                type="button"
                                aria-pressed={timing === t}
                                onClick={() => setTiming(t)}
                                className={`min-h-14 rounded-xl border px-3 py-2 text-left text-[14px] font-semibold leading-snug ${
                                  timing === t
                                    ? "border-mint bg-mint-soft text-ink ring-2 ring-mint/30"
                                    : "border-line bg-white text-ink/65"
                                }`}
                              >
                                <span className="block text-[12px] font-semibold text-mint-strong">
                                  {t === "before" ? "1주차" : "4주차"}
                                </span>
                                {t === "before" ? "사전 진단 (Before)" : "사후 진단 (After)"}
                              </button>
                            ))}
                          </div>
                          <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            <label htmlFor="checkup-inquiries" className="block">
                              <span className="mb-1.5 block text-[15px] font-semibold">
                                최근 1주일 온라인 문의·예약 건수{" "}
                                <span className="font-normal text-ink/50">(선택)</span>
                              </span>
                              <span className="flex items-center gap-2">
                                <input
                                  id="checkup-inquiries"
                                  type="text"
                                  inputMode="numeric"
                                  value={weeklyInquiries}
                                  placeholder="예) 3"
                                  onChange={(e) =>
                                    setWeeklyInquiries(
                                      e.target.value.replace(/\D/g, "").slice(0, 6),
                                    )
                                  }
                                  className="h-12 w-full rounded-xl border border-line bg-white px-3 text-[16px] focus:border-navy focus:outline-none"
                                />
                                <span className="shrink-0 text-[15px] text-ink/60">건</span>
                              </span>
                            </label>
                            <label htmlFor="checkup-memo" className="block">
                              <span className="mb-1.5 block text-[15px] font-semibold">
                                가장 답답한 점·목표 한 줄{" "}
                                <span className="font-normal text-ink/50">(선택)</span>
                              </span>
                              <input
                                id="checkup-memo"
                                type="text"
                                value={memo}
                                maxLength={120}
                                placeholder="예) 릴스 올려도 문의가 0건 / 4주 뒤 주간 문의 3건"
                                onChange={(e) => setMemo(e.target.value)}
                                className="h-12 w-full rounded-xl border border-line bg-white px-3 text-[16px] focus:border-navy focus:outline-none"
                              />
                            </label>
                          </div>
                          <p className="mt-3 text-[13px] text-ink/50">
                            1주차와 4주차에 같은 기준으로 응답하면 점수와 주간 문의 변화를 자동으로
                            비교해 드려요. 처음 값은 5점(보통)이에요.
                          </p>
                        </section>
                        <button
                          type="button"
                          onClick={goNextFromStep1}
                          className="h-14 w-full rounded-2xl bg-navy text-[16px] font-bold text-white shadow-sm hover:bg-slate-800"
                        >
                          다음 · 100점 마케팅 건강 진단 →
                        </button>
                      </>
                    )}
                    {step === 2 && (
                      <>
                        <section className={`${card} flex flex-wrap items-center justify-between gap-2`}>
                          <div className="min-w-0">
                            <span className="rounded-full bg-navy px-2.5 py-1 text-[11.5px] font-bold text-mint">Step 2</span>
                            <h2 className="mt-1.5 text-[18px] font-bold">100점 마케팅 건강 진단</h2>
                            <p className="mt-0.5 text-[13px] leading-relaxed text-ink/60">
                              유입 30 · 신뢰 40 · 전환 30, 10문항이에요. 0 · 3 · 5 · 8 · 10 다섯 단계 중에서 고르거나 끌어서 맞춰 주세요.
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-mint-soft px-3 py-1 text-[15px] font-bold text-mint-strong tabular-nums">
                            {liveTotal} / 100점
                          </span>
                        </section>
              <div className="sticky top-14 z-10 rounded-2xl border border-line bg-white/95 px-4 py-3 shadow-sm backdrop-blur lg:top-2">
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
                              <span>
                                유입 <b className="tabular-nums">{liveAreas.inflow}</b>
                                <span className="text-ink/45">/30</span>
                              </span>
                              <span>
                                신뢰 <b className="tabular-nums">{liveAreas.trust}</b>
                                <span className="text-ink/45">/40</span>
                              </span>
                              <span>
                                전환 <b className="tabular-nums">{liveAreas.conversion}</b>
                                <span className="text-ink/45">/30</span>
                              </span>
                            </div>
                            <span className="text-[22px] leading-none font-bold tabular-nums">
                              {liveTotal}
                              <span className="text-[13px] font-medium text-ink/50">
                                {" "}
                                /100점
                              </span>
                            </span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                            <div
                              className="h-full rounded-full bg-mint transition-[width] duration-200"
                              style={{ width: `${liveTotal}%` }}
                            />
                          </div>
                        </div>    {/* 10문항 */}
                        {CHECKUP_SECTIONS.map((sec) => {
                          const qs = CHECKUP_QUESTIONS.filter((q) => q.area === sec.area);
                          return (
                            <section key={sec.area} className={card}>
                              <header className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-[22px]" aria-hidden>
                                    {sec.emoji}
                                  </span>
                                  <div>
                                    <h2 className="text-[18px] font-bold">
                                      {sec.label} 진단{" "}
                                      <span className="text-[14px] font-semibold text-ink/50">
                                        ({sec.max}점)
                                      </span>
                                    </h2>
                                    <p className="text-[13px] text-ink/55">{sec.desc}</p>
                                  </div>
                                </div>
                                <span className="rounded-full bg-mint-soft px-3 py-1 text-[14px] font-bold text-mint-strong tabular-nums">
                                  {liveAreas[sec.area]} / {sec.max}
                                </span>
                              </header>

                              <div className="mt-4 flex flex-col gap-4">
                                {qs.map((q) => {
                                  const v = scores[q.id];
                                  const steps = [
                                    { n: 0, t: q.guide0 },
                                    { n: 3, t: q.guide3 },
                                    { n: 5, t: q.guide5 },
                                    { n: 8, t: q.guide8 },
                                    { n: 10, t: q.guide10 },
                                  ] as const;
                                  const nearestStep = steps.reduce((a, b) =>
                                    Math.abs(b.n - v) < Math.abs(a.n - v) ? b : a,
                                  );
                                  return (
                                    <fieldset
                                      key={q.id}
                                      className="rounded-xl border border-line p-4"
                                    >
                                      <legend className="sr-only">{q.title}</legend>
                                      <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                          <p className="text-[16px] leading-snug font-bold">
                                            {q.title}
                                          </p>
                                          <p className="mt-0.5 text-[13px] leading-relaxed text-ink/60">
                                            {q.hint}
                                          </p>
                                        </div>
                                        <span className="rounded-lg bg-navy px-2.5 py-1 text-[15px] font-bold text-white tabular-nums">
                                          {v}점
                                        </span>
                                      </div>

                                      <div
                                        role="group"
                                        aria-label={`${q.title} 5단계 점수 선택 (0·3·5·8·10점)`}
                                        className="mt-3 grid grid-cols-5 gap-1.5"
                                      >
                                        {steps.map((g) => {
                                          const on = v === g.n;
                                          const near = !on && nearestStep.n === g.n;
                                          return (
                                            <button
                                              key={g.n}
                                              type="button"
                                              onClick={() => setScore(q.id, g.n)}
                                              aria-pressed={on}
                                              aria-label={`${g.n}점: ${g.t}`}
                                              title={g.t}
                                              className={`flex h-[52px] flex-col items-center justify-center rounded-xl border text-center transition active:scale-[0.98] ${
                                                on
                                                  ? "border-[#E23D8B] bg-[#FDE9F1] text-[#A82A66] shadow-[0_4px_10px_-6px_rgba(226,61,139,0.6)]"
                                                  : near
                                                    ? "border-mint bg-mint-soft/60 text-ink"
                                                    : "border-line bg-bg text-ink/60"
                                              }`}
                                            >
                                              <b className="text-[15px] leading-none font-extrabold tabular-nums">
                                                {g.n}
                                              </b>
                                              <span className="mt-1 text-[10px] leading-none font-semibold">
                                                점
                                              </span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <p className="mt-2 rounded-lg bg-[#FBF7F9] px-2.5 py-2 text-[12px] leading-snug text-ink/70">
                                        <b className="font-bold text-mint-strong">
                                          {nearestStep.n}점 기준
                                        </b>{" "}
                                        · {nearestStep.t}
                                      </p>

                                      <div className="mt-3 flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setScore(q.id, v - 1)}
                                          disabled={v <= 0}
                                          aria-label={`${q.title} 1점 내리기`}
                                          className="h-10 w-10 shrink-0 rounded-lg border border-line bg-white text-[20px] leading-none font-bold disabled:opacity-35"
                                        >
                                          −
                                        </button>
                                        <input
                                          type="range"
                                          min={0}
                                          max={10}
                                          step={1}
                                          value={v}
                                          onChange={(e) =>
                                            setScore(q.id, Number(e.target.value))
                                          }
                                          aria-label={`${q.title} 점수 (0~10점)`}
                                          className="h-9 min-w-0 flex-1 accent-[#10b981]"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => setScore(q.id, v + 1)}
                                          disabled={v >= 10}
                                          aria-label={`${q.title} 1점 올리기`}
                                          className="h-10 w-10 shrink-0 rounded-lg border border-line bg-white text-[20px] leading-none font-bold disabled:opacity-35"
                                        >
                                          +
                                        </button>
                                      </div>
                                    </fieldset>
                                  );
                                })}
                              </div>
                            </section>
                          );
                        })}
                        <div className="grid grid-cols-[auto_1fr] gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setStep(1);
                              topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                            }}
                            className="h-14 rounded-2xl border border-line bg-white px-4 text-[15px] font-semibold"
                          >
                            ← 이전
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStep(3);
                              topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                            }}
                            className="h-14 rounded-2xl bg-navy px-4 text-[16px] font-bold text-white shadow-sm hover:bg-slate-800"
                          >
                            다음 · 비즈니스 DNA 나침반 →
                          </button>
                        </div>
                      </>
                    )}
                    {step === 3 && (
                      <>
                        <section className={card}>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-navy px-2.5 py-1 text-[11.5px] font-bold text-mint">Step 3</span>
                            <h2 className="text-[18px] font-bold">🧬 비즈니스 DNA 16문항 · 밀착 나침반</h2>
                          </div>
                          <p className="mt-1 text-[13px] leading-relaxed text-ink/60">
                            16문항 · 1~5점. 가로축(동네 상권 ↔ 온라인 확장) 8문항과 세로축(실력·검증 ↔ 분위기·감성)
                            8문항으로 0°~359° 연속 각도를 계산하고, 22.5° 간격 16방위로 16가지 비즈니스 DNA 유형
                            이름표를 붙여 드려요.
                          </p>
                          {prevDnaLabel && (
                            <p
                              role="note"
                              className="mt-3 rounded-xl border border-[#F2DFE8] bg-[#FDF2F8] px-3.5 py-2.5 text-[13px] leading-relaxed font-bold text-[#A82A66]"
                            >
                              ↻ 지난번 DNA와 달라진 점이 있다면 바꿔 주세요.
                              <span className="mt-0.5 block text-[12px] font-semibold text-ink/60">
                                지난 진단 DNA: {prevDnaLabel}
                              </span>
                            </p>
                          )}
                          <div className="mt-4 flex flex-col gap-5">
                            {(["scope", "style"] as const).map((axis) => {
                              const qs = CHECKUP_DNA_QUESTIONS.filter((q) => q.axis === axis);
                              const offset = axis === "scope" ? 0 : 8;
                              return (
                                <div key={axis} className="flex flex-col gap-3">
                                  <h3 className="flex flex-wrap items-center gap-2 text-[13.5px] font-bold">
                                    <span
                                      className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                                        axis === "scope"
                                          ? "bg-mint-soft text-mint-strong"
                                          : "bg-violet-50 text-violet-700"
                                      }`}
                                    >
                                      {axis === "scope" ? "가로축" : "세로축"}
                                    </span>
                                    {axis === "scope"
                                      ? "동네 상권 ↔ 온라인 확장 (8문항)"
                                      : "실력·검증 ↔ 분위기·감성 (8문항)"}
                                  </h3>
                                  {qs.map((q, qi) => {
                                    const v = dna[q.id];
                                    return (
                                      <fieldset key={q.id} className="rounded-xl border border-line p-3.5 sm:p-4">
                                        <legend className="sr-only">{q.title}</legend>
                                        <div className="flex items-start justify-between gap-2">
                                          <div className="min-w-0 flex-1">
                                            <p className="text-[15px] leading-snug font-bold">
                                              <span className="mr-1.5 text-[12px] font-bold text-mint-strong tabular-nums">
                                                {offset + qi + 1}.
                                              </span>
                                              {q.title}
                                            </p>
                                            <p className="mt-0.5 text-[12.5px] leading-snug text-ink/55">{q.hint}</p>
                                          </div>
                                          <span className="shrink-0 rounded-lg bg-navy px-2 py-0.5 text-[13px] font-bold text-white tabular-nums">
                                            {v}점
                                          </span>
                                        </div>
                                        <div className="mt-2 flex items-start justify-between gap-2 text-[11.5px] leading-snug font-semibold">
                                          <span className="flex-1 text-mint-strong">1 · {q.lowLabel}</span>
                                          <span className="flex-1 text-right text-violet-700">5 · {q.highLabel}</span>
                                        </div>
                                        <div
                                          role="radiogroup"
                                          aria-label={q.title}
                                          className="mt-2 grid grid-cols-5 gap-1.5"
                                        >
                                          {[1, 2, 3, 4, 5].map((n) => {
                                            const on = v === n;
                                            return (
                                              <button
                                                key={n}
                                                type="button"
                                                role="radio"
                                                aria-checked={on}
                                                aria-label={`${q.title} ${n}점`}
                                                onClick={() => setDnaAnswer(q.id, n)}
                                                className={`h-10 rounded-lg border text-[15px] font-bold tabular-nums transition ${
                                                  on
                                                    ? "border-navy bg-navy text-white shadow-sm"
                                                    : "border-line bg-white text-ink/60 hover:bg-bg"
                                                }`}
                                              >
                                                {n}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </fieldset>
                                    );
                                  })}
                                </div>
                              );
                            })}
                          </div>

                          <details className="mt-4 rounded-xl border border-line bg-bg/60 p-4">
                            <summary className="cursor-pointer text-[13.5px] font-bold">
                              보조 응답 (선택) · 손님이 주로 어떻게 찾아오나요 / 강점 표현
                            </summary>
                            <p className="mt-1 text-[12.5px] leading-relaxed text-ink/55">
                              DNA 16문항을 모두 3점(가운데)으로 두고 저장하면 이 응답과 100점 점수로 각도를
                              추정해요.
                            </p>
                            <div className="mt-3 flex flex-col gap-4">
                              <fieldset className="mt-4">
                                            <legend className="text-[14px] font-bold">
                                              손님이 주로 어떻게 찾아오나요?{" "}
                                              <span className="font-normal text-ink/50">(유입 방식)</span>
                                            </legend>
                                            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                              {CHECKUP_INFLOWS.map((it) => {
                                                const on = inflowType === it.key;
                                                return (
                                                  <button
                                                    key={it.key}
                                                    type="button"
                                                    aria-pressed={on}
                                                    onClick={() => setInflowType(on ? "" : it.key)}
                                                    className={`rounded-xl border px-3 py-2 text-left ${on ? "border-mint bg-mint-soft ring-2 ring-mint/30" : "border-line bg-white hover:bg-bg"}`}
                                                  >
                                                    <span className="flex items-center justify-between gap-2">
                                                      <span className="text-[14px] font-bold">{it.label}</span>
                                                      <span className="shrink-0 text-[11px] font-semibold text-ink/45">
                                                        {it.scope === "local" ? "동네" : "온라인"}
                                                      </span>
                                                    </span>
                                                    <span className="mt-0.5 block text-[12px] leading-snug text-ink/55">
                                                      {it.hint}
                                                    </span>
                                                  </button>
                                                );
                                              })}
                                            </div>
                                          </fieldset>
                              <fieldset className="mt-4">
                                            <legend className="text-[14px] font-bold">
                                              우리 가게 강점은 무엇으로 보여 주나요?{" "}
                                              <span className="font-normal text-ink/50">(강점 응답)</span>
                                            </legend>
                                            <div className="mt-2 grid gap-2 sm:grid-cols-3">
                                              {CHECKUP_STRENGTHS.map((it) => {
                                                const on = strengthType === it.key;
                                                return (
                                                  <button
                                                    key={it.key}
                                                    type="button"
                                                    aria-pressed={on}
                                                    onClick={() => setStrengthType(on ? "" : it.key)}
                                                    className={`rounded-xl border px-3 py-2 text-left ${on ? "border-mint bg-mint-soft ring-2 ring-mint/30" : "border-line bg-white hover:bg-bg"}`}
                                                  >
                                                    <span className="block text-[14px] leading-snug font-bold">
                                                      {it.label}
                                                    </span>
                                                    <span className="mt-0.5 block text-[12px] leading-snug text-ink/55">
                                                      {it.hint}
                                                    </span>
                                                  </button>
                                                );
                                              })}
                                            </div>
                                          </fieldset>
                            </div>
                          </details>

                          <div className="mt-4 rounded-2xl bg-navy px-4 py-3.5 text-white">
                            <p className="text-[12px] font-bold text-mint">
                              🧬 비즈니스 DNA 좌표 ·{" "}
                              <span className="tabular-nums">{previewCompass.angle}°</span>
                            </p>
                            <p className="mt-1 text-[18px] leading-snug font-extrabold">
                              {previewDnaType.emoji} {previewDnaType.name}
                            </p>
                            <p className="mt-0.5 text-[12.5px] text-white/75">{previewDnaType.tagline}</p>
                            <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/70">
                              {previewCompass.zoneLabel} · 추천 주력 채널{" "}
                              <b className="text-white">
                                {previewCompass.primaryChannel ?? previewCompass.channels[0]} ·{" "}
                                {previewCompass.channels[1]}
                              </b>
                            </p>
                            {previewCompass.axisShare && (
                              <p className="mt-1 text-[11.5px] text-white/55 tabular-nums">
                                가로(동네↔온라인) {previewCompass.axisShare.scope}% · 세로(실력↔감성){" "}
                                {previewCompass.axisShare.style}%
                              </p>
                            )}
                            <p className="mt-1 text-[12px] leading-relaxed text-white/60">
                              1순위 채널 전략 · {previewDnaType.strategy}
                            </p>
                          </div>
                          <div className="mt-3">
                            <DnaEncyclopediaLauncher
                              currentAngle={previewCompass.angle}
                              className="w-full"
                            />
                          </div>
                          <CompassAngleGuide
                            point={previewCompass}
                            compact
                            className="mt-3"
                          />
                        </section>

                        <div className="grid grid-cols-[auto_1fr] gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setStep(2);
                              topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                            }}
                            className="h-14 rounded-2xl border border-line bg-white px-4 text-[15px] font-semibold"
                          >
                            ← 이전
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStep(4);
                              topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                            }}
                            className="h-14 rounded-2xl bg-navy px-4 text-[16px] font-bold text-white shadow-sm hover:bg-slate-800"
                          >
                            다음 · 비즈니스 캔버스 →
                          </button>
                        </div>
                      </>
                    )}
                    {step === 4 && (
                      <>
                        <section className={card}>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-navy px-2.5 py-1 text-[11.5px] font-bold text-mint">Step 4</span>
                            <h2 className="text-[18px] font-bold">🧩 비즈니스 캔버스 · 고객 가치 설계</h2>
                          </div>
                          <p className="mt-1 text-[13px] leading-relaxed text-ink/60">
                            Step 1에서 고른 업종(<b>{leanCanvasIndustryLabel(leanIndustry)}</b>)에 맞춰 보기가
                            자동으로 바뀌었어요. ① 고객의 가장 아픈 고민 ② 고객이 진짜 원하는 결과 ③ 우리만의
                            한 끗 차별점 ④ 재방문·객단가 장치(CR)를 고르거나 직접 적어 주세요. 칩 선택과
                            기타(직접 입력)는 둘 다 저장돼요.
                          </p>
                          <div className="mt-4 flex flex-col gap-3.5">
                            {leanQuestions.map((q) => {
                              const ans = leanCanvas[q.key];
                              return (
                                <fieldset key={q.key} className="rounded-xl border border-line p-3.5 sm:p-4">
                                  <legend className="sr-only">{q.title}</legend>
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0 flex-1">
                                      <p className="text-[15px] leading-snug font-bold">
                                        <span className="mr-1.5 text-mint-strong">{q.no}</span>
                                        {q.title}
                                      </p>
                                      <p className="mt-0.5 text-[12.5px] leading-snug text-ink/55">{q.hint}</p>
                                    </div>
                                    {ans.choice && (
                                      <span className="shrink-0 rounded-full bg-mint-soft px-2 py-0.5 text-[11px] font-bold text-mint-strong">
                                        선택됨
                                      </span>
                                    )}
                                  </div>
                                  <div
                                    role="group"
                                    aria-label={`${q.title} 객관식 보기`}
                                    className="mt-2.5 flex flex-wrap gap-1.5"
                                  >
                                    {q.chips.map((chip) => {
                                      const on = ans.choice === chip;
                                      return (
                                        <button
                                          key={chip}
                                          type="button"
                                          aria-pressed={on}
                                          onClick={() => setLeanChoice(q.key, chip)}
                                          className={`min-h-9 rounded-lg border px-2.5 py-1.5 text-left text-[12.5px] leading-snug font-semibold transition ${
                                            on
                                              ? "border-mint bg-mint-soft text-ink ring-2 ring-mint/30"
                                              : "border-line bg-white text-ink/70 hover:bg-bg"
                                          }`}
                                        >
                                          {on ? "✓ " : ""}
                                          {chip}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <label htmlFor={`lean-${q.key}-custom`} className="mt-2.5 block">
                                    <span className="mb-1 block text-[12.5px] font-bold text-ink/65">
                                      기타(직접 입력)
                                    </span>
                                    <input
                                      id={`lean-${q.key}-custom`}
                                      type="text"
                                      value={ans.custom}
                                      maxLength={160}
                                      placeholder={q.placeholder}
                                      onChange={(e) => setLeanCustom(q.key, e.target.value)}
                                      className="h-11 w-full rounded-xl border border-line bg-white px-3 text-[15px] focus:border-navy focus:outline-none"
                                    />
                                  </label>
                                </fieldset>
                              );
                            })}
                          </div>

                          <div className="mt-4 rounded-2xl bg-navy px-4 py-3.5 text-white">
                            <p className="text-[12px] font-bold text-mint">
                              🧩 비즈니스 캔버스 미리보기 · {leanCanvasIndustryLabel(leanIndustry)} 기준
                            </p>
                            {hasLeanCanvasSignal(leanCanvas) ? (
                              <dl className="mt-2 flex flex-col gap-1.5">
                                {LEAN_CANVAS_KEYS.map((k) => {
                                  const q = leanQuestions.find((x) => x.key === k);
                                  const t = [leanCanvas[k].choice, leanCanvas[k].custom]
                                    .filter(Boolean)
                                    .join(" / ");
                                  if (!t) return null;
                                  return (
                                    <div key={k} className="flex gap-2 text-[12.5px] leading-snug">
                                      <dt className="shrink-0 font-bold text-mint/90">{q?.no}</dt>
                                      <dd className="text-white/85">
                                        <b className="font-semibold text-white">{q?.title}</b> · {t}
                                      </dd>
                                    </div>
                                  );
                                })}
                              </dl>
                            ) : (
                              <p className="mt-1 text-[12.5px] leading-relaxed text-white/70">
                                칩을 고르거나 기타(직접 입력)에 적으면 여기에 정리되고, 1순위 채널 문구·매주
                                글감·밀착코치에 그대로 반영돼요. 비워 두고 건너뛰어도 진단 결과는 볼 수 있어요.
                              </p>
                            )}
                            {previewLeanPrescription && (
                              <p className="mt-2 border-t border-white/10 pt-2 text-[12px] leading-relaxed text-mint">
                                💡 {previewLeanPrescription}
                              </p>
                            )}
                            <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/55">
                              현재 밀착 나침반 좌표 {previewCompass.angle}° · 1순위{" "}
                              {previewCompass.primaryChannel ?? previewCompass.channels[0]}
                            </p>
                          </div>
                        </section>

                        <div className="grid grid-cols-[auto_1fr] gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setStep(3);
                              topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                            }}
                            className="h-14 rounded-2xl border border-line bg-white px-4 text-[15px] font-semibold"
                          >
                            ← 이전
                          </button>
                          <button
                            type="button"
                            onClick={submit}
                            disabled={saving || recheckBlocked}
                            className="h-14 rounded-2xl bg-navy px-4 text-[16px] font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
                          >
                            {recheckBlocked
                              ? "이번 달 재진단 완료 · 프로에서 무제한"
                              : saving
                                ? "결과를 정리하는 중…"
                                : `${timing === "before" ? "1주차 Before" : "4주차 After"} 진단 결과 보기 (${liveTotal}점)`}
                          </button>
                        </div>
                        <p className="text-center text-[13px] text-ink/50">
                          누르면 이 기기에 저장하고, 로그인한 경우 계정에도 함께 저장해요. AI 호출은 없어요.
                        </p>
                      </>
                    )}        </div>
      )}

      {tab === "result" && (
        <div
          role="tabpanel"
          id="checkup-panel-result"
          aria-labelledby="checkup-tab-result"
          className="flex flex-col gap-5"
        >
          {!loaded ? (
            <p className={`${card} text-base text-ink/60`}>불러오는 중…</p>
          ) : records.length === 0 ? (
            <section className={`${card} text-center`}>
              <p className="text-[18px] font-bold">아직 진단 기록이 없어요.</p>
              <p className="mt-1 text-[15px] text-ink/60">
                가게 정보와 26문항(100점 진단 10 + 비즈니스 DNA 16) · 비즈니스 캔버스에 답하면 100점 점수·병목 유형·비즈니스 DNA 유형을 바로 보여 드려요.
              </p>
              <button
                type="button"
                onClick={() => setTab("form")}
                className="mt-4 h-12 rounded-xl bg-navy px-5 text-[16px] font-bold text-white"
              >
                정밀 진단 시작하기
              </button>
            </section>
          ) : !isActiveMember ? (
            memberChecking ? (
              <p className={`${card} text-base text-ink/60`}>불러오는 중…</p>
            ) : (
              <CheckupHookResult record={selected ?? records[0]} />
            )
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[14px] text-ink/60">
                  기록 {records.length}건 · 최신순
                </p>
                <button
                  type="button"
                  onClick={openForm}
                  className="h-11 rounded-xl bg-mint px-4 text-[15px] font-bold text-navy shadow-sm hover:brightness-95"
                >
                  {before ? "4주차 After 진단하기" : "1주차 Before 진단하기"}
                </button>
              </div>

              {/* Before / After 비교 */}
              {comparison ? (
                <section className={card}>
                  <header className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-[19px] font-bold">
                      Before → After 변화
                    </h2>
                    <span className="text-[12px] text-ink/45">
                      1주차 {formatCheckupDate(comparison.before.createdAt)} →
                      4주차 {formatCheckupDate(comparison.after.createdAt)}
                    </span>
                  </header>
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className="text-[14px] font-semibold text-ink/55">
                      총점
                    </span>
                    <span className="text-[20px] font-bold text-ink/60 tabular-nums">
                      {comparison.before.total}점
                    </span>
                    <span aria-hidden className="text-ink/40">
                      →
                    </span>
                    <span className="text-[30px] leading-none font-bold tabular-nums">
                      {comparison.after.total}
                      <span className="text-[15px] font-semibold">점</span>
                    </span>
                    <span
                      className={`rounded-full px-3 py-1 text-[14px] font-bold tabular-nums ${diffClass(comparison.totalDiff)}`}
                    >
                      {diffText(comparison.totalDiff)}
                    </span>
                  </div>

                  <div className="mt-4 grid items-start gap-5 md:grid-cols-2">
                    <CompareChart c={comparison} />
                    <div className="flex flex-col gap-3">
                      <ul className="flex flex-col gap-3">
                        {comparison.areas.map((a) => (
                          <li key={a.area}>
                            <div className="flex flex-wrap items-baseline justify-between gap-2 text-[14px]">
                              <span className="font-semibold">
                                {a.label}{" "}
                                <span className="font-normal text-ink/45">
                                  /{a.max}점
                                </span>
                              </span>
                              <span className="tabular-nums">
                                <span className="text-ink/50">
                                  {a.before}
                                </span>
                                <span className="mx-1 text-ink/35">→</span>
                                <b className="text-[16px]">{a.after}</b>
                                <span
                                  className={`ml-2 rounded-full px-2 py-0.5 text-[12px] font-bold ${diffClass(a.diff)}`}
                                >
                                  {diffText(a.diff)}
                                </span>
                              </span>
                            </div>
                            <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-line">
                              <div
                                className="h-full bg-slate-300"
                                style={{ width: `${(a.before / a.max) * 100}%` }}
                              />
                            </div>
                            <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-line">
                              <div
                                className="h-full bg-mint"
                                style={{ width: `${(a.after / a.max) * 100}%` }}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                      <div className="rounded-xl border border-line bg-bg p-4">
                        <p className="text-[13px] font-semibold text-ink/55">
                          주간 온라인 문의·예약
                        </p>
                        <p className="mt-1 flex flex-wrap items-baseline gap-2 text-[18px] font-bold tabular-nums">
                          <span className="text-ink/55">
                            {comparison.inquiries.before === null
                              ? "–"
                              : `${comparison.inquiries.before}건`}
                          </span>
                          <span aria-hidden className="text-[14px] text-ink/40">
                            →
                          </span>
                          <span>
                            {comparison.inquiries.after === null
                              ? "–"
                              : `${comparison.inquiries.after}건`}
                          </span>
                          {comparison.inquiries.diff !== null && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold ${diffClass(comparison.inquiries.diff)}`}
                            >
                              {diffText(comparison.inquiries.diff, "건")}
                            </span>
                          )}
                        </p>
                      </div>
                      <p className="text-[14px] text-ink/65">
                        병목 유형:{" "}
                        <b>{BOTTLENECK_TYPES[comparison.before.type].label}</b>
                        <span className="mx-1 text-ink/40">→</span>
                        <b>{BOTTLENECK_TYPES[comparison.after.type].label}</b>
                      </p>
                    </div>
                  </div>
                </section>
              ) : (
                <section className="rounded-2xl border border-mint bg-mint-soft p-5 shadow-sm">
                  <p className="text-[16px] font-bold">
                    {before
                      ? "4주차 진단을 하면 Before/After 비교 카드가 열려요"
                      : "1주차(Before) 진단을 먼저 해 보세요"}
                  </p>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink/70">
                    {before
                      ? "같은 10문항으로 4주차 사후 진단(After)을 하면 점수·영역별 변화·주간 문의 변화를 그래프로 비교해 드려요."
                      : "지금 점수를 남겨 두면 4주 뒤 같은 기준으로 다시 재어 변화 폭을 숫자로 보여 드려요."}
                  </p>
                </section>
              )}

              {selected && <RecordDetail record={selected} />}

              {/* 📄 내 진단 리포트 PDF · 100점 진단 결과를 프로 2쪽 요약 / VIP 5쪽 풀 컨설팅 PDF로 */}
              <CustomerReportCard />

              {/* 기록 목록 */}
              <section className={card}>
                <h2 className="text-[17px] font-bold">
                  진단 기록{" "}
                  <span className="text-[14px] font-semibold text-ink/45">
                    {records.length}건
                  </span>
                </h2>
                <ul className="mt-2 divide-y divide-line">
                  {records.slice(0, 12).map((r) => {
                    const active = selected?.id === r.id;
                    return (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(r.id)}
                          aria-pressed={active}
                          className={`flex w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl px-2 py-3 text-left ${
                            active ? "bg-mint-soft" : "hover:bg-bg"
                          }`}
                        >
                          <span
                            className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${
                              r.timing === "before"
                                ? "bg-slate-100 text-slate-700"
                                : "bg-mint text-night"
                            }`}
                          >
                            {r.timing === "before" ? "Before" : "After"}
                          </span>
                          <span className="text-[15px] font-semibold tabular-nums">
                            {r.total}점
                          </span>
                          <span className="text-[13px] text-ink/60">
                            {BOTTLENECK_TYPES[r.type].label}
                          </span>
                          <span className="ml-auto text-[12px] text-ink/45">
                            {formatCheckupDate(r.createdAt)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
