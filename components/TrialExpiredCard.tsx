"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { hasDeepIntake } from "@/lib/deepIntake";
import { totalMetricsCount } from "@/lib/metrics";
import { readStores } from "@/lib/stores";
import { totalMemoryLines } from "@/lib/storeMemory";

// 7일 무료 체험(또는 유료 이용권)이 끝난 계정 전용 안내 카드.
// 신규 잠금 화면('초대 쿠폰으로 체험 시작하기')과 달리, 다시 체험할 수 없으므로
// "7일 무료 체험이 끝났어요 · 이어서 계속 쓰시려면 요금제를 선택해 주세요" 와
// 그동안 이 기기에 쌓인 기록(기억 카드 · 심층 질문지 · 매장 · 캡처 수치)이 그대로 남아 있음을 알려 줍니다.
// - variant "panel": PaywallGate 잠금 화면 자리
// - variant "modal": PaywallHost 모달 안쪽

export interface TrialExpiredCardProps {
  variant?: "panel" | "modal";
  /** 끝난 이용권 종류 (coupon = 7일 무료 체험) */
  expiredPlan?: string | null;
}

interface SavedStats {
  memories: number;
  metrics: number;
  stores: number;
  intakeDone: boolean;
}

function readSavedStats(): SavedStats | null {
  try {
    return {
      memories: totalMemoryLines(),
      metrics: totalMetricsCount(),
      stores: readStores().stores.length,
      intakeDone: hasDeepIntake(),
    };
  } catch {
    return null;
  }
}

export default function TrialExpiredCard({
  variant = "panel",
  expiredPlan = "coupon",
}: TrialExpiredCardProps) {
  const [stats, setStats] = useState<SavedStats | null>(null);

  // localStorage 는 브라우저에서만 읽을 수 있어 화면이 뜬 뒤에 셉니다(서버·클라이언트 글자 차이 방지).
  useEffect(() => {
    const timer = setTimeout(() => setStats(readSavedStats()), 0);
    return () => clearTimeout(timer);
  }, []);

  const isTrial = !expiredPlan || expiredPlan === "coupon";
  const title = isTrial ? "7일 무료 체험이 끝났어요" : "이용 기간이 끝났어요";
  const desc = isTrial
    ? "이어서 계속 쓰시려면 요금제를 선택해 주세요."
    : "이어서 계속 쓰시려면 요금제를 다시 선택해 주세요.";

  const rows: { label: string; value: string }[] = [
    { label: "내 가게 기억 카드", value: stats ? `${stats.memories}줄` : "저장됨" },
    { label: "심층 질문지 23문항", value: stats ? (stats.intakeDone ? "제출 완료" : "작성 내용") : "저장됨" },
    { label: "매장", value: stats ? `${stats.stores}곳` : "저장됨" },
    { label: "캡처 수치 기록", value: stats ? `${stats.metrics}건` : "저장됨" },
  ];

  const body = (
    <>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint-strong">
        <span className="h-1.5 w-1.5 rounded-full bg-mint-strong" aria-hidden />
        {isTrial ? "7일 무료 체험 종료" : "이용 기간 종료"}
      </span>
      <h2 className="mt-3 text-[20px] leading-snug font-bold text-ink">{title}</h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-ink/65">{desc}</p>

      <div className="mt-4 w-full rounded-2xl border border-line bg-slate-50 px-4 py-3 text-left">
        <p className="text-[13px] font-bold text-ink">그동안 저장한 기록은 그대로 남아 있어요</p>
        <ul className="mt-2 flex flex-col gap-1">
          {rows.map((r) => (
            <li
              key={r.label}
              className="flex items-center justify-between gap-3 text-[12.5px] leading-snug"
            >
              <span className="text-ink/60">{r.label}</span>
              <span className="shrink-0 font-semibold text-ink tabular-nums">{r.value}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11.5px] leading-relaxed text-ink/50">
          요금제를 열면 이 기록 그대로 이어서 씁니다. 폰과 PC도 같은 기록으로 이어져요.
        </p>
      </div>

      <Link
        href="/pricing"
        className="mt-4 flex h-12 w-full items-center justify-center rounded-xl bg-navy px-4 text-[15px] font-bold text-white shadow-sm transition active:scale-[0.98]"
      >
        요금제 선택하고 이어서 쓰기 →
      </Link>
      <p className="mt-2 text-[11.5px] leading-relaxed text-ink/45">
        {isTrial
          ? "7일 무료 체험은 계정당 1회예요. 요금제는 라이트 월 29,000원 · 프로 월 59,000원 · VIP 올인원 월 129,000원부터 있어요."
          : "요금제는 라이트 월 29,000원 · 프로 월 59,000원 · VIP 올인원 월 129,000원이 있어요."}
      </p>
    </>
  );

  if (variant === "modal") {
    return (
      <div className="flex flex-col items-start rounded-2xl border border-line bg-white px-4 py-4">
        {body}
      </div>
    );
  }

  return (
    <section className="mil-card mx-auto mt-6 flex w-full max-w-lg flex-col items-center px-5 py-8 text-center">
      {body}
    </section>
  );
}
