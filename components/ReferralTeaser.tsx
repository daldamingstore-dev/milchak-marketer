"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  EMPTY_REFERRAL_SUMMARY,
  REFERRAL_CACHE_KEY,
  type ReferralSummary,
} from "@/lib/referralShared";
import { authHeader } from "@/lib/supabase/client";

// 홈 화면용 추천인 배너 — 내 추천인 코드 · 보유 리셋권 장수 미리보기 → /referral
// 네트워크가 느리거나 015 SQL 전이어도 기기에 저장된 마지막 상태로 안전하게 보여 줍니다.

export default function ReferralTeaser() {
  const [sum, setSum] = useState<ReferralSummary | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      await Promise.resolve();
      try {
        const raw = localStorage.getItem(REFERRAL_CACHE_KEY);
        if (raw && alive) {
          const cached = JSON.parse(raw) as Partial<ReferralSummary>;
          if (cached && typeof cached === "object") {
            setSum({ ...EMPTY_REFERRAL_SUMMARY, ...cached });
          }
        }
      } catch {
        // 저장된 값이 없거나 깨졌으면 그냥 새로 받아옵니다
      }
      try {
        const res = await fetch("/api/referral", {
          headers: await authHeader(),
          cache: "no-store",
        });
        const d = (await res.json()) as Partial<ReferralSummary>;
        if (!alive || !d || typeof d !== "object") return;
        const next = { ...EMPTY_REFERRAL_SUMMARY, ...d };
        setSum(next);
        try {
          localStorage.setItem(REFERRAL_CACHE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      } catch {
        // 기기에 있는 마지막 상태 유지
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <Link
      href="/referral"
      className="mil-card flex items-center gap-3 p-4 transition hover:border-mint"
      aria-label="친구 초대하고 AI 10회 리셋권 받기"
    >
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-mint-soft text-[21px]"
        aria-hidden
      >
        🎁
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] leading-snug font-extrabold text-ink">
          친구 1명 초대할 때마다 AI 10회 즉시 리셋권 +1장
        </span>
        <span className="mt-0.5 block text-[12px] leading-snug text-ink/55">
          {sum?.code ? (
            <>
              내 추천인 코드{" "}
              <b className="font-mono tracking-wide text-mint-strong">{sum.code}</b>
              {" · "}
            </>
          ) : null}
          {sum && !sum.dbReady
            ? "추천인 시스템 준비 중"
            : sum
              ? `보유 리셋권 ${sum.tokenAvailable}장 · 초대한 친구 ${sum.referredCount}명`
              : "내 코드 확인하고 카톡으로 초대장 보내기"}
        </span>
      </span>
      <span className="shrink-0 rounded-xl bg-navy px-3 py-2 text-[12px] font-bold whitespace-nowrap text-white">
        초대하기 →
      </span>
    </Link>
  );
}
