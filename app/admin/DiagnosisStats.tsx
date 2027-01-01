"use client";

import { useEffect, useMemo, useState } from "react";
import CustomerCompass, { COMPASS_TINTS } from "@/components/CustomerCompass";
import {
  BOTTLENECK_TYPES,
  CHECKUP_QUESTIONS,
  CHECKUP_SECTIONS,
  compareCheckups,
} from "@/lib/checkup";
import { compassPointAtAngle } from "@/lib/compass";
import { CHECKUP_DNA_QUESTIONS, DNA_SCOPE_KEYS, DNA_STYLE_KEYS } from "@/lib/dna";
import {
  emptyCheckupStats,
  sampleCheckupStats,
  type AdminCheckupUser,
  type CheckupStatsDnaBar,
  type CheckupStatsPayload,
  type CheckupStatsQuadrant,
  type CheckupStatsSummary,
} from "@/lib/checkupStats";
import {
  emptyGuestStats,
  sampleGuestCheckupStats,
  type GuestCheckupStats,
  type GuestCountBar,
} from "@/lib/guestCheckup";
import { authHeader } from "@/lib/supabase/client";
import type { CheckupArea, CheckupDnaAnswers, CheckupDnaKey } from "@/types";

// /admin '📊 진단 통계' 탭 — 운영자(대표) 전용.
// ① 회원 진단 / 비회원 익명 진단 한눈 비교: 건수·평균 총점·Before/After
// ② 회원 진단(checkups, 010): 영역별 평균 · DNA 16유형 · 4분면 · 공통 약점 TOP 3 · 업체별 상세(나침반·16문항·Before/After)
// ③ 비회원 익명 진단(guest_checkups, 016): 영역별 평균 · DNA 16유형 · 4분면 · 주력 채널 분포 · 업종 분포
// 010·016 SQL 미실행·기록 0건이어도 에러 없이 빈 상태 안내 + '예시 데이터 미리보기'(DB 저장 X, 예시 배지).

const card = "rounded-2xl border border-line bg-white shadow-sm";
const pillBtn =
  "h-9 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold shadow-sm hover:bg-slate-50 disabled:opacity-40";

type State =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; data: CheckupStatsPayload };

async function load(): Promise<State> {
  try {
    const res = await fetch("/api/admin/checkup-stats", {
      headers: await authHeader(),
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) return { status: "forbidden" };
    const d = (await res.json()) as CheckupStatsPayload;
    if (!res.ok || !d || !d.stats) {
      return {
        status: "error",
        message: d?.message || "진단 통계를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.",
      };
    }
    return { status: "ready", data: d };
  } catch {
    return {
      status: "error",
      message: "진단 통계를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.",
    };
  }
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
}

/** 58.8 → "58.8", 60 → "60", null → "–" */
function scoreText(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "–";
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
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

const DNA_QUESTION_MAP = new Map(CHECKUP_DNA_QUESTIONS.map((q) => [q.id, q]));

export default function DiagnosisStats() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [previewOn, setPreviewOn] = useState(false);
  const sample = useMemo(() => sampleCheckupStats(), []);
  const sampleGuest = useMemo(() => sampleGuestCheckupStats(), []);

  useEffect(() => {
    let alive = true;
    load().then((s) => {
      if (alive) setState(s);
    });
    return () => {
      alive = false;
    };
  }, []);

  const data = state.status === "ready" ? state.data : null;
  const stats: CheckupStatsSummary = previewOn
    ? sample.stats
    : data
      ? data.stats
      : emptyCheckupStats();
  const users: AdminCheckupUser[] = previewOn ? sample.users : data ? data.users : [];
  const memberReady = data ? data.dbReady : true;
  const memberHasData = previewOn || users.length > 0;

  const guest: GuestCheckupStats = previewOn
    ? sampleGuest
    : (data?.guest ?? emptyGuestStats());
  const guestReady = previewOn ? true : (data?.guestDbReady ?? false);
  const guestHasData = guest.total > 0;

  const ready = state.status === "ready" || previewOn;

  function retry() {
    setState({ status: "loading" });
    load().then(setState);
  }

  return (
    <section aria-labelledby="diag-stats-title" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-[12px] font-semibold text-mint">
            📊 진단 통계
          </span>
          <h2 id="diag-stats-title" className="mt-2 text-[22px] leading-snug font-bold">
            진단 통계
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink/55">
            로그인한 회원이 /checkup 에서 저장한 진단(회원 진단)과 로그인 없이 진단한 익명
            기록(비회원 익명 진단)을 나눠서 건수·평균 점수·분포를 보여 드려요.
          </p>
        </div>
        {data && !previewOn && (
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge ok={memberReady} okText="회원 010 연동 중" offText="회원 010 미실행" />
            <StatusBadge ok={guestReady} okText="비회원 016 연동 중" offText="비회원 016 미실행" />
          </div>
        )}
      </div>

      {previewOn && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3"
        >
          <p className="text-[12.5px] leading-snug font-semibold text-amber-900">
            <span className="mr-1.5 rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
              예시
            </span>
            예시 데이터 미리보기 — 화면 검수용이며 DB에 저장되지 않아요.
          </p>
          <button
            type="button"
            onClick={() => setPreviewOn(false)}
            className="h-9 rounded-lg border border-amber-300 bg-white px-3 text-[12.5px] font-bold text-amber-900 hover:bg-amber-100"
          >
            예시 닫기
          </button>
        </div>
      )}

      {state.status === "loading" && !previewOn && (
        <p className={`${card} py-12 text-center text-[14px] text-ink/55`}>
          진단 통계를 불러오는 중…
        </p>
      )}

      {state.status === "forbidden" && !previewOn && (
        <p className={`${card} p-5 text-[14px] text-ink/70`}>운영자만 볼 수 있는 화면이에요.</p>
      )}

      {state.status === "error" && !previewOn && (
        <div className={`${card} flex flex-col items-start gap-3 p-5`}>
          <p role="alert" className="text-[14px] text-red-800">
            {state.message}
          </p>
          <button type="button" onClick={retry} className={pillBtn}>
            다시 불러오기
          </button>
        </div>
      )}

      {ready && (
        <>
          {/* 한눈 비교 — 회원 진단 vs 비회원 익명 진단 */}
          <SplitSummary
            stats={stats}
            guest={guest}
            memberReady={memberReady}
            guestReady={guestReady}
            preview={previewOn}
          />

          {/* 👥 회원 진단 */}
          <section aria-label="회원 진단 통계" className="flex flex-col gap-4">
            <header>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-[11.5px] font-bold text-mint">
                👥 회원 진단
              </span>
              <h3 className="mt-2 text-[19px] leading-snug font-bold">
                로그인 회원이 저장한 진단
              </h3>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink/55">
                /checkup 에서 계정에 저장한 100점 정밀 진단(checkups). 업체별 나침반·16문항·
                Before/After 변화까지 봅니다.
              </p>
            </header>
            {memberHasData ? (
              <>
                <div className="grid gap-4 lg:grid-cols-2">
                  <AreaAvgCard avgAreas={stats.avgAreas} />
                  <div className="flex flex-col gap-4">
                    <DnaDistributionCard
                      dnaDistribution={stats.dnaDistribution}
                      baseCount={stats.userCount}
                      baseLabel="최신 진단 기준"
                      unitLabel="곳"
                      noun="업체"
                      ariaLabel="비즈니스 DNA 16유형 분포"
                    />
                    <QuadrantMatrixCard
                      quadrants={stats.quadrants}
                      baseCount={stats.userCount}
                      baseLabel="최신 진단 기준"
                      unitLabel="곳"
                      ariaLabel="4분면 매트릭스 분포"
                    />
                  </div>
                </div>
                <WeaknessCard stats={stats} />
                <UserListSection users={users} preview={previewOn} />
              </>
            ) : (
              <EmptyState dbReady={memberReady} onPreview={() => setPreviewOn(true)} />
            )}
          </section>

          {/* 🙈 비회원 익명 진단 */}
          <section aria-label="비회원 익명 진단 통계" className="flex flex-col gap-4">
            <header>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-soft px-3 py-1 text-[11.5px] font-bold text-rose-strong">
                🙈 비회원 익명 진단
              </span>
              <h3 className="mt-2 text-[19px] leading-snug font-bold">
                로그인 없이 진단한 익명 기록
              </h3>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink/55">
                상호명·지역·메모 같은 개인정보 없이 점수·업종 카테고리·주력 채널만 익명으로
                집계합니다(guest_checkups).
              </p>
            </header>
            {guestHasData ? (
              <>
                <div className="grid gap-4 lg:grid-cols-2">
                  <AreaAvgCard
                    avgAreas={guest.avgAreas}
                    caption="비회원 익명 전체 기준"
                    ariaLabel="비회원 영역별 평균 점수"
                  />
                  <div className="flex flex-col gap-4">
                    <DnaDistributionCard
                      dnaDistribution={guest.dnaDistribution}
                      baseCount={guest.total}
                      baseLabel="익명 진단 전체"
                      unitLabel="건"
                      noun="기록"
                      ariaLabel="비회원 비즈니스 DNA 16유형 분포"
                    />
                    <QuadrantMatrixCard
                      quadrants={guest.quadrants}
                      baseCount={guest.total}
                      baseLabel="익명 진단 전체"
                      unitLabel="건"
                      ariaLabel="비회원 4분면 매트릭스 분포"
                    />
                  </div>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <GuestBarCard
                    title="📱 주력 채널 분포"
                    desc="나침반 각도에서 추천된 1순위 채널"
                    bars={guest.channels}
                    total={guest.total}
                    empty="아직 채널 정보가 있는 익명 진단이 없어요."
                  />
                  <GuestBarCard
                    title="🏷️ 업종 분포"
                    desc="고른 업종 카테고리 (직접 입력은 '기타'로 집계)"
                    bars={guest.industries}
                    total={guest.total}
                    empty="아직 업종 정보가 있는 익명 진단이 없어요."
                  />
                </div>
              </>
            ) : guestReady ? (
              <GuestNote
                title="아직 비회원 익명 진단 기록이 없어요"
                body="비회원이 /checkup에서 무료 진단을 마치면 개인정보 없이 점수·업종·주력 채널만 이곳에 익명으로 쌓여요."
                sqlName=""
                onPreview={memberHasData ? () => setPreviewOn(true) : undefined}
              />
            ) : (
              <GuestNote
                title="비회원 익명 진단 표(016)가 아직 없어요"
                body="지금은 비회원 익명 진단이 통계에 쌓이지 않아요(진단 결과는 그대로 기기에 저장돼요). Supabase에서 016_guest_checkups.sql을 실행하면 다음 비회원 진단부터 이곳에 익명으로 쌓여요."
                sqlName="supabase/migrations/016_guest_checkups.sql"
                onPreview={memberHasData ? () => setPreviewOn(true) : undefined}
              />
            )}
          </section>
        </>
      )}
    </section>
  );
}

function EmptyState({ dbReady, onPreview }: { dbReady: boolean; onPreview: () => void }) {
  return (
    <div className={`${card} flex flex-col items-center px-5 py-10 text-center`}>
      <span className="text-[40px] leading-none" aria-hidden>
        {dbReady ? "🗂️" : "🛠️"}
      </span>
      <h3 className="mt-3 text-[18px] leading-snug font-bold">
        {dbReady ? "아직 저장된 진단 기록이 없어요" : "진단 통계 표(010)가 아직 없어요"}
      </h3>
      <p className="mt-2 max-w-[330px] text-[13.5px] leading-relaxed text-ink/60">
        {dbReady
          ? "회원이 /checkup에서 100점 정밀 진단을 마치면 진단 결과가 자동으로 이곳에 쌓여요."
          : "지금은 진단 결과가 회원 기기(localStorage)에만 저장돼요. Supabase에서 010_v2_board_checkups.sql을 실행하면 다음 진단부터 자동으로 이곳에 쌓여요."}
      </p>
      {!dbReady && (
        <code className="mt-3 rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-[11.5px] text-ink/70">
          supabase/migrations/010_v2_board_checkups.sql
        </code>
      )}
      <button
        type="button"
        onClick={onPreview}
        className="mil-cta-rose mt-5 inline-flex h-11 items-center rounded-xl px-4 text-[14px] font-bold"
      >
        🧪 예시 데이터 미리보기
      </button>
      <p className="mt-2 text-[11.5px] text-ink/45">
        예시는 DB에 저장되지 않고 이 화면에만 표시돼요.
      </p>
    </div>
  );
}

function StatusBadge({
  ok,
  okText,
  offText,
}: {
  ok: boolean;
  okText: string;
  offText: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-bold ${
        ok ? "bg-mint-soft text-mint-strong" : "bg-amber-100 text-amber-800"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-mint-strong" : "bg-amber-500"}`}
        aria-hidden
      />
      {ok ? okText : offText}
    </span>
  );
}

/** 회원 진단 vs 비회원 익명 진단 — 건수·평균 점수를 두 카드로 나눠 보여 줍니다. */
function SplitSummary({
  stats,
  guest,
  memberReady,
  guestReady,
  preview,
}: {
  stats: CheckupStatsSummary;
  guest: GuestCheckupStats;
  memberReady: boolean;
  guestReady: boolean;
  preview: boolean;
}) {
  return (
    <div
      className="grid gap-3 sm:grid-cols-2"
      aria-label="회원·비회원 진단 건수와 평균 점수"
    >
      <section
        className={`${card} p-4`}
        style={{ borderTop: "2px solid #241236" }}
        aria-label="회원 진단 요약"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13.5px] font-bold text-ink">👥 회원 진단</h3>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-bold text-ink/60">
            {preview ? "예시" : memberReady ? "checkups · 010" : "010 미실행"}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <dt className="text-[11.5px] text-ink/55">전체 진단 건수</dt>
            <dd className="mt-1 text-[27px] leading-none font-bold tabular-nums">
              {stats.totalCheckups.toLocaleString("ko-KR")}
              <span className="ml-1 text-[12.5px] font-semibold text-ink/45">건</span>
            </dd>
            <p className="mt-2 text-[11px] leading-snug text-ink/50 tabular-nums">
              업체 {stats.userCount}곳
              <span className="mt-0.5 block">
                Before {stats.beforeCount} · After {stats.afterCount}
              </span>
            </p>
          </div>
          <div>
            <dt className="text-[11.5px] text-ink/55">평균 총점</dt>
            <dd className="mt-1 text-[27px] leading-none font-bold tabular-nums">
              {scoreText(stats.avgTotal)}
              <span className="ml-1 text-[12.5px] font-semibold text-ink/45">/ 100점</span>
            </dd>
            <p className="mt-2 text-[11px] leading-snug text-ink/50 tabular-nums">
              Before {scoreText(stats.beforeAvgTotal)} → After {scoreText(stats.afterAvgTotal)}
            </p>
          </div>
        </dl>
      </section>

      <section
        className={`${card} p-4`}
        style={{ borderTop: "2px solid #f2a6be" }}
        aria-label="비회원 익명 진단 요약"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13.5px] font-bold text-ink">🙈 비회원 익명 진단</h3>
          <span className="rounded-full bg-rose-soft px-2 py-0.5 text-[10.5px] font-bold text-rose-strong">
            {preview ? "예시" : guestReady ? "guest_checkups · 016" : "016 미실행"}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <dt className="text-[11.5px] text-ink/55">전체 진단 건수</dt>
            <dd className="mt-1 text-[27px] leading-none font-bold tabular-nums">
              {guest.total.toLocaleString("ko-KR")}
              <span className="ml-1 text-[12.5px] font-semibold text-ink/45">건</span>
            </dd>
            <p className="mt-2 text-[11px] leading-snug text-ink/50 tabular-nums">
              Before {guest.beforeCount} · After {guest.afterCount}
              <span className="mt-0.5 block">개인정보 없음 · 익명</span>
            </p>
          </div>
          <div>
            <dt className="text-[11.5px] text-ink/55">평균 총점</dt>
            <dd className="mt-1 text-[27px] leading-none font-bold tabular-nums">
              {scoreText(guest.avgTotal)}
              <span className="ml-1 text-[12.5px] font-semibold text-ink/45">/ 100점</span>
            </dd>
            <p className="mt-2 text-[11px] leading-snug text-ink/50 tabular-nums">
              유입 {scoreText(guest.avgAreas.inflow)} · 신뢰 {scoreText(guest.avgAreas.trust)}
              <span className="mt-0.5 block">전환 {scoreText(guest.avgAreas.conversion)} · 영역 평균</span>
            </p>
          </div>
        </dl>
      </section>
    </div>
  );
}

/** 비회원 분포 카드 — 주력 채널·업종처럼 가짓수가 적은 항목의 막대 목록 */
function GuestBarCard({
  title,
  desc,
  bars,
  total,
  empty,
}: {
  title: string;
  desc: string;
  bars: GuestCountBar[];
  total: number;
  empty: string;
}) {
  const max = Math.max(1, ...bars.map((b) => b.count));
  return (
    <section className={`${card} p-4`} aria-label={title}>
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h4 className="text-[15px] font-bold">{title}</h4>
        <span className="text-[11.5px] text-ink/45 tabular-nums">익명 {total}건 기준</span>
      </div>
      <p className="mt-1 text-[11.5px] text-ink/50">{desc}</p>
      {bars.length === 0 ? (
        <p className="mt-3 rounded-xl bg-slate-50 px-3 py-4 text-center text-[12px] text-ink/50">
          {empty}
        </p>
      ) : (
        <ul className="mt-2.5 flex flex-col gap-2">
          {bars.map((b) => (
            <li
              key={b.label}
              className="grid grid-cols-[minmax(0,108px)_1fr_52px] items-center gap-1.5"
              title={`${b.label} · ${b.count}건 (${b.pct}%)`}
            >
              <span className="truncate text-[11.5px] leading-tight font-semibold text-ink/80">
                {b.label}
              </span>
              <span className="h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <span
                  className="block h-full rounded-full bg-rose"
                  style={{ width: `${Math.max(6, Math.round((b.count / max) * 100))}%` }}
                />
              </span>
              <span className="text-right text-[11.5px] leading-none font-bold text-ink tabular-nums">
                {b.count}
                <span className="ml-0.5 text-[10px] font-semibold text-ink/45">{b.pct}%</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** 비회원 통계가 없거나 016 표가 아직 없을 때의 안내 카드 */
function GuestNote({
  title,
  body,
  sqlName,
  onPreview,
}: {
  title: string;
  body: string;
  sqlName: string;
  onPreview?: () => void;
}) {
  return (
    <div className={`${card} flex flex-col items-center px-5 py-8 text-center`}>
      <span className="text-[34px] leading-none" aria-hidden>
        {sqlName ? "🛠️" : "🙈"}
      </span>
      <h4 className="mt-3 text-[16px] leading-snug font-bold">{title}</h4>
      <p className="mt-2 max-w-[360px] text-[13px] leading-relaxed text-ink/60">{body}</p>
      {sqlName && (
        <code className="mt-3 rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-[11.5px] text-ink/70">
          {sqlName}
        </code>
      )}
      {onPreview && (
        <button type="button" onClick={onPreview} className={`${pillBtn} mt-4`}>
          🧪 예시 데이터 미리보기
        </button>
      )}
    </div>
  );
}

function AreaAvgCard({
  avgAreas,
  caption = "전체 진단 기준",
  ariaLabel = "영역별 평균 점수",
}: {
  avgAreas: Record<CheckupArea, number | null>;
  caption?: string;
  ariaLabel?: string;
}) {
  return (
    <section className={`${card} p-4`} aria-label={ariaLabel}>
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-[15px] font-bold">📈 영역별 평균</h3>
        <span className="text-[11.5px] text-ink/45">{caption}</span>
      </div>
      <ul className="mt-3 flex flex-col gap-3.5">
        {CHECKUP_SECTIONS.map((s) => {
          const v = avgAreas[s.area];
          const pct = v === null ? 0 : Math.min(100, Math.max(0, (v / s.max) * 100));
          return (
            <li key={s.area}>
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className="font-semibold">
                  {s.emoji} {s.label}{" "}
                  <span className="text-[11.5px] font-normal text-ink/45">{s.desc}</span>
                </span>
                <span className="shrink-0 tabular-nums">
                  <b className="text-[16px]">{scoreText(v)}</b>
                  <span className="text-ink/45"> / {s.max}점</span>
                </span>
              </div>
              <div
                className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-line"
                role="meter"
                aria-label={`${s.label} 평균`}
                aria-valuemin={0}
                aria-valuemax={s.max}
                aria-valuenow={v ?? 0}
              >
                <div
                  className="h-full rounded-full bg-mint-strong"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function DnaDistributionCard({
  dnaDistribution,
  baseCount,
  baseLabel,
  unitLabel,
  noun,
  ariaLabel,
}: {
  dnaDistribution: CheckupStatsDnaBar[];
  baseCount: number;
  baseLabel: string;
  unitLabel: string;
  noun: string;
  ariaLabel: string;
}) {
  const maxCount = Math.max(1, ...dnaDistribution.map((d) => d.count));
  const kinds = dnaDistribution.filter((d) => d.count > 0).length;
  return (
    <section className={`${card} p-4`} aria-label={ariaLabel}>
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-[15px] font-bold">🧬 비즈니스 DNA 16유형 분포</h3>
        <span className="text-[11.5px] text-ink/45 tabular-nums">
          {baseLabel} · {noun} {baseCount}
          {unitLabel}
        </span>
      </div>
      <p className="mt-1 text-[11.5px] text-ink/50 tabular-nums">
        16유형 중 {kinds}개 유형에 분포해요. 막대 길이는 가장 많은 유형({maxCount}
        {unitLabel}) 기준이에요.
      </p>
      <ul className="mt-2.5 flex flex-col gap-1">
        {dnaDistribution.map((t) => {
          const zero = t.count === 0;
          const width = zero ? 0 : Math.max(6, Math.round((t.count / maxCount) * 100));
          return (
            <li
              key={t.id}
              className="grid grid-cols-[minmax(0,116px)_1fr_22px] items-center gap-1.5"
              title={`${t.name} · ${t.center}° · ${t.count}${unitLabel}`}
            >
              <span
                className={`text-[10.5px] leading-tight font-semibold ${
                  zero ? "text-ink/35" : "text-ink/80"
                }`}
              >
                {t.emoji} {t.name}
              </span>
              <span className="h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <span
                  className="block h-full rounded-full bg-mint-strong"
                  style={{ width: `${width}%` }}
                />
              </span>
              <span
                className={`text-right text-[11.5px] leading-none font-bold tabular-nums ${
                  zero ? "text-ink/30" : "text-ink"
                }`}
              >
                {t.count}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function QuadrantMatrixCard({
  quadrants,
  baseCount,
  baseLabel,
  unitLabel,
  ariaLabel,
}: {
  quadrants: CheckupStatsQuadrant[];
  baseCount: number;
  baseLabel: string;
  unitLabel: string;
  ariaLabel: string;
}) {
  return (
    <section className={`${card} p-4`} aria-label={ariaLabel}>
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-[15px] font-bold">🧭 4분면 매트릭스 분포</h3>
        <span className="text-[11.5px] text-ink/45 tabular-nums">
          {baseLabel} · {unitLabel === "곳" ? `업체 ${baseCount}곳` : `기록 ${baseCount}${unitLabel}`}
        </span>
      </div>
      <p className="mt-1 text-[11.5px] text-ink/50">동네/온라인 × 실력/감성</p>

      <p className="mt-2.5 text-center text-[11px] font-bold text-ink/50">⬆ 위쪽 · 실력·검증</p>
      <ul className="mt-1 grid grid-cols-2 gap-2" aria-label="4분면별 건수">
        {quadrants.map((q) => {
          const tint = COMPASS_TINTS[q.key];
          const pct = baseCount ? Math.round((q.count / baseCount) * 100) : 0;
          const on = q.count > 0;
          return (
            <li
              key={q.key}
              className="rounded-xl border p-2.5"
              style={
                on
                  ? {
                      borderColor: tint.stroke,
                      background: `linear-gradient(135deg, ${tint.soft}, rgba(255,255,255,0.92))`,
                    }
                  : { borderColor: "var(--color-line)", background: "#ffffff" }
              }
            >
              <p className="flex items-center gap-1.5 text-[11.5px] leading-none font-bold text-ink/75">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: tint.dot }}
                  aria-hidden
                />
                {q.shortLabel}
              </p>
              <p className="mt-1.5 text-[22px] leading-none font-bold tabular-nums">
                {q.count}
                <span className="ml-0.5 text-[11.5px] font-semibold text-ink/45">{unitLabel}</span>
              </p>
              <p className="mt-1 text-[10.5px] font-semibold text-ink/50 tabular-nums">
                {pct}% · {q.center}°
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/80" aria-hidden>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, background: tint.dot }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 text-center text-[11px] font-bold text-ink/50">⬇ 아래쪽 · 분위기·감성</p>
      <p className="text-center text-[10.5px] text-ink/45">
        ⬅ 왼쪽 · 동네 상권 &nbsp;|&nbsp; 온라인 확장 · 오른쪽 ➡
      </p>
    </section>
  );
}

function WeaknessCard({ stats }: { stats: CheckupStatsSummary }) {
  return (
    <section className={`${card} p-4`} aria-label="공통 약점 TOP 3">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-[15px] font-bold">⚠️ 공통 약점 TOP 3</h3>
        <span className="text-[11.5px] text-ink/45">10문항 평균이 가장 낮은 항목</span>
      </div>
      {stats.weaknesses.length === 0 ? (
        <p className="mt-3 rounded-xl bg-slate-50 px-4 py-5 text-center text-[13px] text-ink/50">
          아직 약점을 집계할 진단이 없어요.
        </p>
      ) : (
        <ol className="mt-3 flex flex-col gap-2.5">
          {stats.weaknesses.map((w, i) => (
            <li key={w.questionId} className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <div className="flex items-start gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[12px] font-bold text-white">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] leading-snug font-bold text-ink">{w.title}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink/55">
                    <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-ink/70 ring-1 ring-amber-200">
                      {w.areaLabel}
                    </span>
                    <span className="tabular-nums">5점 이하 {w.lowPct}%</span>
                  </p>
                </div>
                <span className="shrink-0 text-right tabular-nums">
                  <b className="block text-[17px] leading-none">{scoreText(w.avg)}</b>
                  <span className="text-[10.5px] text-ink/45">/ 10점</span>
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white" aria-hidden>
                <div
                  className="h-full rounded-full bg-amber-500"
                  style={{ width: `${Math.min(100, (w.avg / 10) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function UserListSection({ users, preview }: { users: AdminCheckupUser[]; preview: boolean }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.storeName, u.emailMasked, u.industry, u.latest.dnaTypeName, `${u.latest.compassAngle}°`]
        .filter(Boolean)
        .some((s) => s.toLowerCase().includes(q)),
    );
  }, [users, query]);

  // 검색·데이터가 바뀌어 선택한 업체가 목록에 없으면 자동으로 닫힌 것으로 봅니다(상태를 따로 건드리지 않음).
  const activeUserId = selected && users.some((u) => u.userId === selected) ? selected : null;

  return (
    <section className={`${card} p-4`} aria-label="업체별 상세">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-[15px] font-bold">🏪 업체별 상세</h3>
        <span className="text-[11.5px] text-ink/45 tabular-nums">
          {query.trim() ? `검색 ${filtered.length}곳 / ` : ""}고객 {users.length}곳
        </span>
      </div>
      <p className="mt-1 text-[11.5px] leading-relaxed text-ink/50">
        업체를 검색해 누르면 나침반 각도 · 16문항 점수 막대 · Before/After 변화가 펼쳐져요.
      </p>

      <div className="relative mt-3">
        <label htmlFor="diag-stats-search" className="sr-only">
          업체 검색
        </label>
        <input
          id="diag-stats-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="가게 이름 · 이메일 · 업종 · DNA 검색"
          className="mil-input pr-10 text-[14px]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="검색어 지우기"
            className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-[12px] text-ink/60 hover:bg-slate-200"
          >
            ✕
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className="mt-3 rounded-xl bg-slate-50 px-4 py-6 text-center text-[13px] leading-relaxed text-ink/55">
          {query.trim() ? `‘${query.trim()}’와 맞는 업체가 없어요.` : "아직 진단한 업체가 없어요."}
        </p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-line border-t border-line">
          {filtered.map((u) => {
            const open = activeUserId === u.userId;
            return (
              <li key={u.userId}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`diag-user-${u.userId}`}
                  onClick={() => setSelected(open ? null : u.userId)}
                  className={`flex w-full items-center gap-2 py-3 text-left transition-colors ${
                    open ? "bg-mint-soft/40" : "hover:bg-slate-50"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[14px] leading-snug font-bold text-ink">
                        {u.storeName || "(가게 이름 없음)"}
                      </span>
                      {preview && (
                        <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          예시
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-ink/55">
                      {u.emailMasked}
                      {u.industry ? ` · ${u.industry}` : ""}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-ink/50 tabular-nums">
                      {u.latest.dnaTypeEmoji} {u.latest.dnaTypeName} · {u.latest.compassAngle}° ·
                      진단 {u.count}회
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block rounded-full bg-navy px-2.5 py-1 text-[12px] leading-none font-bold text-white tabular-nums">
                      {u.latest.total}점
                    </span>
                    <span className="mt-1 block text-[10.5px] text-ink/45 tabular-nums">
                      {fmtDate(u.latest.createdAt)}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-[12px] text-ink/35 transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                    aria-hidden
                  >
                    ▼
                  </span>
                </button>
                {open && (
                  <div id={`diag-user-${u.userId}`} className="pb-4">
                    <UserDetail user={u} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function UserDetail({ user }: { user: AdminCheckupUser }) {
  const latest = user.latest;
  const compass = compassPointAtAngle(latest.compassAngle);
  const bt = BOTTLENECK_TYPES[latest.type];
  const dna = latest.dna;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-slate-50 p-3">
      {/* 요약 칩 */}
      <div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-navy px-2.5 py-1 text-[12px] leading-none font-bold text-white tabular-nums">
            🧭 {latest.compassAngle}° · {latest.dnaTypeEmoji} {latest.dnaTypeName}
          </span>
          <span className="rounded-full bg-white px-2.5 py-1 text-[11.5px] leading-none font-semibold text-ink/70 ring-1 ring-line">
            {latest.timing === "after" ? "4주차 After" : "1주차 Before"} · {fmtDate(latest.createdAt)}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11.5px]">
          <span
            className="rounded-full px-2.5 py-1 leading-none font-bold"
            style={{ background: bt.soft, color: bt.color }}
          >
            {bt.emoji} {bt.label}
          </span>
          <span className="rounded-full bg-white px-2.5 py-1 leading-none font-semibold tabular-nums ring-1 ring-line">
            총점 {latest.total}/100
          </span>
          <span className="rounded-full bg-white px-2.5 py-1 leading-none font-semibold tabular-nums ring-1 ring-line">
            유입 {latest.areas.inflow}/30
          </span>
          <span className="rounded-full bg-white px-2.5 py-1 leading-none font-semibold tabular-nums ring-1 ring-line">
            신뢰 {latest.areas.trust}/40
          </span>
          <span className="rounded-full bg-white px-2.5 py-1 leading-none font-semibold tabular-nums ring-1 ring-line">
            전환 {latest.areas.conversion}/30
          </span>
        </div>
        {(latest.weeklyInquiries !== null || latest.memo) && (
          <p className="mt-2 rounded-lg bg-white px-3 py-2 text-[11.5px] leading-snug text-ink/65 ring-1 ring-line">
            {latest.weeklyInquiries !== null && (
              <>
                최근 1주 문의 <b className="text-ink">{latest.weeklyInquiries}건</b>
              </>
            )}
            {latest.weeklyInquiries !== null && latest.memo ? " · " : ""}
            {latest.memo && <>메모: {latest.memo}</>}
          </p>
        )}
      </div>

      {/* 🧭 밀착 나침반 */}
      <div className="rounded-xl border border-line bg-white p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h4 className="text-[13.5px] font-bold">🧭 밀착 나침반 각도</h4>
          <span className="text-[11px] text-ink/45 tabular-nums">
            {compass.bearing} · {compass.zoneLabel}
          </span>
        </div>
        <div className="mt-2 flex justify-center">
          <CustomerCompass
            point={compass}
            highlightLabel="이 업체의 위치"
            showLegend={false}
            className="w-full max-w-[330px]"
          />
        </div>
      </div>

      {/* 🧬 비즈니스 DNA 16문항 점수 막대 */}
      <div className="rounded-xl border border-line bg-white p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h4 className="text-[13.5px] font-bold">🧬 비즈니스 DNA 16문항 점수</h4>
          <span className="text-[11px] text-ink/45">1~5점 · 나침반 각도 계산 기준</span>
        </div>
        {dna ? (
          <>
            <DnaAxisBars
              dna={dna}
              axis="scope"
              title="가로축 · 1점 동네 상권 ↔ 5점 온라인 확장"
            />
            <DnaAxisBars
              dna={dna}
              axis="style"
              title="세로축 · 1점 실력·검증 ↔ 5점 분위기·감성"
            />
          </>
        ) : (
          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-3 text-[12px] leading-relaxed text-ink/55">
            이 진단에는 비즈니스 DNA 16문항 응답이 없어요. (예전 진단 기록이거나 DNA 단계를
            건너뛴 기록)
          </p>
        )}
      </div>

      {/* 📝 100점 정밀 진단 10문항 */}
      <div className="rounded-xl border border-line bg-white p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h4 className="text-[13.5px] font-bold">📝 100점 정밀 진단 10문항</h4>
          <span className="text-[11px] text-ink/45">0~10점 · 유입 30 · 신뢰 40 · 전환 30</span>
        </div>
        <ul className="mt-2 flex flex-col gap-2">
          {CHECKUP_QUESTIONS.map((q) => {
            const v = latest.scores[q.id];
            return (
              <li key={q.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11.5px] leading-snug font-semibold text-ink/75">
                    {q.title}
                  </span>
                  <span className="shrink-0 text-[11.5px] font-bold tabular-nums">
                    {v}
                    <span className="text-ink/40">/10</span>
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-navy"
                    style={{ width: `${Math.min(100, v * 10)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* 🔁 Before / After 변화 */}
      <div className="rounded-xl border border-line bg-white p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h4 className="text-[13.5px] font-bold">🔁 Before / After 변화</h4>
          {user.before && user.after && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${diffClass(
                user.after.total - user.before.total,
              )}`}
            >
              총점 {diffText(user.after.total - user.before.total)}
            </span>
          )}
        </div>
        {user.before && user.after ? (
          <BeforeAfter before={user.before} after={user.after} />
        ) : (
          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-3 text-[12px] leading-relaxed text-ink/60">
            {user.before ? (
              <>
                아직 After(4주차 사후 진단) 전이에요. Before {fmtDate(user.before.createdAt)} 기준
                총점 <b className="text-ink">{user.before.total}점</b> — After 진단을 마치면 여기에
                변화가 표시돼요.
              </>
            ) : (
              <>
                Before 기록 없이 After만 있어요. After {fmtDate(user.after!.createdAt)} 기준 총점{" "}
                <b className="text-ink">{user.after!.total}점</b>
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
}

function DnaAxisBars({
  dna,
  axis,
  title,
}: {
  dna: CheckupDnaAnswers;
  axis: "scope" | "style";
  title: string;
}) {
  const keys: CheckupDnaKey[] = axis === "scope" ? DNA_SCOPE_KEYS : DNA_STYLE_KEYS;
  const barColor = axis === "scope" ? "bg-mint-strong" : "bg-gold-strong";
  return (
    <div className="mt-3">
      <p className="text-[11.5px] font-bold text-ink/60">{title}</p>
      <ul className="mt-1.5 flex flex-col gap-2">
        {keys.map((k) => {
          const q = DNA_QUESTION_MAP.get(k);
          const v = Math.min(5, Math.max(1, dna[k]));
          return (
            <li key={k}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11.5px] leading-snug font-semibold text-ink/75">
                  <span className="mr-1 font-mono text-[10.5px] text-ink/40">
                    {k.toUpperCase()}
                  </span>
                  {q?.title ?? k}
                </span>
                <span className="shrink-0 text-[11.5px] font-bold tabular-nums">
                  {v}
                  <span className="text-ink/40">/5</span>
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${barColor}`}
                  style={{ width: `${(v / 5) * 100}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BeforeAfter({
  before,
  after,
}: {
  before: AdminCheckupUser["latest"];
  after: AdminCheckupUser["latest"];
}) {
  const c = compareCheckups(before, after);
  const metrics = [
    ...CHECKUP_SECTIONS.map((s) => ({
      label: s.label,
      max: s.max,
      before: before.areas[s.area],
      after: after.areas[s.area],
      diff: after.areas[s.area] - before.areas[s.area],
    })),
    {
      label: "총점",
      max: 100,
      before: before.total,
      after: after.total,
      diff: after.total - before.total,
    },
  ];
  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink/55">
        <span className="tabular-nums">
          Before {fmtDate(before.createdAt)} → After {fmtDate(after.createdAt)}
        </span>
        <span className="flex items-center gap-2.5">
          <span className="flex items-center gap-1">
            <i className="h-2 w-2 rounded-sm bg-slate-400" aria-hidden />
            Before
          </span>
          <span className="flex items-center gap-1">
            <i className="h-2 w-2 rounded-sm bg-mint-strong" aria-hidden />
            After
          </span>
        </span>
      </div>

      <div className="mt-2 flex flex-col gap-2.5">
        {metrics.map((m) => (
          <div key={m.label}>
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="font-semibold text-ink/75">{m.label}</span>
              <span className="tabular-nums text-ink/60">
                {m.before} → <b className="text-ink">{m.after}</b>{" "}
                <span
                  className={`ml-0.5 inline-block rounded-full px-1.5 py-0.5 text-[10.5px] font-bold ${diffClass(m.diff)}`}
                >
                  {diffText(m.diff)}
                </span>
              </span>
            </div>
            <div className="mt-1 flex flex-col gap-1">
              <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <div
                  className="h-full rounded-full bg-slate-400"
                  style={{ width: `${Math.min(100, (m.before / m.max) * 100)}%` }}
                />
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <div
                  className="h-full rounded-full bg-mint-strong"
                  style={{ width: `${Math.min(100, (m.after / m.max) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {c.inquiries.before !== null && c.inquiries.after !== null && (
        <p className="mt-2.5 rounded-lg bg-slate-50 px-3 py-2 text-[12px] text-ink/70">
          최근 1주 문의 <b className="text-ink">{c.inquiries.before}건</b> →{" "}
          <b className="text-ink">{c.inquiries.after}건</b>{" "}
          {c.inquiries.diff !== null && (
            <span
              className={`ml-1 inline-block rounded-full px-1.5 py-0.5 text-[10.5px] font-bold ${diffClass(
                c.inquiries.diff,
              )}`}
            >
              {diffText(c.inquiries.diff, "건")}
            </span>
          )}
        </p>
      )}

      <div className="mt-3">
        <p className="text-[12px] font-bold text-ink/70">문항별 변화 (10문항)</p>
        <ul className="mt-1 flex flex-col divide-y divide-line">
          {CHECKUP_QUESTIONS.map((q) => {
            const b = before.scores[q.id];
            const a = after.scores[q.id];
            const d = a - b;
            return (
              <li
                key={q.id}
                className="flex items-center justify-between gap-2 py-1.5 text-[11.5px]"
              >
                <span className="min-w-0 truncate font-semibold text-ink/70">{q.title}</span>
                <span className="shrink-0 tabular-nums text-ink/70">
                  {b} → <b className="text-ink">{a}</b>
                  <span
                    className={`ml-1.5 inline-block min-w-[36px] rounded-full px-1.5 py-0.5 text-center text-[10.5px] font-bold ${diffClass(d)}`}
                  >
                    {diffText(d)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-2 text-[10.5px] leading-relaxed text-ink/45">
        막대 높이는 각 영역 만점(유입 30 · 신뢰 40 · 전환 30 · 총점 100) 기준이에요.
      </p>
    </div>
  );
}
