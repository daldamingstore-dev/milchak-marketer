"use client";

import { useEffect, useState } from "react";
import { authHeader } from "@/lib/supabase/client";
import BrandDetail from "./BrandDetail";
import FeedbackAdmin from "./feedback/FeedbackAdmin";

interface Stats {
  brands: number | null;
  diagnoses: number | null;
  aiToday: number | null;
  feedback: number | null;
}

interface BrandRow {
  id: string;
  name: string;
  industry: string;
  area: string;
  owner: string;
  diagnoses: number;
  created_at: string;
}

type State =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error" }
  | { status: "ready"; stats: Stats; brands: BrandRow[]; partial: boolean };

const card = "rounded-2xl border border-line bg-white shadow-sm";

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
    const d = (await res.json()) as { ok?: boolean; stats?: Stats; brands?: BrandRow[] };
    if (!d.stats) return { status: "error" };
    return { status: "ready", stats: d.stats, brands: Array.isArray(d.brands) ? d.brands : [], partial: !d.ok };
  } catch {
    return { status: "error" };
  }
}

export default function AdminBoard() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [selected, setSelected] = useState<string | null>(null);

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

  const { stats, brands } = state;
  const tiles = [
    { label: "전체 가입 브랜드", value: stats.brands, unit: "곳" },
    { label: "누적 진단", value: stats.diagnoses, unit: "회" },
    { label: "오늘 AI 호출", value: stats.aiToday, unit: "회" },
    { label: "누적 의견", value: stats.feedback, unit: "건" },
  ];

  return (
    <div className="flex flex-col gap-8 pt-8 pb-16">
      <header className="flex flex-wrap items-center justify-between gap-3">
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
      </header>

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={`${card} p-5`}>
            <dt className="text-[14px] text-ink/55">{t.label}</dt>
            <dd className="mt-2 text-[30px] leading-none font-bold">
              {t.value === null ? "–" : t.value.toLocaleString("ko-KR")}
              {t.value !== null && <span className="ml-1 text-[15px] font-semibold text-ink/45">{t.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>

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
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead className="bg-bg text-[13px] text-ink/55">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">가게</th>
                  <th className="px-3 py-2.5 font-semibold">업종</th>
                  <th className="px-3 py-2.5 font-semibold">지역</th>
                  <th className="px-3 py-2.5 font-semibold">계정</th>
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
                        {b.industry || "–"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-ink/70">{b.area || "–"}</td>
                    <td className="px-3 py-3 text-ink/70">{b.owner}</td>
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

      <section aria-labelledby="feedback" className={`${card} px-5 pt-5`}>
        <h2 id="feedback" className="text-[17px] font-bold">
          의견함
        </h2>
        <FeedbackAdmin />
      </section>
    </div>
  );
}
