"use client";

import { useEffect, useState } from "react";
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
}

type State = { status: "loading" } | { status: "error" } | { status: "ready"; detail: Detail };

const QUESTIONS: { key: keyof Detail["brand"]; label: string }[] = [
  { key: "q1", label: "Q1 업종·주 고객·상품" },
  { key: "q2", label: "Q2 손님의 불편·걱정" },
  { key: "q3", label: "Q3 대표의 계기와 기준" },
  { key: "q4", label: "Q4 재방문 이유와 손님이 쓰는 말" },
  { key: "q5", label: "Q5 채널 상태" },
  { key: "q6", label: "Q6 이번 달 목표" },
];

function formatDate(at: string): string {
  const d = new Date(at);
  return !at || Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" });
}

async function load(id: string): Promise<State> {
  try {
    const res = await fetch(`/api/admin/brand?id=${encodeURIComponent(id)}`, {
      headers: await authHeader(),
      cache: "no-store",
    });
    const d = (await res.json()) as { ok?: boolean } & Partial<Detail>;
    if (!d.ok || !d.brand || !d.contents) return { status: "error" };
    return { status: "ready", detail: { brand: d.brand, latest: d.latest ?? null, contents: d.contents } };
  } catch {
    return { status: "error" };
  }
}

export default function BrandDetail({ id, onClose }: { id: string; onClose: () => void }) {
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

  return (
    <div className="border-t border-line bg-white px-5 py-5" aria-live="polite">
      {state.status === "loading" && <p className="py-6 text-center text-ink/55">불러오는 중…</p>}
      {state.status === "error" && (
        <p className="rounded-xl bg-red-50 p-4 text-[14px] text-red-800">상세 정보를 불러오지 못했어요.</p>
      )}
      {state.status === "ready" && (
        <DetailBody detail={state.detail} onClose={onClose} />
      )}
    </div>
  );
}

function DetailBody({ detail, onClose }: { detail: Detail; onClose: () => void }) {
  const { brand, latest, contents } = detail;
  const meta = [brand.industry, brand.area, brand.tone && `말투: ${brand.tone}`].filter(Boolean).join(" · ");
  const tiles = [
    { label: "최근 진단 점수", value: latest?.score === null || !latest ? "–" : `${latest.score} / 20점` },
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

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl border border-line bg-white p-3 shadow-sm">
            <dt className="text-[12px] text-ink/55">{t.label}</dt>
            <dd className="mt-1 text-[18px] font-bold">{t.value}</dd>
          </div>
        ))}
      </dl>

      <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
        <p className="text-[12px] font-semibold text-mint-strong">
          최근 진단 한 문장{latest?.at ? ` · ${formatDate(latest.at)}` : ""}
        </p>
        <p className={`mt-1 text-[16px] leading-relaxed ${latest?.statement ? "font-semibold" : "text-ink/45"}`}>
          {latest?.statement || "저장된 진단 문장이 없어요."}
        </p>
      </div>

      <dl className="grid gap-3 md:grid-cols-2">
        {QUESTIONS.map((q) => (
          <div key={q.key} className="rounded-xl border border-line bg-white p-4 shadow-sm">
            <dt className="text-[12px] font-semibold text-ink/55">{q.label}</dt>
            <dd className={`mt-1 text-[14px] leading-relaxed whitespace-pre-wrap ${brand[q.key] ? "" : "text-ink/40"}`}>
              {brand[q.key] || "답 없음"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
