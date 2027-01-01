"use client";

import { useEffect, useState } from "react";
import { LOGO_VARIANTS, LogoMark } from "@/components/Logo";
import { authHeader } from "@/lib/supabase/client";
import BillingAdmin from "./BillingAdmin";
import BrandDetail from "./BrandDetail";
import DiagnosisStats from "./DiagnosisStats";
import FeedbackAdmin from "./feedback/FeedbackAdmin";
import FunnelCard from "./FunnelCard";

interface Stats {
  brands: number | null;
  diagnoses: number | null;
  aiToday: number | null;
  feedback: number | null;
}

/** 전체 회원 합산 통계 (2027-01-01 P4) · /api/admin/overview 의 aggregate */
interface Aggregate {
  checkupCount: number;
  avgScore: number | null;
  industryTop: { name: string; count: number }[];
  recheck: { count: number; avgDelta: number } | null;
  pdfTotal: number | null;
}

interface BrandRow {
  id: string;
  name: string;
  industry: string;
  area: string;
  owner: string;
  diagnoses: number;
  created_at: string;
  compassAngle?: number | null;
  dnaTypeName?: string;
  aiTotal?: number;
  aiMonth?: number;
  couponCode?: string;
  couponChannel?: string;
}

type State =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error" }
  | { status: "ready"; stats: Stats; brands: BrandRow[]; aggregate: Aggregate | null; partial: boolean };

const card = "rounded-2xl border border-line bg-white shadow-sm";

// 운영자 보드 상단 탭 — 기존 운영 보드는 그대로 두고, 진단 통계 탭을 추가했습니다.
const TABS: { key: "board" | "stats" | "funnel"; label: string }[] = [
  { key: "board", label: "📋 운영 보드" },
  { key: "stats", label: "📊 진단 통계" },
  { key: "funnel", label: "📈 전환 퍼널" },
];

function formatDate(at: string): string {
  const d = new Date(at);
  return !at || Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" });
}

async function load(): Promise<State> {
  try {
    const res = await fetch("/api/admin/overview", { headers: await authHeader(), cache: "no-store" });
    if (res.status === 401 || res.status === 403) return { status: "forbidden" };
    const d = (await res.json()) as {
      ok?: boolean;
      stats?: Stats;
      aggregate?: Aggregate | null;
      brands?: BrandRow[];
    };
    if (!d.stats) return { status: "error" };
    return {
      status: "ready",
      stats: d.stats,
      aggregate: d.aggregate ?? null,
      brands: Array.isArray(d.brands) ? d.brands : [],
      partial: !d.ok,
    };
  } catch {
    return { status: "error" };
  }
}

export default function AdminBoard() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"board" | "stats" | "funnel">("board");

  useEffect(() => {
    let alive = true;
    load().then((s) => {
      if (alive) setState(s);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (state.status === "loading") return <p className="py-16 text-center text-ink/60">불러오는 중…</p>;
  if (state.status === "forbidden") {
    return (
      <div className={`${card} mt-8 p-6 text-[16px] text-ink/70`}>운영자만 볼 수 있는 화면이에요.</div>
    );
  }
  if (state.status === "error") {
    return (
      <div className={`${card} mt-8 p-6 text-[16px] text-red-800`}>
        운영자 보드를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.
      </div>
    );
  }

  const { stats, brands, aggregate } = state;
  const tiles = [
    { label: "전체 가입 브랜드", value: stats.brands, unit: "곳" },
    { label: "누적 진단", value: stats.diagnoses, unit: "회" },
    { label: "오늘 AI 호출", value: stats.aiToday, unit: "회" },
    { label: "누적 의견", value: stats.feedback, unit: "건" },
  ];

  return (
    <div className="flex flex-col gap-8 pt-8 pb-16">
      <header>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-[12px] font-semibold text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" />
              운영자 모드
            </span>
            <h1 className="mt-2 text-[26px] leading-snug font-bold">운영자 보드</h1>
            <p className="mt-1 text-[15px] text-ink/55">
              계정 이메일은 일부를 가려서 보여 드려요. 브랜드 행을 누르면 아래에 상세가 펼쳐져요.
            </p>
          </div>
        </div>
        <div role="tablist" aria-label="운영자 보드 메뉴" className="mt-4 flex items-center gap-2">
          {TABS.map((t) => {
            const on = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                id={`admin-tab-${t.key}`}
                aria-selected={on}
                aria-controls={`admin-panel-${t.key}`}
                onClick={() => setTab(t.key)}
                className={`inline-flex h-11 flex-1 items-center justify-center rounded-full px-3 text-[13.5px] font-bold whitespace-nowrap transition-colors sm:flex-none sm:px-4 sm:text-[14px] ${
                  on
                    ? "bg-navy text-white shadow-sm"
                    : "border border-line bg-white text-ink/60 hover:bg-slate-50 hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      {tab === "stats" ? (
        <div role="tabpanel" id="admin-panel-stats" aria-labelledby="admin-tab-stats">
          <DiagnosisStats />
        </div>
      ) : tab === "funnel" ? (
        <div role="tabpanel" id="admin-panel-funnel" aria-labelledby="admin-tab-funnel">
          <FunnelCard />
        </div>
      ) : (
        <div
          role="tabpanel"
          id="admin-panel-board"
          aria-labelledby="admin-tab-board"
          className="flex flex-col gap-8"
        >
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={`${card} p-5`}>
            <dt className="text-[14px] text-ink/55">{t.label}</dt>
            <dd className="mt-2 text-[30px] leading-none font-bold">
              {t.value === null ? "-" : t.value.toLocaleString("ko-KR")}
              {t.value !== null && <span className="ml-1 text-[15px] font-semibold text-ink/45">{t.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>

      {/* 전체 회원 합산 통계 (2027-01-01 P4) · 평균 진단 점수 · 업종 분포 TOP · 재진단 평균 변화폭 · PDF 발행 총수 */}
      <section aria-labelledby="aggregate" className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="aggregate" className="text-[17px] font-bold">
            전체 회원 합산 통계
          </h2>
          <span className="text-[12px] text-ink/45 tabular-nums">
            회원 진단 {aggregate?.checkupCount ?? 0}건 기준 · 없는 값은 '-'
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-line bg-bg px-4 py-3">
            <dt className="text-[12px] font-semibold text-ink/55">평균 진단 점수</dt>
            <dd className="mt-1.5 text-[24px] leading-none font-extrabold text-ink tabular-nums">
              {aggregate?.avgScore !== null && aggregate?.avgScore !== undefined ? (
                <>
                  {aggregate.avgScore}
                  <span className="ml-0.5 text-[13px] font-semibold text-ink/45">점</span>
                </>
              ) : (
                "-"
              )}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-bg px-4 py-3">
            <dt className="text-[12px] font-semibold text-ink/55">업종 분포 TOP</dt>
            <dd className="mt-1.5 flex flex-col gap-0.5 text-[12px] leading-snug font-semibold text-ink">
              {aggregate && aggregate.industryTop.length > 0 ? (
                aggregate.industryTop.map((x, i) => (
                  <span key={x.name} className="tabular-nums">
                    {i + 1}위 {x.name} · {x.count}건
                  </span>
                ))
              ) : (
                <span className="font-normal text-ink/40">아직 진단 기록 없음</span>
              )}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-bg px-4 py-3">
            <dt className="text-[12px] font-semibold text-ink/55">재진단 평균 점수 변화폭</dt>
            <dd className="mt-1.5 text-[24px] leading-none font-extrabold text-ink tabular-nums">
              {aggregate?.recheck ? (
                <>
                  {aggregate.recheck.avgDelta > 0 ? "+" : ""}
                  {aggregate.recheck.avgDelta}
                  <span className="ml-0.5 text-[13px] font-semibold text-ink/45">점</span>
                  <span className="ml-1.5 text-[11px] font-semibold text-ink/45">
                    재진단 {aggregate.recheck.count}명
                  </span>
                </>
              ) : (
                <span className="text-[13px] font-semibold text-ink/40">아직 재진단 기록 없음</span>
              )}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-bg px-4 py-3">
            <dt className="text-[12px] font-semibold text-ink/55">PDF 발행 총수</dt>
            <dd className="mt-1.5 text-[24px] leading-none font-extrabold text-ink tabular-nums">
              {aggregate?.pdfTotal !== null && aggregate?.pdfTotal !== undefined ? (
                <>
                  {aggregate.pdfTotal.toLocaleString("ko-KR")}
                  <span className="ml-0.5 text-[13px] font-semibold text-ink/45">건</span>
                </>
              ) : (
                "-"
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="brands" className={card}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="brands" className="text-[17px] font-bold">
            가입 브랜드
          </h2>
          <span className="text-[13px] text-ink/45">최근 가입순 {brands.length}곳</span>
        </div>
        {state.partial && (
          <p className="border-b border-line bg-red-50 px-5 py-3 text-[14px] text-red-800">
            브랜드 목록을 불러오지 못했어요.
          </p>
        )}
        {brands.length === 0 ? (
          <p className="px-5 py-10 text-center text-ink/55">아직 가입한 브랜드가 없어요.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[14px]">
              <thead className="bg-bg text-[13px] text-ink/55">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">가게</th>
                  <th className="px-3 py-2.5 font-semibold">업종</th>
                  <th className="px-3 py-2.5 font-semibold">지역</th>
                  <th className="px-3 py-2.5 font-semibold">계정</th>
                  <th className="px-3 py-2.5 font-semibold">나침반 · AI · 유입 쿠폰</th>
                  <th className="px-3 py-2.5 text-right font-semibold">진단</th>
                  <th className="px-5 py-2.5 text-right font-semibold">가입일</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {brands.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => setSelected((cur) => (cur === b.id ? null : b.id))}
                    className={`cursor-pointer hover:bg-bg ${selected === b.id ? "bg-mint-soft/60" : ""}`}
                  >
                    <td className="px-5 py-3 font-semibold">
                      <button
                        type="button"
                        aria-expanded={selected === b.id}
                        className="text-left hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected((cur) => (cur === b.id ? null : b.id));
                        }}
                      >
                        {b.name || "(이름 없음)"}
                      </button>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[12px] font-semibold text-slate-700">
                        {b.industry || "-"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-ink/70">{b.area || "-"}</td>
                    <td className="px-3 py-3 text-ink/70">{b.owner}</td>
                    <td className="px-3 py-3">
                      <p className="text-[12.5px] font-semibold text-ink">
                        {b.compassAngle !== null && b.compassAngle !== undefined
                          ? `${b.compassAngle}° · ${b.dnaTypeName || "비즈니스 DNA"}`
                          : "나침반 전"}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-ink/60 tabular-nums">
                        AI 누적 {b.aiTotal ?? 0}회 · 이번 달 {b.aiMonth ?? 0}회
                      </p>
                      {b.couponCode && (
                        <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px]">
                          {b.couponChannel && (
                            <span className="rounded-full bg-navy px-1.5 py-0.5 font-bold text-mint">
                              {b.couponChannel}
                            </span>
                          )}
                          <span className="font-mono text-ink/55">{b.couponCode}</span>
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">{b.diagnoses}회</td>
                    <td className="px-5 py-3 text-right text-ink/55">{formatDate(b.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {selected && <BrandDetail key={selected} id={selected} onClose={() => setSelected(null)} />}
      </section>

      {/* 회원 이용권 · 결제 신청 · 쿠폰 */}
      <section aria-labelledby="billing">
        <div className="mb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-night px-3 py-1 text-[12px] font-semibold text-mint">
            유료 잠금 · 초대 쿠폰 7일 체험
          </span>
          <h2 id="billing" className="mt-2 text-[20px] font-bold">
            회원 이용권 · 결제 승인 · 쿠폰
          </h2>
          <p className="mt-1 text-[13.5px] text-ink/55">
            회원 이용권을 켜고 끄거나 만료일을 늘리고, 무료 체험 쿠폰(기본 7일, 14·30일 등 선택)을 발급합니다. 결제 신청은
            1클릭으로 승인해 30일 이용권을 열어 줍니다.
          </p>
        </div>
        <BillingAdmin />
      </section>

      {/* 브랜드 로고 3안 비교 */}
      <section aria-labelledby="logos" className={`${card} p-5`}>
        <h2 id="logos" className="text-[17px] font-bold">
          밀착마케터 로고 심볼 3안 비교 (이전 후보)
        </h2>
        <p className="mt-1 text-[13px] text-ink/55">
          헤더·사이드바에는 2027-01-01 최종 확정한 <b>1번 M 로고</b>(public/logo-light.png ·
          logo-dark.png)를 적용했어요. 아래 3안은 이전 SVG 후보 비교용입니다.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {LOGO_VARIANTS.map((v) => (
            <div
              key={v.id}
              className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-center ${
                v.id === 2 ? "border-navy bg-slate-50" : "border-line bg-white"
              }`}
            >
              <div className="flex items-end gap-3">
                <LogoMark variant={v.id} size={56} tone="dark" />
                <LogoMark variant={v.id} size={44} tone="light" />
              </div>
              <p className="text-[14px] font-bold">
                {v.id}안 · {v.name}
              </p>
              <p className="text-[12px] leading-relaxed text-ink/55">{v.desc}</p>
              {v.id === 2 && (
                <span className="rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-bold text-night">
                  기본 적용
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="feedback" className={`${card} px-5 pt-5`}>
        <h2 id="feedback" className="text-[17px] font-bold">
          의견함
        </h2>
        <FeedbackAdmin />
      </section>
        </div>
      )}
    </div>
  );
}
