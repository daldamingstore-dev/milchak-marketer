"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import FeedbackBox from "@/components/FeedbackBox";
import { AdminModeButton } from "@/components/Sidebar";
import { STORAGE_KEYS } from "@/lib/brand";
import { authHeader } from "@/lib/supabase/client";
import { useIsAdmin } from "@/lib/useIsAdmin";
import type {
  DashboardData,
  DashboardRecentItem,
  StatementResponse,
} from "@/types";
import { readRubric, type Rubric } from "@/lib/diagnosis";
import RubricBars from "./RubricBars";
import ScoreDonut from "./ScoreDonut";
import WeekCalendar from "./WeekCalendar";

// 데이터: GET /api/dashboard(기본 숫자·최근 발행 글) + GET /api/dashboard/overview(업종·지역, 채널·상태).
// overview를 못 읽어도 기본 값만으로 화면을 그립니다.

const SCORE_MAX = 20;

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: DashboardData };

interface RecentRow {
  key: string;
  title: string;
  channel: string;
  status: string;
  at: string;
}

interface Overview {
  brand: { industry: string; area: string } | null;
  recent: RecentRow[] | null;
}

function toCount(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;
}

// 값이 빠지거나 이상해도 화면이 깨지지 않도록 0·빈 목록으로 맞춥니다.
function normalize(raw: unknown): DashboardData {
  const r = (raw ?? {}) as Partial<Record<keyof DashboardData, unknown>>;
  const recent: DashboardRecentItem[] = Array.isArray(r.recent)
    ? r.recent
        .filter(
          (it): it is DashboardRecentItem =>
            !!it && typeof it === "object" && typeof it.title === "string",
        )
        .map((it, i) => ({
          id: typeof it.id === "number" ? it.id : i,
          title: it.title,
          at: typeof it.at === "string" ? it.at : "",
        }))
    : [];
  return {
    brandName: typeof r.brandName === "string" ? r.brandName : "",
    totalDiagnoses: toCount(r.totalDiagnoses),
    lastScore: toCount(r.lastScore),
    nextPlanned: toCount(r.nextPlanned),
    recent,
    source: r.source === "db" ? "db" : "mock",
  };
}

async function loadOverview(): Promise<Overview> {
  const none: Overview = { brand: null, recent: null };
  try {
    const res = await fetch("/api/dashboard/overview", {
      headers: await authHeader(),
      cache: "no-store",
    });
    const d = (await res.json()) as {
      ok?: boolean;
      brand?: { industry?: unknown; area?: unknown } | null;
      recent?: unknown;
    };
    if (!d.ok) return none;
    const s = (v: unknown) => (typeof v === "string" ? v : "");
    return {
      brand: d.brand
        ? { industry: s(d.brand.industry), area: s(d.brand.area) }
        : null,
      recent: Array.isArray(d.recent)
        ? d.recent.map((it, i) => {
            const o = (it ?? {}) as Record<string, unknown>;
            return {
              key: `o${i}`,
              title: s(o.title),
              channel: s(o.channel),
              status: s(o.status),
              at: s(o.at),
            };
          })
        : null,
    };
  } catch {
    return none;
  }
}

type Answers = Record<"q1" | "q2" | "q3" | "q4" | "q5" | "q6", string>;

interface Insights {
  rubric: Rubric | null;
  answers: Answers | null;
}

async function loadInsights(): Promise<Insights> {
  try {
    const res = await fetch("/api/dashboard/insights", {
      headers: await authHeader(),
      cache: "no-store",
    });
    const d = (await res.json()) as {
      ok?: boolean;
      rubric?: unknown;
      answers?: unknown;
    };
    if (!d.ok) return { rubric: null, answers: null };
    const a = (d.answers ?? null) as Record<string, unknown> | null;
    const s = (v: unknown) => (typeof v === "string" ? v : "");
    return {
      rubric: readRubric(d.rubric),
      answers: a
        ? {
            q1: s(a.q1),
            q2: s(a.q2),
            q3: s(a.q3),
            q4: s(a.q4),
            q5: s(a.q5),
            q6: s(a.q6),
          }
        : null,
    };
  } catch {
    return { rubric: null, answers: null };
  }
}

/** /result 에서 이 기기에 저장해 둔 마지막 루브릭 점수 */
function readSavedRubric(): Rubric | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.statementResult);
    if (!raw) return null;
    const data = (JSON.parse(raw) as { data?: StatementResponse }).data;
    return readRubric(data?.rubric);
  } catch {
    return null;
  }
}

const rubricTotal = (r: Rubric) =>
  r.specific + r.voice + r.unique + r.actionable;

/** 비즈니스 모델 4칸: 인터뷰 답을 입력한 그대로 보여 줍니다(다듬지 않음). */
const MODEL_BOXES: {
  label: string;
  from: string;
  pick: (a: Answers) => string;
}[] = [
  { label: "타깃 고객", from: "Q1 업종·주 고객·상품", pick: (a) => a.q1 },
  {
    label: "핵심 가치",
    from: "Q3 대표의 계기와 기준",
    pick: (a) => a.q3 || a.q4,
  },
  { label: "주력 채널", from: "Q5 채널 상태", pick: (a) => a.q5 },
  { label: "전환 목표", from: "Q6 이번 달 목표", pick: (a) => a.q6 },
];

/** /result 에서 이 기기에 저장해 둔 마지막 추천 문장(서버가 준 text 그대로) */
function readSavedStatement(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.statementResult);
    if (!raw) return "";
    const data = (JSON.parse(raw) as { data?: StatementResponse }).data;
    if (!data || !Array.isArray(data.statements)) return "";
    const pick =
      data.statements.find((s) => s.type === data.recommended) ??
      data.statements[0];
    return typeof pick?.text === "string" ? pick.text : "";
  } catch {
    return "";
  }
}

function formatDate(at: string): string {
  const d = new Date(at);
  if (!at || Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const STATUS_STYLE: Record<string, string> = {
  발행됨: "bg-mint-soft text-mint-strong",
  게시중: "bg-mint-soft text-mint-strong",
  승인: "bg-slate-100 text-slate-700",
  예정: "border border-line bg-white text-ink/60",
};

const card = "rounded-2xl border border-line bg-white shadow-sm";
const navyButton =
  "inline-flex h-11 items-center justify-center rounded-xl bg-navy px-4 text-[15px] font-semibold text-white hover:bg-slate-800 active:opacity-80";

function PrescriptionCard({
  step,
  title,
  body,
  quote,
  href,
  cta,
}: {
  step: string;
  title: string;
  body: string;
  quote?: string;
  href: string;
  cta: string;
}) {
  return (
    <li className={`${card} flex flex-col gap-3 p-5`}>
      <span className="w-fit rounded-full bg-mint-soft px-2.5 py-0.5 text-[12px] font-semibold text-mint-strong">
        처방 {step}
      </span>
      <h3 className="text-[18px] leading-snug font-bold">{title}</h3>
      {quote ? (
        <p className="rounded-xl bg-bg px-3 py-2 text-[15px] leading-relaxed font-semibold">
          “{quote}”
        </p>
      ) : null}
      <p className="text-[14px] leading-relaxed text-ink/60">{body}</p>
      <Link href={href} className={`${navyButton} mt-auto`}>
        {cta}
      </Link>
    </li>
  );
}

export default function Dashboard() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [overview, setOverview] = useState<Overview>({
    brand: null,
    recent: null,
  });
  const [statement, setStatement] = useState("");
  const [insights, setInsights] = useState<Insights>({
    rubric: null,
    answers: null,
  });
  const [savedRubric, setSavedRubric] = useState<Rubric | null>(null);
  // 이 화면은 로그인 확인(RequireAuth)을 지난 뒤에만 그려집니다.
  const admin = useIsAdmin(true);

  useEffect(() => {
    let alive = true;
    authHeader()
      .then((headers) =>
        fetch("/api/dashboard", { cache: "no-store", headers }),
      )
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then((json) => {
        if (alive) setState({ status: "ready", data: normalize(json) });
      })
      .catch(() => {
        if (alive) setState({ status: "error" });
      });
    loadOverview().then((o) => {
      if (alive) setOverview(o);
    });
    loadInsights().then((i) => {
      if (alive) setInsights(i);
    });
    Promise.resolve().then(() => {
      if (!alive) return;
      setStatement(readSavedStatement());
      setSavedRubric(readSavedRubric());
    });
    return () => {
      alive = false;
    };
  }, []);

  if (state.status === "loading") {
    return <p className="py-16 text-center text-ink/60">불러오는 중…</p>;
  }

  if (state.status === "error") {
    return (
      <div className={`${card} mt-8 px-5 py-12 text-center`}>
        <p className="text-lg font-semibold">대시보드를 불러오지 못했어요.</p>
        <p className="mt-2 text-base text-ink/60">잠시 뒤 다시 열어 주세요.</p>
      </div>
    );
  }

  const { data } = state;
  const diagnosed = data.totalDiagnoses > 0;
  // 점수 출처: 최근 진단(DB) → 이 기기의 최근 결과 → 없음(0점)
  const rubric = insights.rubric ?? savedRubric;
  const rubricFrom = insights.rubric
    ? "최근 진단 기준"
    : savedRubric
      ? "이 기기의 최근 결과 기준"
      : "아직 진단 전";
  const total = diagnosed ? data.lastScore : rubric ? rubricTotal(rubric) : 0;
  const answers = insights.answers;
  const meta = [overview.brand?.industry, overview.brand?.area]
    .filter(Boolean)
    .join(" · ");
  const recent: RecentRow[] =
    overview.recent ??
    data.recent.map((it) => ({
      key: `d${it.id}`,
      title: it.title,
      channel: "",
      status: "발행됨",
      at: it.at,
    }));

  return (
    <div className="flex flex-col gap-8 pt-8 pb-16">
      {/* 인사말 */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[24px] leading-snug font-bold lg:text-[28px]">
            안녕하세요, {data.brandName || "우리 가게"} 대표님.
          </h1>
          {meta && <p className="mt-1 text-[15px] text-ink/55">{meta}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {admin && <AdminModeButton />}
          <span
            className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold ${
              diagnosed
                ? "bg-mint-soft text-mint-strong"
                : "border border-line bg-white text-ink/55"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${diagnosed ? "bg-mint" : "bg-ink/25"}`}
            />
            {diagnosed
              ? `브랜드 점수 ${data.lastScore} / ${SCORE_MAX}`
              : "아직 진단 전"}
          </span>
        </div>
      </header>

      {/* 오늘의 핵심 처방 3가지 */}
      <section aria-labelledby="today">
        <h2 id="today" className="text-[18px] font-bold">
          오늘의 핵심 처방 3가지
        </h2>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">
          <PrescriptionCard
            step="1"
            title="브랜드 한 문장 처방"
            quote={statement || undefined}
            body={
              statement
                ? "손님에게 우리 가게를 소개할 때 이 한 문장부터 써 보세요."
                : "인터뷰 답으로 우리 가게를 알릴 한 문장 3안을 받아 보세요."
            }
            href="/result"
            cta="결과 자세히 보기"
          />
          <PrescriptionCard
            step="2"
            title="AI 브랜드 코치 상담"
            body="내 가게 기록 안에서만 답하는 코치에게 이번 주 글감이나 말투를 물어보세요."
            href="/chat"
            cta="코치에게 묻기"
          />
          <PrescriptionCard
            step="3"
            title="새 브랜드 진단"
            body="가게 사정이 바뀌었다면 6가지 질문에 다시 답하고 새 처방을 받아 보세요."
            href="/interview"
            cta="새 진단 시작"
          />
        </ul>
      </section>

      {/* 비즈니스 모델 한눈에 보기 */}
      <section aria-labelledby="model" className={`${card} p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="model" className="text-[17px] font-bold">
            비즈니스 모델 한눈에 보기
          </h2>
          <span className="text-[12px] text-ink/45">
            인터뷰 답(Q1~Q6)을 그대로 모았어요
          </span>
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODEL_BOXES.map((b) => {
            const text = answers ? b.pick(answers).trim() : "";
            return (
              <div
                key={b.label}
                className="flex flex-col rounded-xl border border-line bg-white p-4 shadow-sm"
              >
                <dt className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-mint" />
                  <span className="text-[13px] font-semibold text-mint-strong">
                    {b.label}
                  </span>
                </dt>
                <dd
                  className={`mt-2 line-clamp-3 text-[14px] leading-relaxed ${text ? "font-semibold" : "text-ink/40"}`}
                  title={text || undefined}
                >
                  {text || "아직 답이 없어요"}
                </dd>
                <dd className="mt-auto pt-2 text-[11px] text-ink/40">
                  {b.from}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      {/* 점수 + 의견 */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className={`${card} flex flex-col p-5`}>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[17px] font-bold">브랜드 진단 점수</h2>
            <span className="text-[12px] text-ink/45">{rubricFrom}</span>
          </div>
          <div className="mt-4 grid items-center gap-6 sm:grid-cols-[auto_1fr]">
            <div className="flex flex-col items-center gap-2">
              <ScoreDonut score={total} max={SCORE_MAX} />
              <p className="text-[13px] text-ink/50">
                누적 진단 <b className="text-ink">{data.totalDiagnoses}</b>회 ·
                예정 글감 <b className="text-ink">{data.nextPlanned}</b>건
              </p>
            </div>
            <RubricBars rubric={rubric} />
          </div>
          <div className="mt-6 border-t border-line pt-5">
            <WeekCalendar />
          </div>
        </div>

        <div className={`${card} flex flex-col p-5`}>
          <FeedbackBox
            source="dashboard"
            label="이런 기능 있으면 좋겠어요"
            placeholder="한 줄로 적어 주세요"
          />
        </div>
      </section>

      {/* 최근 콘텐츠 */}
      <section aria-labelledby="recent" className={card}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="recent" className="text-[17px] font-bold">
            최근 콘텐츠
          </h2>
          <span className="text-[13px] text-ink/45">{recent.length}건</span>
        </div>
        {recent.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-[16px] font-semibold">아직 콘텐츠가 없어요.</p>
            <p className="mt-1 text-[14px] text-ink/55">
              만든 글이 이곳에 최신순으로 쌓입니다.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((it) => (
              <li
                key={it.key}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-4"
              >
                {it.channel && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[12px] font-semibold text-slate-700">
                    {it.channel}
                  </span>
                )}
                <p className="min-w-0 flex-1 basis-60 text-[15px] leading-snug font-semibold">
                  {it.title}
                </p>
                <span className="text-[13px] text-ink/45">
                  {formatDate(it.at)}
                </span>
                {it.status && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                      STATUS_STYLE[it.status] ?? "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {it.status}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.source === "mock" && (
        <p className="text-sm text-ink/45">
          지금은 예시 데이터로 보여 드리고 있어요.
        </p>
      )}
    </div>
  );
}
