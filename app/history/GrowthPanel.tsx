"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AREA_LABELS } from "@/lib/bottleneck";
import { STORAGE_KEYS } from "@/lib/brand";
import { authHeader } from "@/lib/supabase/client";
import { loadSnapshot, type DiagnosisSnapshot } from "@/lib/lastDiagnosis";
import {
  addDays,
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
const REDIAGNOSE_DAYS = 7;

/** 이번 주 월요일(서울 날짜) */
function weekStart(today: string): string {
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  return addDays(today, -((dow + 6) % 7));
}

function readChecks(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.missions);
    const v = raw ? (JSON.parse(raw) as unknown) : null;
    return v && typeof v === "object" ? (v as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

/** 마지막 진단일(DB). 못 읽으면 null → 배너를 띄우지 않습니다. */
async function lastDiagnosisAt(): Promise<string | null> {
  try {
    const res = await fetch("/api/diagnosis/latest", {
      headers: await authHeader(),
      cache: "no-store",
    });
    const d = (await res.json()) as {
      ok?: boolean;
      diagnosis?: { at?: string } | null;
    };
    return d.ok && d.diagnosis?.at ? d.diagnosis.at : null;
  } catch {
    return null;
  }
}

function weekMissions(
  data: TrackerData,
  start: string,
  snap: DiagnosisSnapshot | null,
) {
  const days = Array.from({ length: 7 }, (_, i) => data[addDays(start, i)]);
  const uploads = days.filter((d) => d?.uploaded).length;
  const logged = days.filter(
    (d) => d && (d.views != null || d.inquiries != null),
  ).length;
  const second = snap?.matrix?.channels[1]?.channel;
  return [
    {
      key: "w-upload",
      title: `글 3번 올리기 (${uploads}/3)`,
      auto: uploads >= 3,
      href: "/studio",
    },
    {
      key: "w-log",
      title: `숫자 3일 이상 기록하기 (${logged}/3)`,
      auto: logged >= 3,
      href: "/tracker",
    },
    {
      key: "w-card",
      title: "카드뉴스 1세트 만들어 올리기",
      auto: false,
      href: "/studio",
    },
    {
      key: "w-reply",
      title: "리뷰·댓글·문의에 모두 답하기",
      auto: false,
      href: "/studio",
    },
    ...(second
      ? [
          {
            key: "w-second",
            title: `2순위 채널(${second})에 1번 올리기`,
            auto: false,
            href: "/studio",
          },
        ]
      : []),
  ];
}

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
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  // 마지막 진단 뒤 지난 날 수
  const [age, setAge] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => {
      if (alive) setData(readLocal());
    });
    syncFromDb().then((r) => {
      if (alive) setData(r.data);
    });
    Promise.resolve().then(() => {
      if (alive) setChecks(readChecks());
    });
    lastDiagnosisAt().then((at) => {
      const t = at ? Date.parse(at) : NaN;
      if (alive && !Number.isNaN(t))
        setAge(Math.floor((Date.now() - t) / 86_400_000));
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
  const b = snap?.bottleneck ?? null;
  const list = missions(snap, data[today]);
  const start = weekStart(today);
  const week = weekMissions(data, start, snap);

  function toggle(key: string) {
    const next = { ...checks, [key]: !checks[key] };
    setChecks(next);
    try {
      localStorage.setItem(STORAGE_KEYS.missions, JSON.stringify(next));
    } catch {
      // 저장 공간이 없어도 화면은 그대로
    }
  }

  const groups = [
    {
      id: "today",
      title: "오늘 미션",
      items: list.map((m) => ({
        key: `${today}:${m.key}`,
        title: m.title,
        body: m.body,
        auto: m.done,
        href: m.href,
        cta: m.cta,
      })),
    },
    {
      id: "week",
      title: "이번 주 미션",
      items: week.map((m) => ({
        ...m,
        key: `${start}:${m.key}`,
        body: "",
        cta: "바로 가기",
      })),
    },
  ];

  return (
    <>
      {age !== null && age >= REDIAGNOSE_DAYS && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-navy px-5 py-4 text-white"
        >
          <p className="text-[15px] font-semibold">
            이번 주 재진단 & 새 글감 받을 차례예요
            <span className="ml-2 text-[13px] font-normal text-white/70">
              마지막 진단 {age}일 전
            </span>
          </p>
          <Link
            href="/interview"
            className="inline-flex h-10 items-center rounded-xl bg-mint px-4 text-[14px] font-bold text-white"
          >
            재진단하기
          </Link>
        </div>
      )}
      <section>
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
      </section>

      {/* 오늘·이번 주 미션 체크리스트 */}
      <section
        aria-label="미션"
        className="grid items-start gap-4 md:grid-cols-2"
      >
        {groups.map((g) => {
          const done = g.items.filter((m) => m.auto || checks[m.key]).length;
          return (
            <div key={g.id} className={`${card} p-5`}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-[17px] font-bold">{g.title}</h2>
                <span className="text-[13px] font-semibold text-mint-strong">
                  {done} / {g.items.length} 완료
                </span>
              </div>
              <ul className="mt-3 flex flex-col divide-y divide-line">
                {g.items.map((m) => {
                  const on = m.auto || !!checks[m.key];
                  return (
                    <li key={m.key} className="flex items-start gap-3 py-3">
                      <input
                        type="checkbox"
                        id={m.key}
                        checked={on}
                        disabled={m.auto}
                        onChange={() => toggle(m.key)}
                        className="mt-0.5 h-5 w-5 shrink-0 accent-[#10b981]"
                      />
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor={m.key}
                          className={`block text-[15px] leading-snug font-semibold ${on ? "text-ink/45 line-through" : ""}`}
                        >
                          {m.title}
                        </label>
                        {m.body && (
                          <p className="mt-0.5 text-[13px] leading-relaxed text-ink/55">
                            {m.body}
                          </p>
                        )}
                      </div>
                      <Link
                        href={m.href}
                        className="shrink-0 text-[13px] font-semibold text-navy underline"
                      >
                        {m.cta}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>
    </>
  );
}
