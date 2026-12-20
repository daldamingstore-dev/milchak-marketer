"use client";

import Link from "next/link";
import { useEntitlement } from "@/lib/useEntitlement";

// 7일 체험 첫날 미션 배지
// 홈(/home)·대시보드(/history) 상단에 붙는 "오늘 1순위 미션" 가이드 카드.
// 7일 무료 체험(쿠폰) 첫날에는 '플레이스·당근 1칸만 고쳐서 바로 조회수 올리기'를 보여 줍니다.

export const FIRST_DAY_MISSION =
  "오늘 1순위 미션: 플레이스·당근 1칸만 고쳐서 바로 조회수 올리기";

export default function FirstDayMission({
  className = "",
  preview = false,
}: {
  className?: string;
  /** 맛보기·로컬 확인용: 이용권 상태와 상관없이 7일 체험 첫날 미션으로 보여 줍니다 */
  preview?: boolean;
}) {
  const ent = useEntitlement();
  if (!preview && ent.status !== "active") return null;
  const trial = preview || ent.plan === "coupon";
  return (
    <section
      aria-label="오늘 1순위 미션"
      className={`flex flex-col gap-2 rounded-2xl border border-mint/50 bg-mint-soft px-4 py-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold text-mint-strong">
          <span className="rounded-full bg-navy px-2 py-0.5 text-[10.5px] font-bold text-mint">
            {trial ? "7일 체험 첫날 미션" : "오늘의 미션"}
          </span>
          <span>5분이면 끝나요</span>
        </p>
        <p className="mt-1 text-[15px] leading-snug font-extrabold text-ink sm:text-[16px]">
          {FIRST_DAY_MISSION}
        </p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-ink/60">
          1순위 채널의 소개글·키워드 1칸만 고치고 오늘 기록에 남기면, 내일 다시 조회수 변화를
          숫자로 보여 드려요.
        </p>
      </div>
      <Link
        href="/channel-kit"
        className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-navy px-4 text-[13px] font-bold text-white shadow-sm hover:bg-slate-800"
      >
        1칸 고치러 가기 →
      </Link>
    </section>
  );
}
