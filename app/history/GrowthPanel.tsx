"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AREA_LABELS } from "@/lib/bottleneck";
import { loadSnapshot, type DiagnosisSnapshot } from "@/lib/lastDiagnosis";
import {
  addDays,
  periodStats,
  readLocal,
  syncFromDb,
  todayKey,
  type TrackerData,
} from "@/lib/tracker";
import type { FunnelArea } from "@/types";
import ScoreDonut from "./ScoreDonut";

// 내 사업 전체 현황 윗부분: 성장 점수(유입·신뢰·전환 15점) · 최근 7일 기록 · 오늘의 실행 미션 3가지.
// 최근 진단은 이 기기 → DB 순서로, 기록은 이 기기 → DB 와 합쳐 읽습니다. 못 읽어도 빈 값으로 그립니다.

const card = "rounded-2xl border border-line bg-white shadow-sm";
const AREAS: FunnelArea[] = ["inflow", "trust", "conversion"];
const WEEKDAY = "일월화수목금토";

interface Mission {
  key: string;
  tag: string;
  title: string;
  body: string;
  done: boolean;
  href: string;
  cta: string;
}

function missions(
  snap: DiagnosisSnapshot | null,
  today: TrackerData[string] | undefined,
): Mission[] {
  const first = snap?.matrix?.channels[0];
  const topic = snap?.weekly[0]?.title;
  const b = snap?.bottleneck;
  return [
    {
      key: "post",
      tag: first ? `1순위 채널 · ${first.channel}` : "콘텐츠",
      title: topic ? `오늘 글 1개 올리기: ${topic}` : "오늘 글 1개 올리기",
      body:
        first?.tip || "콘텐츠 스튜디오에서 완성 원고를 복사해 바로 올리세요.",
      done: !!today?.uploaded,
      href: "/studio",
      cta: "스튜디오에서 원고 복사",
    },
    {
      key: "fix",
      tag: b ? `1순위 병목 · ${AREA_LABELS[b.top]}` : "진단",
      title: b ? "병목 처방 1가지 실행하기" : "첫 진단 받기",
      body:
        b?.prescription ||
        "인터뷰에 답하면 유입·신뢰·전환 중 가장 약한 곳을 찾아 처방해 드려요.",
      done: false,
      href: b ? "/result" : "/interview",
      cta: b ? "처방 자세히 보기" : "진단 시작",
    },
    {
      key: "log",
      tag: "매일 성장 기록",
      title: "오늘 조회수·문의 수 적기",
      body: "숫자 두 개만 적으면 7일·30일 변화와 Before vs After가 자동으로 계산돼요.",
      done: today?.views != null || today?.inquiries != null,
      href: "/tracker",
      cta: "기록하러 가기",
    },
  ];
}

export default function GrowthPanel() {
  const [snap, setSnap] = useState<DiagnosisSnapshot | null>(null);
  const [data, setData] = useState<TrackerData>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => {
      if (alive) setData(readLocal());
    });
    syncFromDb().then((r) => {
      if (alive) setData(r.data);
    });
    loadSnapshot().then((s) => {
      if (!alive) return;
      setSnap(s);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const today = todayKey();
  const s7 = periodStats(data, 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const b = snap?.bottleneck ?? null;
  const list = missions(snap, data[today]);
  const doneCount = list.filter((m) => m.done).length;

  return (
    <>
      <section className="grid gap-4 md:grid-cols-2">
        {/* 성장 점수 */}
        <div className={`${card} flex flex-col p-5`}>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[17px] font-bold">성장 점수</h2>
            <span className="text-[12px] text-ink/45">
              {!ready
                ? "불러오는 중…"
                : b
                  ? "최근 진단 · 유입·신뢰·전환"
                  : "아직 진단 전"}
            </span>
          </div>
          <div className="mt-4 grid items-center gap-6 sm:grid-cols-[auto_1fr]">
            <ScoreDonut score={b?.total ?? 0} max={15} />
            <ul className="flex flex-col gap-3">
              {AREAS.map((a) => {
                const s = b?.areas[a];
                const top = b?.top === a;
                return (
                  <li key={a}>
                    <div className="flex justify-between text-[14px]">
                      <span className="font-semibold">
                        {AREA_LABELS[a]}
                        {top && (
                          <span className="ml-1.5 rounded-full bg-navy px-1.5 py-0.5 text-[10px] text-white">
                            1순위 병목
                          </span>
                        )}
                      </span>
                      <span className="tabular-nums text-ink/60">
                        {s ? `${s.score} / 5` : "–"}
                      </span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-line">
                      <div
                        className={`h-full rounded-full ${top ? "bg-navy" : "bg-mint"}`}
                        style={{ width: `${((s?.score ?? 0) / 5) * 100}%` }}
                      />
                    </div>
                  </li>
                );
              })}
              {snap?.matrix && (
                <li className="text-[12px] text-ink/50">
                  채널 지도: <b className="text-ink/70">{snap.matrix.label}</b>{" "}
                  · {snap.matrix.channels.map((c) => c.channel).join(" → ")}
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* 최근 7일 기록 */}
        <div className={`${card} flex flex-col p-5`}>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[17px] font-bold">최근 7일 기록</h2>
            <Link
              href="/tracker"
              className="text-[13px] font-semibold text-navy underline"
            >
              기록하기
            </Link>
          </div>
          <ol className="mt-4 grid grid-cols-7 gap-1.5 text-center">
            {days.map((d) => {
              const log = data[d];
              const dow = WEEKDAY[new Date(`${d}T00:00:00Z`).getUTCDay()];
              return (
                <li key={d} className="flex flex-col items-center gap-1">
                  <span
                    className={`text-[11px] ${d === today ? "font-bold text-navy" : "text-ink/45"}`}
                  >
                    {d === today ? "오늘" : dow}
                  </span>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-semibold ${
                      log?.uploaded
                        ? "bg-mint text-white shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                        : log
                          ? "bg-line text-ink/60"
                          : "bg-bg text-ink/35"
                    }`}
                    aria-label={`${d} ${log?.uploaded ? "업로드" : log ? "기록만" : "기록 없음"}`}
                  >
                    {Number(d.slice(8))}
                  </span>
                </li>
              );
            })}
          </ol>
          <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
            {[
              ["업로드", `${s7.uploads}회`],
              ["조회", `${s7.views.toLocaleString("ko-KR")}회`],
              ["문의", `${s7.inquiries.toLocaleString("ko-KR")}건`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-bg py-3">
                <dt className="text-[12px] text-ink/50">{k}</dt>
                <dd className="mt-0.5 text-[18px] font-bold tabular-nums">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-auto pt-3 text-[12px] text-ink/45">
            7일 중 {s7.logged}일 기록 · 전환율{" "}
            {s7.rate === null ? "–" : `${(s7.rate * 100).toFixed(1)}%`}
          </p>
        </div>
      </section>

      {/* 오늘의 실행 미션 3가지 */}
      <section aria-labelledby="missions">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="missions" className="text-[18px] font-bold">
            오늘의 실행 미션 3가지
          </h2>
          <span className="text-[13px] font-semibold text-mint-strong">
            {doneCount} / {list.length} 완료
          </span>
        </div>
        <ol className="mt-4 grid gap-4 md:grid-cols-3">
          {list.map((m, i) => (
            <li
              key={m.key}
              className={`${card} flex flex-col gap-3 p-5 ${m.done ? "border-mint" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-mint-soft px-2.5 py-0.5 text-[12px] font-semibold text-mint-strong">
                  미션 {i + 1} · {m.tag}
                </span>
                {m.done && (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-mint text-[13px] font-bold text-white">
                    ✓
                  </span>
                )}
              </div>
              <h3
                className={`text-[17px] leading-snug font-bold ${m.done ? "text-ink/50 line-through" : ""}`}
              >
                {m.title}
              </h3>
              <p className="text-[14px] leading-relaxed text-ink/60">
                {m.body}
              </p>
              <Link
                href={m.href}
                className="mt-auto inline-flex h-11 items-center justify-center rounded-xl bg-navy px-4 text-[15px] font-semibold text-white hover:bg-slate-800"
              >
                {m.cta}
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
