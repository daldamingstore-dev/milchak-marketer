"use client";

import { StartCta, SubscribeButton } from "@/components/landing/LandingClient";
import CouponSourceGuide, { INSTA_COUPON_CODE } from "@/components/CouponSourceGuide";
import TrialPreviewBox from "@/components/TrialPreviewBox";
import {
  AREA_LABEL,
  BOTTLENECK_TYPES,
  CHECKUP_QUESTION_MAP,
  CHECKUP_SECTIONS,
  weakestAreaOf,
} from "@/lib/checkup";
import { resolveCompassFromAnswers } from "@/lib/compass";
import { trackFunnel } from "@/lib/funnel";
import { dnaTypeForAngle } from "@/lib/dna";
import type { CheckupRecord } from "@/types";

// 진단 결과 — 갈고리 ② (호기심 훅) · 2027-01-01 시안 02_result_lock_hook_390
// 비회원(!auth) 또는 미구독 회원에게만 보이는 결과 화면입니다.
// 종합 점수 도넛 · 병목 유형 칩 · 내 비즈니스 DNA 유형 · 영역별 점수(가장 약한 곳 표시)
// · 가장 아픈 약점 #1 은 바로 공개하고, 맞춤 처방전·4주 실행표는 잠근 뒤
// 초대 쿠폰(INSTA-E5XYCJ)으로 7일 무료로 열도록 안내합니다.
// 로그인 + 활성 이용권 회원은 기존 전체 결과(RecordDetail · Before/After)를 그대로 봅니다.

const GRAD_BRAND = "linear-gradient(100deg, #FF66B5 0%, #F2A6BE 52%, #E8B89A 100%)";
const GRAD_PLUM =
  "radial-gradient(120% 95% at 88% 0%, rgba(242,166,190,0.28) 0%, rgba(242,166,190,0) 62%), linear-gradient(158deg, #1A0C25 0%, #241236 56%, #2F1842 100%)";

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[13px] w-[13px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function LockedRow({ blur, title }: { blur: string; title: string }) {
  return (
    <div className="relative flex h-[54px] items-center overflow-hidden rounded-2xl border border-[#F0DDE6] bg-[linear-gradient(100deg,#FBF5F8_0%,#F7EBF1_100%)]">
      <p
        aria-hidden
        className="absolute inset-x-[18px] top-1/2 -translate-y-1/2 overflow-hidden text-[12.5px] font-bold tracking-[-0.01em] whitespace-nowrap text-[#7E4E70] opacity-70 blur-[3.6px] select-none"
      >
        {blur}
      </p>
      <span
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 58% 120% at 50% 50%, rgba(255,255,255,0.78) 0%, rgba(255,255,255,0) 100%)",
        }}
      />
      <div className="relative z-[2] flex w-full items-center justify-center gap-2">
        <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-white text-[#B42A6C] shadow-[0_3px_10px_-4px_rgba(36,18,54,0.28)]">
          <LockIcon />
        </span>
        <span className="text-[13.5px] leading-none font-extrabold tracking-[-0.02em] text-[#3A2748]">
          {title}
        </span>
      </div>
    </div>
  );
}

export default function CheckupHookResult({ record }: { record: CheckupRecord }) {
  const info = BOTTLENECK_TYPES[record.type];
  const lowQ = CHECKUP_QUESTION_MAP[record.lowest];
  const lowTitle = lowQ.title.replace(/^Q\d+\.\s*/, "");
  const lowScore = record.scores[record.lowest];
  const weakArea = weakestAreaOf(record.areas);
  const compass = resolveCompassFromAnswers(record.profile, record.scores);
  const dnaType = dnaTypeForAngle(compass.angle);
  const primary = compass.primaryChannel ?? compass.channels[0];
  const second = compass.channels[1] ?? compass.channels[0];
  const total = Math.max(0, Math.min(100, record.total));
  const r = 60;
  const c = 2 * Math.PI * r;
  const arc = Math.max(c * 0.02, (total / 100) * c);

  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col pb-4">
      {/* 종합 점수 도넛 */}
      <section aria-label="종합 점수" className="flex flex-col items-center pt-1.5">
        <p className="text-[12.5px] leading-[1.2] font-bold tracking-[0.03em] text-[#7A6787]">
          종합 점수
        </p>
        <div className="relative mt-1.5 h-[152px] w-[152px]">
          <svg viewBox="0 0 148 148" fill="none" className="block h-full w-full" aria-hidden>
            <defs>
              <linearGradient
                id="hook-donut-grad"
                x1="20"
                y1="20"
                x2="130"
                y2="130"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0" stopColor="#FF66B5" />
                <stop offset="0.55" stopColor="#F2A6BE" />
                <stop offset="1" stopColor="#E8B89A" />
              </linearGradient>
            </defs>
            <circle cx="74" cy="74" r={r} stroke="#F3E6EC" strokeWidth="12" />
            <circle
              cx="74"
              cy="74"
              r={r}
              stroke="url(#hook-donut-grad)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${arc} ${c}`}
              transform="rotate(-90 74 74)"
            />
            <circle cx="74" cy="74" r="47" stroke="#F7ECF0" strokeWidth="1" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-0.5">
            <span className="text-[42px] leading-none font-extrabold tracking-[-0.045em] text-ink tabular-nums">
              {total}
              <span className="ml-px text-[20px] font-extrabold tracking-[-0.02em]">점</span>
            </span>
            <span className="mt-0.5 text-[11.5px] leading-none font-semibold text-[#7A6787]">
              / 100점
            </span>
          </div>
        </div>

        {/* 병목 유형 칩 */}
        <span className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-full border border-[#F6C7DB] bg-[#FDE7F0] px-3.5 text-[13.5px] leading-none font-extrabold tracking-[-0.015em] text-[#AE2968]">
          <i aria-hidden className="block h-1.5 w-1.5 rounded-full bg-[#FF66B5]" />
          {info.label}
        </span>

        {/* 내 비즈니스 DNA 유형 (계산된 실제 값) */}
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#F1E3EA] bg-white px-3.5 py-1.5 text-[12.5px] leading-none text-ink shadow-[0_4px_14px_-10px_rgba(36,18,54,0.22)]">
          <span aria-hidden>🧬</span>
          <span className="font-semibold text-[#7A6787]">내 비즈니스 DNA</span>
          <span className="font-extrabold tracking-[-0.02em]">
            {dnaType.emoji} {dnaType.name}
          </span>
        </p>

        <p className="mt-2 text-[12px] leading-[1.2] font-medium tracking-[-0.01em] text-[#7A6787]">
          가장 약한 {AREA_LABEL[weakArea]}부터 고치면 빨라요
        </p>
      </section>

      {/* 영역별 점수 바 (가장 약한 영역 표시) */}
      <section
        aria-label="영역별 점수"
        className="mt-3.5 flex flex-col gap-2.5 rounded-[22px] border border-[#F1E3EA] bg-white px-4 py-4 shadow-[0_10px_28px_-20px_rgba(36,18,54,0.35),0_1px_2px_rgba(36,18,54,0.04)]"
      >
        {CHECKUP_SECTIONS.map((s) => {
          const v = record.areas[s.area];
          const pct = Math.max(0, Math.min(100, Math.round((v / s.max) * 100)));
          const low = s.area === weakArea;
          return (
            <div
              key={s.area}
              className="grid grid-cols-[32px_58px_1fr_26px] items-center gap-x-2"
            >
              <span className="text-[13px] leading-none font-bold tracking-[-0.02em] text-[#43304F]">
                {s.label}
              </span>
              {low ? (
                <span className="inline-flex h-[18px] items-center justify-self-start rounded-md bg-[#FDE9F1] px-1.5 text-[10px] leading-none font-bold tracking-[-0.01em] whitespace-nowrap text-[#C0317A]">
                  가장 약해요
                </span>
              ) : (
                <span aria-hidden />
              )}
              <div
                className="h-[9px] overflow-hidden rounded-full bg-[#F5E9EF]"
                role="meter"
                aria-label={`${s.label} 점수`}
                aria-valuemin={0}
                aria-valuemax={s.max}
                aria-valuenow={v}
              >
                <span
                  className="block h-[9px] rounded-full"
                  style={{ width: `${pct}%`, background: GRAD_BRAND }}
                />
              </div>
              <span
                className={`text-right text-[13px] leading-none font-extrabold tabular-nums ${
                  low ? "text-[#C0317A]" : "text-ink"
                }`}
              >
                {v}
              </span>
            </div>
          );
        })}
      </section>

      {/* 가장 아픈 약점 #1 — 바로 공개 */}
      <section
        aria-label="가장 아픈 약점"
        className="relative mt-3 overflow-hidden rounded-[20px] border border-[#F1E3EA] bg-white py-[15px] pr-[15px] pl-[19px] shadow-[0_10px_28px_-20px_rgba(36,18,54,0.35),0_1px_2px_rgba(36,18,54,0.04)]"
      >
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-1"
          style={{ background: "linear-gradient(180deg, #FF66B5 0%, #F2A6BE 55%, #E8B89A 100%)" }}
        />
        <span className="inline-flex h-[22px] items-center rounded-[7px] bg-[#FDE7F0] px-2 text-[11px] leading-none font-extrabold tracking-normal text-[#A82A66]">
          가장 아픈 약점 #1
        </span>
        <p className="mt-2 text-[15.5px] leading-[1.42] font-extrabold tracking-[-0.025em] text-ink">
          “{lowTitle}”
          <span className="ml-1.5 text-[12px] font-bold tracking-normal text-[#C0317A] tabular-nums">
            {lowScore}점
          </span>
        </p>
        <p className="mt-[5px] text-[12px] leading-[1.45] font-medium tracking-[-0.01em] text-[#5E4B6B]">
          {lowQ.improve}
        </p>
      </section>

      {/* 잠금 영역 (갈고리 ②) */}
      <section aria-label="잠긴 결과" className="mt-3 flex flex-col gap-[9px]">
        <LockedRow blur={lowQ.improve} title="맞춤 처방전 3가지" />
        <LockedRow
          blur={`1주차 ${primary} 정리 → 2주차 ${second} 소식 → 3주차 후기·사례 → 4주차 재진단`}
          title="내 6대 채널 4주 실행표"
        />
      </section>

      {/* 하단 전환 카드 — 초대 쿠폰 7일 무료로 열고 다 보기 */}
      <section
        aria-label="7일 무료로 열기"
        className="mt-3.5 flex flex-col items-center overflow-hidden rounded-3xl border border-[#E8B89A]/30 px-4 pt-[18px] pb-4 shadow-[0_18px_34px_-18px_rgba(36,18,54,0.55)]"
        style={{ background: GRAD_PLUM }}
      >
        {/* 왜 눌러야 하는지(7일 동안 열리는 것) 7단계 미리보기 (2027-01-01 7단계 확장) */}
        <TrialPreviewBox className="mb-3 w-full" />
        <StartCta
          coupon={INSTA_COUPON_CODE}
          onClick={() => trackFunnel("coupon_click", { path: "/checkup" })}
          className="mil-grad-brand inline-flex h-14 w-full items-center justify-center gap-1 rounded-[18px] px-3 text-[15px] font-extrabold tracking-[-0.03em] whitespace-nowrap text-[#2B0A1B] shadow-[0_12px_24px_-10px_rgba(255,102,181,0.55),inset_0_1px_0_rgba(255,255,255,0.45)] transition active:scale-[0.99]"
        >
          7일 무료 열고 다 보기 <span aria-hidden>→</span>
        </StartCta>
        {/* 쿠폰 번호 · 원클릭 복사 박스 — 인스타 DM에서 받은 7일 무료 쿠폰임을 알립니다 (2027-01-01) */}
        <CouponSourceGuide className="mt-2.5 w-full" />
        <p className="mt-2.5 text-center text-[12px] leading-[1.2] font-medium tracking-[-0.005em] text-[#F6DCE7]">
          카드 등록 0원 · 자동결제 없음
        </p>
        <SubscribeButton
          plan="pro"
          className="mt-2 text-[12.5px] leading-[1.2] font-bold tracking-[-0.01em] text-[#F2A6BE] underline decoration-[#F2A6BE]/55 underline-offset-[3px] hover:text-white"
        >
          바로 구독하기
        </SubscribeButton>
      </section>
    </div>
  );
}
