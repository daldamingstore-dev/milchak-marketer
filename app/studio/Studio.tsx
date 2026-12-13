"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WeeklySection } from "@/app/result/ResultSections";
import { loadSnapshot, type DiagnosisSnapshot } from "@/lib/lastDiagnosis";
import BrandCardMaker from "./BrandCardMaker";

// 콘텐츠 스튜디오: 최근 진단의 이번 주 글감(채널 탭)과 브랜드 카드 제작기.

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";

type State =
  | { status: "loading" }
  | { status: "none" }
  | { status: "ready"; snap: DiagnosisSnapshot };

export default function Studio() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    loadSnapshot().then((snap) => {
      if (!alive) return;
      setState(
        snap && snap.weekly.length > 0
          ? { status: "ready", snap }
          : { status: "none" },
      );
    });
    return () => {
      alive = false;
    };
  }, []);

  if (state.status === "loading") {
    return <p className={`${card} text-ink/60`}>최근 진단을 불러오는 중…</p>;
  }
  if (state.status === "none") {
    return (
      <div className={`${card} text-[16px] leading-relaxed text-ink/75`}>
        아직 글감이 없어요. 진단을 받으면 이번 주 글감 3개가 이곳에 채워져요.
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/result"
            className="inline-flex h-11 items-center rounded-xl bg-navy px-4 text-[15px] font-semibold text-white"
          >
            진단 리포트 보기
          </Link>
          <Link
            href="/interview"
            className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-4 text-[15px] font-semibold"
          >
            새 진단하기
          </Link>
        </div>
      </div>
    );
  }

  const { snap } = state;
  return (
    <div className="flex flex-col gap-5">
      {snap.matrix && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white px-5 py-3 text-[14px] shadow-sm">
          <span className="font-semibold text-ink/60">우리 가게 채널 순서</span>
          {snap.matrix.channels.map((c) => (
            <span
              key={c.rank}
              className="rounded-full bg-mint-soft px-2.5 py-0.5 font-semibold text-mint-strong"
            >
              {c.rank}순위 {c.channel}
            </span>
          ))}
          <span className="text-ink/45">({snap.matrix.label})</span>
        </div>
      )}
      <WeeklySection
        topics={snap.weekly}
        example={snap.weeklyExample}
        className={card}
      />
      <BrandCardMaker
        brandName={snap.brandName || "우리 가게"}
        place={snap.place}
        statement={snap.statement}
        topics={snap.weekly.map((t) => t.title)}
        className={card}
      />
      <p className="text-[13px] text-ink/50">
        {snap.source === "db" ? "저장된 최근 진단 기준이에요. " : ""}AI
        초안입니다. 대표가 확인한 뒤 사용하세요.
      </p>
    </div>
  );
}
