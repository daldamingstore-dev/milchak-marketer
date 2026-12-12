"use client";

import { useEffect, useState } from "react";
import { authHeader } from "@/lib/supabase/client";
import type { DashboardData, DashboardRecentItem } from "@/types";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: DashboardData };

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

function formatDate(at: string): string {
  const d = new Date(at);
  if (!at || Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function Dashboard() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    authHeader()
      .then((headers) => fetch("/api/dashboard", { cache: "no-store", headers }))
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
    return () => {
      alive = false;
    };
  }, []);

  if (state.status === "loading") {
    return <p className="py-12 text-center text-ink/60">불러오는 중…</p>;
  }

  if (state.status === "error") {
    return (
      <div className="rounded-2xl border border-dashed border-ink/15 bg-white px-5 py-12 text-center">
        <p className="text-lg font-semibold">대시보드를 불러오지 못했어요.</p>
        <p className="mt-2 text-base text-ink/60">
          잠시 뒤 다시 열어 주세요.
        </p>
      </div>
    );
  }

  const { data } = state;
  const stats = [
    { label: "누적 진단", value: data.totalDiagnoses, unit: "회" },
    { label: "최근 점수", value: data.lastScore, unit: "점" },
    { label: "예정 글감", value: data.nextPlanned, unit: "건" },
  ];

  return (
    <>
      <p className="text-lg font-semibold text-point-strong">
        {data.brandName || "우리 가게"}
      </p>

      <dl className="mt-4 grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-ink/10 bg-white px-3 py-4 text-center"
          >
            <dt className="text-sm text-ink/60">{s.label}</dt>
            <dd className="mt-1 text-[26px] leading-tight font-bold">
              {s.value}
              <span className="ml-0.5 text-base font-semibold text-ink/60">
                {s.unit}
              </span>
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="recent" className="mt-8">
        <h2 id="recent" className="text-xl font-bold">
          최근 콘텐츠
        </h2>
        {data.recent.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-ink/15 bg-white px-5 py-10 text-center">
            <p className="text-lg font-semibold">아직 발행한 콘텐츠가 없어요.</p>
            <p className="mt-2 text-base text-ink/60">
              발행한 글이 이곳에 날짜순으로 쌓입니다.
            </p>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {data.recent.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-ink/10 bg-white p-5"
              >
                <p className="text-lg leading-snug font-bold">{item.title}</p>
                {formatDate(item.at) && (
                  <p className="mt-2 text-base text-ink/60">
                    {formatDate(item.at)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.source === "mock" && (
        <p className="mt-6 text-sm text-ink/45">
          지금은 예시 데이터로 보여 드리고 있어요.
        </p>
      )}
    </>
  );
}
