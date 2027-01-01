"use client";

import { useEffect, useState } from "react";
import { FUNNEL_RANGES, type FunnelPayload, type FunnelRange } from "@/lib/funnelStats";
import { authHeader } from "@/lib/supabase/client";

// /admin '📈 전환 퍼널' 탭 - 운영자(대표) 전용. 2027-01-01 P6
// ① 유입 → ② 진단 시작 → ③ 진단 완료 → ④ 쿠폰 클릭 → ⑤ 회원가입 → ⑥ 결제 신청 → ⑦ 유료 확정
// - 최근 7일 / 30일 / 전체 기준 · session_id DISTINCT(익명 방문자 수) · 개인정보 0건
// - 단계별 전환율(%)과 전환율이 가장 낮은 구간의 '병목 #1' 배지를 보여 줍니다.
// - 019_funnel_events.sql 을 아직 실행하지 않았으면 수치 대신 안내만 보여 줍니다(가짜 수치 0).

const card = "rounded-2xl border border-line bg-white shadow-sm";

type State =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; data: FunnelPayload };

async function load(range: FunnelRange): Promise<State> {
  try {
    const res = await fetch(`/api/admin/funnel?range=${range}`, {
      headers: await authHeader(),
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) return { status: "forbidden" };
    const d = (await res.json()) as FunnelPayload & { message?: string };
    if (!res.ok || !d || !Array.isArray(d.steps)) {
      return {
        status: "error",
        message: d?.message || "전환 퍼널을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.",
      };
    }
    return { status: "ready", data: d };
  } catch {
    return {
      status: "error",
      message: "전환 퍼널을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.",
    };
  }
}

function numText(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "-";
  return v.toLocaleString("ko-KR");
}

function rateText(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "-";
  return `${v.toFixed(1)}%`;
}

export default function FunnelCard() {
  const [range, setRange] = useState<FunnelRange>("7d");
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    load(range).then((s) => {
      if (alive) setState(s);
    });
    return () => {
      alive = false;
    };
  }, [range]);

  const data = state.status === "ready" ? state.data : null;
  const visit = data?.steps.find((s) => s.key === "visit")?.count ?? null;
  const paid = data?.steps.find((s) => s.key === "paid")?.count ?? null;
  const overall =
    visit !== null && visit > 0 && paid !== null
      ? Math.round((paid / visit) * 1000) / 10
      : null;

  return (
    <section aria-labelledby="funnel-title" data-funnel-card className="flex flex-col gap-4">
      <div className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-mint-soft px-3 py-1 text-[12px] font-bold text-mint-strong">
              📈 전환 퍼널 · 개인정보 0건
            </span>
            <h2 id="funnel-title" className="mt-2 text-[19px] font-bold">
              방문 → 유료 전환 퍼널
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-ink/55">
              방문자가 어느 단계에서 멈추는지 7단계로 보여 드려요. 전환율이 가장 낮은 구간에{" "}
              <b className="text-mint-strong">병목 #1</b> 배지가 붙어요.
            </p>
          </div>
          <div
            role="tablist"
            aria-label="집계 기간"
            className="flex items-center gap-1.5 rounded-full border border-line bg-bg p-1"
          >
            {FUNNEL_RANGES.map((r) => {
              const on = range === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  data-funnel-range={r.key}
                  onClick={() => setRange(r.key)}
                  className={`inline-flex h-9 items-center justify-center rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${
                    on ? "bg-navy text-white shadow-sm" : "text-ink/55 hover:text-ink"
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>

        {state.status === "loading" && (
          <p className="px-5 py-12 text-center text-[15px] text-ink/60">불러오는 중…</p>
        )}
        {state.status === "forbidden" && (
          <p className="px-5 py-12 text-center text-[15px] text-ink/60">
            운영자만 볼 수 있는 화면이에요.
          </p>
        )}
        {state.status === "error" && (
          <p role="alert" className="px-5 py-12 text-center text-[15px] text-red-800">
            {state.message}
          </p>
        )}

        {data && !data.dbReady && (
          <div className="px-5 py-8" data-funnel-not-ready>
            <p className="rounded-2xl border border-[#F6C7DB] bg-mint-soft/60 px-4 py-3 text-[14.5px] font-bold text-mint-strong">
              019_funnel_events.sql 실행 후 자동 집계돼요
            </p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-ink/60">
              아직 <code className="font-mono text-[12.5px]">funnel_events</code> 표가 없어서 단계별
              수치를 보여 드리지 않아요. Supabase SQL Editor에서 아래 파일을 실행하면 이 카드가
              자동으로 채워집니다.
            </p>
            <code className="mt-2 block rounded-xl border border-line bg-bg px-3 py-2 font-mono text-[12px] break-words text-ink/75">
              supabase/<wbr />migrations/<wbr />019_funnel_events.sql
            </code>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink/60">
              표가 생기기 전에는 어떤 숫자도 지어내지 않아요. 무료 방문자 수·페이지뷰는 Vercel
              프로젝트의 Analytics 탭에서 먼저 볼 수 있어요.
            </p>
          </div>
        )}

        {data && data.dbReady && (
          <div className="flex flex-col gap-3 px-4 py-4 lg:px-5">
            {/* 기간 요약 */}
            <dl className="grid grid-cols-3 gap-2 lg:gap-3" data-funnel-summary>
              <div className="rounded-2xl border border-line bg-bg px-3 py-2.5 lg:px-4">
                <dt className="text-[11.5px] font-semibold text-ink/55">기간</dt>
                <dd className="mt-1 text-[17px] leading-none font-extrabold text-ink">
                  {data.rangeLabel}
                </dd>
              </div>
              <div className="rounded-2xl border border-line bg-bg px-3 py-2.5 lg:px-4">
                <dt className="text-[11.5px] font-semibold text-ink/55">유입 방문자</dt>
                <dd className="mt-1 text-[20px] leading-none font-extrabold text-ink tabular-nums">
                  {numText(visit)}
                  {visit !== null && <span className="ml-0.5 text-[12px] font-semibold text-ink/45">명</span>}
                </dd>
              </div>
              <div className="rounded-2xl border border-line bg-bg px-3 py-2.5 lg:px-4">
                <dt className="text-[11.5px] font-semibold text-ink/55">유입 → 유료 확정</dt>
                <dd className="mt-1 text-[20px] leading-none font-extrabold text-mint-strong tabular-nums">
                  {rateText(overall)}
                </dd>
              </div>
            </dl>

            {/* 병목 #1 요약 */}
            {data.bottleneck ? (
              <p
                data-funnel-bottleneck
                className="rounded-2xl border border-[#F6C7DB] bg-mint-soft/70 px-4 py-3 text-[13.5px] leading-relaxed font-semibold text-mint-strong"
              >
                병목 #1 · {data.bottleneck.fromNo}. {data.bottleneck.fromLabel} →{" "}
                {data.bottleneck.toNo}. {data.bottleneck.toLabel} 구간 (전환율{" "}
                {data.bottleneck.rate.toFixed(1)}%)
              </p>
            ) : (
              <p className="rounded-2xl border border-line bg-bg px-4 py-3 text-[13px] leading-relaxed text-ink/55">
                아직 두 단계를 잇는 전환율을 계산할 기록이 없어요. 방문과 진단이 쌓이면 병목 #1이
                자동으로 표시돼요.
              </p>
            )}

            {/* 7단계 */}
            <ol className="flex flex-col gap-2" data-funnel-steps>
              {data.steps.map((s, i) => {
                const hot = s.bottleneck;
                const pct = s.rate === null ? 0 : Math.max(0, Math.min(100, s.rate));
                return (
                  <li key={s.key}>
                    {i > 0 && (
                      <div className="flex items-center gap-2 px-3 py-1.5">
                        <span aria-hidden className="text-[12px] font-bold text-ink/35">
                          ↓
                        </span>
                        <span
                          className={`text-[12px] font-bold tabular-nums ${
                            hot ? "text-mint-strong" : "text-ink/50"
                          }`}
                        >
                          전환율 {rateText(s.rate)}
                        </span>
                        <span
                          aria-hidden
                          className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-line"
                        >
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              background: hot
                                ? "linear-gradient(90deg, #E23D8B 0%, #F2A6BE 100%)"
                                : "linear-gradient(90deg, #B84572 0%, #E8B89A 100%)",
                            }}
                          />
                        </span>
                      </div>
                    )}
                    <div
                      data-funnel-step={s.key}
                      className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl border px-4 py-3 ${
                        hot
                          ? "border-[#F2A6BE] bg-mint-soft/50 shadow-[0_8px_22px_-16px_rgba(184,69,114,0.7)]"
                          : "border-line bg-white"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12.5px] font-extrabold tabular-nums ${
                            hot ? "bg-navy text-mint" : "bg-bg text-ink/70 ring-1 ring-line"
                          }`}
                          aria-hidden
                        >
                          {s.no}
                        </span>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-1.5 text-[15px] leading-snug font-bold text-ink">
                            {s.label}
                            {hot && (
                              <span
                                data-funnel-badge
                                className="inline-flex h-[20px] items-center rounded-full bg-[#E23D8B] px-2 text-[10.5px] leading-none font-extrabold whitespace-nowrap text-white"
                              >
                                병목 #1
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 text-[11.5px] leading-snug text-ink/50">{s.hint}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[22px] leading-none font-extrabold text-ink tabular-nums">
                          {numText(s.count)}
                          {s.count !== null && (
                            <span className="ml-1 text-[12px] font-semibold text-ink/45">명</span>
                          )}
                        </p>
                        {i > 0 && (
                          <p
                            className={`mt-1 text-[11.5px] font-bold tabular-nums ${
                              hot ? "text-mint-strong" : "text-ink/45"
                            }`}
                          >
                            이전 단계 대비 {rateText(s.rate)}
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            <p className="text-[12px] leading-relaxed text-ink/50">
              ①~⑥은 서로 다른 방문자(<span className="font-mono">session_id</span>) 수, ⑦은 기존
              결제·이용권 기록의 유료 회원(라이트·프로·VIP) 수예요. 이메일·전화·IP·이름은 저장하지
              않아요. 페이지뷰·유입 경로는 Vercel 프로젝트의 Analytics 탭에서도 볼 수 있어요.
              {!data.paidDbReady &&
                " 결제·이용권 표를 읽지 못해 ⑦ 유료 확정은 집계하지 못했어요."}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
