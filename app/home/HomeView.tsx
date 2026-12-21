"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import CustomerCompass from "@/components/CustomerCompass";
import CompassAngleGuide from "@/components/CompassAngleGuide";
import MatrixPlanCard from "@/components/MatrixPlanCard";
import {
  DnaEncyclopediaLauncher,
  DnaTypeProfile,
} from "@/components/DnaEncyclopedia";
import FirstDayMission from "@/components/FirstDayMission";
import ReferralTeaser from "@/components/ReferralTeaser";
import { PreviewBanner } from "@/components/Paywall";
import { STORAGE_KEYS } from "@/lib/brand";
import { readSavedCompass, sectorInfoFor } from "@/lib/compass";
import { SAMPLE_BRAND, SAMPLE_COMPASS } from "@/lib/sample";
import { openPaywall, useEntitlement } from "@/lib/useEntitlement";
import { resolveCompassFromAnswers } from "@/lib/compass";
import { dnaTypeForAngle } from "@/lib/dna";
import type { CompassPoint } from "@/types";

// 홈 — 밀착마케터 첫 화면 (stitch HomeCompass)
// 이용권이 열려 있으면 내 저장 나침반(또는 최근 100점 진단)을,
// 잠겨 있으면 샘플 가게 '온기제과' 기준 맛보기 미리보기를 보여 줍니다.

function readRealCompass(): CompassPoint | null {
  const saved = readSavedCompass();
  if (saved) return saved;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.checkups);
    if (!raw) return null;
    const list = JSON.parse(raw) as {
      profile?: { industry?: string; inflowType?: string; strengthType?: string } | null;
      scores?: Record<string, number> | null;
    }[];
    if (!Array.isArray(list) || list.length === 0) return null;
    const last = list[0];
    if (!last?.profile) return null;
    return resolveCompassFromAnswers(
      {
        industry: last.profile.industry ?? "",
        inflowType: last.profile.inflowType ?? "",
        strengthType: last.profile.strengthType ?? "",
      },
      last.scores ?? null,
    );
  } catch {
    return null;
  }
}

export default function HomeView() {
  const ent = useEntitlement();
  const [real, setReal] = useState<CompassPoint | null>(null);
  const [checked, setChecked] = useState(false);
  const openedCoupon = useRef(false);

  // 로그인 직후 ?coupon=1 로 오면 쿠폰 입력 모달을 바로 열어 줍니다.
  useEffect(() => {
    if (ent.status !== "locked" || openedCoupon.current) return;
    try {
      if (new URLSearchParams(window.location.search).get("coupon") === "1") {
        openedCoupon.current = true;
        openPaywall("초대 쿠폰 코드를 입력하면 내 가게로 모든 기능이 열려요.");
      }
    } catch {
      // ignore
    }
  }, [ent.status]);

  useEffect(() => {
    if (ent.status !== "active") return;
    let alive = true;
    Promise.resolve().then(() => {
      if (!alive) return;
      setReal(readRealCompass());
      setChecked(true);
    });
    return () => {
      alive = false;
    };
  }, [ent.status]);

  const locked = ent.status === "locked";
  const isSample = locked || (ent.status === "active" && checked && !real);
  const point = locked ? SAMPLE_COMPASS : (real ?? SAMPLE_COMPASS);
  const sector = sectorInfoFor(point);
  const primaryChannel = point.primaryChannel ?? sector.primaryChannel;
  const secondChannel = point.channels?.[1] ?? sector.channels[1];
  const prescription = point.prescription ?? sector.prescription;
  const dnaType = dnaTypeForAngle(point.angle);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pt-6 pb-6">
      <header className="px-0.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[24px] leading-snug font-extrabold tracking-tight">
            내 마케팅 나침반
          </h1>
          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-ink/55">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
            {locked ? "맛보기" : ent.planLabel || "홈"}
          </span>
        </div>
        <p className="mt-1 text-[13px] text-ink/55">
          나 대신 고민하고, 내 가게에 맞게 굴러가는 마케팅 비서
        </p>
      </header>

      {locked && <PreviewBanner sampleName={SAMPLE_BRAND.name} />}

      <FirstDayMission />

      {/* 원형 밀착 나침반 카드 */}
      <section className="mil-card flex flex-col gap-3 p-5" aria-label="내 마케팅 나침반">
        <header className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[18px] leading-tight font-bold">밀착 나침반</h2>
            <p className="mt-0.5 text-[12px] text-ink/50">
              우리 가게 고객 접점 좌표 ·{" "}
              {locked ? `${SAMPLE_BRAND.name}(샘플)` : isSample ? "샘플 (진단 전)" : "내 가게"}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-mint-soft px-2.5 py-1 text-[11.5px] font-bold text-mint-strong tabular-nums">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
            {point.angle}° 내 위치
          </span>
        </header>

        <CustomerCompass point={point} highlightLabel={locked ? "샘플 위치" : "대표님 위치"} />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-[15px] text-mint-strong" aria-hidden>
              ◉
            </span>
            <p className="text-[13px] leading-snug text-ink">
              <span className="block text-[11.5px] font-bold text-mint-strong">
                🧬 비즈니스 DNA · {dnaType.emoji} {dnaType.name}
              </span>
              {sector.scope === "local" ? "동네 단골 중심의" : "온라인 확장 중심의"}{" "}
              <b>{sector.shortLabel}</b> 포지션
              {point.zoneLabel && (
                <span className="block text-[11.5px] font-semibold text-ink/50">
                  {point.zoneLabel}
                </span>
              )}
            </p>
          </div>
          <Link
            href="/checkup"
            className="shrink-0 text-[12px] font-bold text-mint-strong hover:underline"
          >
            재측정 →
          </Link>
        </div>
      </section>

      {/* 🧭 밀착 나침반 각도 해석 — 왜 이 각도인지 · 현재 위치 · 다음 방향 */}
      <CompassAngleGuide point={point} />

      {/* 각도별 맞춤 처방 카드 */}
      <section className="mil-card flex flex-col gap-2.5 p-5" aria-label="맞춤 처방">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint-strong">
            ✓ SEO · GEO · AEO 최적화 반영
          </span>
          <span className="text-[11px] font-semibold text-ink/40">
            비즈니스 DNA 좌표 · {point.angle}° {sector.shortLabel}
          </span>
        </div>
        <h2 className="text-[18px] leading-snug font-extrabold">
          지금 1순위 주력 채널:{" "}
          <span className="text-mint-strong">{primaryChannel}</span>
          <span className="ml-1.5 text-[13px] font-semibold text-ink/45">
            &amp; {secondChannel}
          </span>
        </h2>
        <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink/70">
          <b className="text-mint-strong">{dnaType.emoji} {dnaType.name}</b> · {dnaType.tagline}
          <span className="mt-0.5 block">1순위 채널 전략 · {dnaType.strategy}</span>
        </p>
        <details className="rounded-xl border border-line bg-white p-3.5">
          <summary className="cursor-pointer text-[13px] font-bold text-mint-strong">
            🧬 내 유형 자세히 보기 — 강점 · 주의점 · 추천 채널 · 핵심 액션
          </summary>
          <DnaTypeProfile type={dnaType} className="mt-3" />
        </details>
        <p className="text-[13.5px] leading-relaxed text-ink/65">{prescription}</p>
        <ul className="flex flex-col gap-1.5 rounded-xl border border-line bg-slate-50 px-3.5 py-3">
          {sector.checklist.map((c) => (
            <li key={c} className="flex gap-2 text-[13px] leading-snug text-ink/80">
              <span className="font-bold text-mint-strong">✓</span>
              {c}
            </li>
          ))}
        </ul>
        <div className="mt-1 flex flex-col gap-2 pt-1 sm:flex-row">
          {locked ? (
            <button
              type="button"
              onClick={() =>
                openPaywall(
                  "초대 쿠폰을 입력하면 내 가게 정보로 세팅 폼과 원고를 바로 만들 수 있어요.",
                )
              }
              className="flex h-12 flex-1 items-center justify-center rounded-xl bg-navy text-[15px] font-bold text-white shadow-sm transition active:scale-[0.99]"
            >
              바로 세팅하기 →
            </button>
          ) : (
            <Link
              href="/channel-kit"
              className="flex h-12 flex-1 items-center justify-center rounded-xl bg-navy text-[15px] font-bold text-white shadow-sm transition active:scale-[0.99]"
            >
              바로 세팅하기 →
            </Link>
          )}
          <Link
            href="/checkup"
            className="flex h-12 items-center justify-center rounded-xl border border-line bg-white px-4 text-[14px] font-semibold text-ink hover:bg-slate-50"
          >
            {locked ? "진단 맛보기" : "나침반 다시 찾기"}
          </Link>
        </div>
        <DnaEncyclopediaLauncher
          currentAngle={point.angle}
          className="mt-1 w-full"
        />
      </section>

      {/* 🗺️ 밀착 매트릭스 — 나침반으로 잡은 방향을 4대 채널 실행표로 */}
      <MatrixPlanCard angle={point.angle} />

      {/* 🎁 친구 초대 → AI 10회 즉시 리셋권 */}
      <ReferralTeaser />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { href: "/checkup", label: "100점 정밀 진단", desc: "유입·신뢰·전환 점수", emoji: "📊" },
          { href: "/channel-kit", label: "4대 채널 세팅", desc: "복붙 박스 + 위치 가이드", emoji: "🎯" },
          { href: "/photo", label: "200종 카드뉴스", desc: "사진 1장 → 원고·카드", emoji: "🖼️" },
          { href: "/chat", label: "밀착코치", desc: "가게 기록 기반 질문", emoji: "💬" },
        ].map((q) => (
          <Link
            key={q.href}
            href={q.href}
            className="mil-card flex flex-col gap-1 p-3.5 transition hover:border-navy/30"
          >
            <span className="text-[20px] leading-none" aria-hidden>
              {q.emoji}
            </span>
            <span className="text-[13.5px] leading-snug font-bold">{q.label}</span>
            <span className="text-[11.5px] leading-snug text-ink/50">{q.desc}</span>
          </Link>
        ))}
      </div>

      {isSample && !locked && (
        <p className="text-center text-[12px] text-ink/45">
          아직 진단 기록이 없어 샘플({SAMPLE_BRAND.name})로 보여드려요.{" "}
          <Link href="/checkup" className="font-bold text-mint-strong underline">
            100점 진단
          </Link>
          을 하면 내 가게 각도로 바뀝니다.
        </p>
      )}
    </div>
  );
}
