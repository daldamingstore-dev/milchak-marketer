"use client";

import { useEffect, useRef, useState } from "react";
import type { GrowthReport, Totals } from "@/lib/growthReport";
import { authHeader } from "@/lib/supabase/client";

// 운영자 보드: 고른 브랜드의 Q1~Q6 답, 최근 진단 한 문장·점수, 콘텐츠 건수.

interface Detail {
  brand: {
    name: string;
    industry: string;
    area: string;
    tone: string;
    q1: string;
    q2: string;
    q3: string;
    q4: string;
    q5: string;
    q6: string;
    created_at: string;
  };
  latest: { statement: string; score: number | null; at: string } | null;
  contents: { total: number; published: number; planned: number };
  report: GrowthReport | null;
}

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; detail: Detail };

const QUESTIONS: { key: keyof Detail["brand"]; label: string }[] = [
  { key: "q1", label: "Q1 업종·주 고객·상품" },
  { key: "q2", label: "Q2 손님의 불편·걱정" },
  { key: "q3", label: "Q3 대표의 계기와 기준" },
  { key: "q4", label: "Q4 선택 기준·재방문 주기" },
  { key: "q5", label: "Q5 유입·업로드·콘텐츠 상태" },
  { key: "q6", label: "Q6 이번 달 목표·고민" },
];

function formatDate(at: string): string {
  const d = new Date(at);
  return !at || Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("ko-KR", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

async function load(id: string): Promise<State> {
  try {
    const res = await fetch(`/api/admin/brand?id=${encodeURIComponent(id)}`, {
      headers: await authHeader(),
      cache: "no-store",
    });
    const d = (await res.json()) as { ok?: boolean } & Partial<Detail>;
    if (!d.ok || !d.brand || !d.contents) return { status: "error" };
    return {
      status: "ready",
      detail: {
        brand: d.brand,
        latest: d.latest ?? null,
        contents: d.contents,
        report: d.report ?? null,
      },
    };
  } catch {
    return { status: "error" };
  }
}

export default function BrandDetail({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    load(id).then((s) => {
      if (alive) setState(s);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  // 화면 위에 창으로 펼칩니다(Esc·바깥 '닫기'로 닫기).
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label="가게 성장 리포트"
      aria-live="polite"
      className="m-auto mr-0 h-dvh max-h-dvh w-[min(56rem,100vw)] max-w-full overflow-y-auto bg-white px-5 py-5 shadow-2xl backdrop:bg-black/40"
    >
      {state.status === "loading" && (
        <p className="py-6 text-center text-ink/55">불러오는 중…</p>
      )}
      {state.status === "error" && (
        <p className="rounded-xl bg-red-50 p-4 text-[14px] text-red-800">
          상세 정보를 불러오지 못했어요.
        </p>
      )}
      {state.status === "ready" && (
        <DetailBody detail={state.detail} onClose={onClose} />
      )}
      {state.status !== "ready" && (
        <button
          type="button"
          onClick={onClose}
          className="mt-3 h-9 rounded-lg border border-line px-3 text-[13px] font-semibold"
        >
          닫기
        </button>
      )}
    </dialog>
  );
}

const num = (n: number) => n.toLocaleString("ko-KR");

function Report({ report }: { report: GrowthReport }) {
  const { channels, mainChannel, totals, scores } = report;
  const rows: [string, keyof Totals, string][] = [
    ["업로드", "uploads", "회"],
    ["조회", "views", "회"],
    ["문의", "inquiries", "건"],
  ];
  const box = "rounded-xl border border-line p-4 shadow-sm";
  return (
    <section
      aria-label="1페이지 성장 리포트"
      className="grid gap-3 md:grid-cols-2"
    >
      <div className={box}>
        <p className="text-[12px] font-semibold text-ink/55">주력 1순위 채널</p>
        <p className="mt-1 text-[18px] font-bold">{mainChannel || "진단 전"}</p>
        <p className="mt-3 text-[12px] font-semibold text-ink/55">
          연결된 플랫폼 · 계정
        </p>
        {channels?.length ? (
          <ul className="mt-1 flex flex-col gap-1">
            {channels.map((c) => (
              <li key={c.label} className="truncate text-[14px]">
                <span className="text-ink/60">{c.label} </span>
                <a
                  href={c.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-navy underline"
                >
                  {c.value.replace(/^https:\/\//, "")} ↗
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[14px] text-ink/45">
            {channels ? "연결한 계정이 없어요." : "계정 정보가 없어요."}
          </p>
        )}
      </div>

      <div className={box}>
        <p className="text-[12px] font-semibold text-ink/55">
          진단 점수 (각 5점)
        </p>
        {scores ? (
          <ul className="mt-2 flex flex-col gap-2">
            {(
              [
                ["유입", scores.inflow],
                ["신뢰", scores.trust],
                ["전환", scores.conversion],
              ] as const
            ).map(([label, score]) => (
              <li key={label} className="flex items-center gap-2 text-[14px]">
                <span className="w-9 font-semibold">{label}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-line">
                  <span
                    className="block h-full rounded-full bg-mint"
                    style={{ width: `${(score / 5) * 100}%` }}
                  />
                </span>
                <span className="w-9 text-right tabular-nums">{score}/5</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[14px] text-ink/45">
            저장된 진단 점수가 없어요.
          </p>
        )}
      </div>

      <div className={`${box} md:col-span-2`}>
        <p className="text-[12px] font-semibold text-ink/55">
          업로드 · 조회 · 문의 변화
        </p>
        {totals ? (
          <table className="mt-2 w-full text-right text-[14px] tabular-nums">
            <thead className="text-[12px] text-ink/55">
              <tr>
                <th className="text-left font-semibold">항목</th>
                <th className="font-semibold">누적</th>
                <th className="font-semibold">그 전 30일</th>
                <th className="font-semibold">최근 30일</th>
                <th className="font-semibold">변화</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, key, unit]) => {
                const diff = totals.recent[key] - totals.previous[key];
                return (
                  <tr key={key} className="border-t border-line">
                    <th className="py-1.5 text-left font-semibold">{label}</th>
                    <td>
                      {num(totals.all[key])}
                      {unit}
                    </td>
                    <td>{num(totals.previous[key])}</td>
                    <td className="font-bold">{num(totals.recent[key])}</td>
                    <td
                      className={
                        diff > 0
                          ? "text-mint-strong"
                          : diff < 0
                            ? "text-red-700"
                            : "text-ink/45"
                      }
                    >
                      {diff > 0
                        ? `▲ ${num(diff)}`
                        : diff < 0
                          ? `▼ ${num(-diff)}`
                          : "–"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="mt-1 text-[14px] text-ink/45">
            계정에 저장된 성장 기록이 없어요.
          </p>
        )}
      </div>
    </section>
  );
}

function DetailBody({
  detail,
  onClose,
}: {
  detail: Detail;
  onClose: () => void;
}) {
  const { brand, latest, contents } = detail;
  const meta = [brand.industry, brand.area, brand.tone && `말투: ${brand.tone}`]
    .filter(Boolean)
    .join(" · ");
  const tiles = [
    {
      label: "최근 진단 점수",
      value: latest?.score === null || !latest ? "–" : `${latest.score} / 20점`,
    },
    { label: "콘텐츠 전체", value: `${contents.total}건` },
    { label: "발행", value: `${contents.published}건` },
    { label: "예정", value: `${contents.planned}건` },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[18px] font-bold">{brand.name}</h3>
          {meta && <p className="mt-0.5 text-[14px] text-ink/55">{meta}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold shadow-sm hover:bg-bg"
        >
          닫기
        </button>
      </div>

      {detail.report && <Report report={detail.report} />}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div
            key={t.label}
            className="rounded-xl border border-line bg-white p-3 shadow-sm"
          >
            <dt className="text-[12px] text-ink/55">{t.label}</dt>
            <dd className="mt-1 text-[18px] font-bold">{t.value}</dd>
          </div>
        ))}
      </dl>

      <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
        <p className="text-[12px] font-semibold text-mint-strong">
          최근 진단 한 문장{latest?.at ? ` · ${formatDate(latest.at)}` : ""}
        </p>
        <p
          className={`mt-1 text-[16px] leading-relaxed ${latest?.statement ? "font-semibold" : "text-ink/45"}`}
        >
          {latest?.statement || "저장된 진단 문장이 없어요."}
        </p>
      </div>

      <dl className="grid gap-3 md:grid-cols-2">
        {QUESTIONS.map((q) => (
          <div
            key={q.key}
            className="rounded-xl border border-line bg-white p-4 shadow-sm"
          >
            <dt className="text-[12px] font-semibold text-ink/55">{q.label}</dt>
            <dd
              className={`mt-1 text-[14px] leading-relaxed whitespace-pre-wrap ${brand[q.key] ? "" : "text-ink/40"}`}
            >
              {brand[q.key] || "답 없음"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
