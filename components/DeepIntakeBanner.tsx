"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readStores } from "@/lib/stores";
import { hasDeepIntake, subscribeDeepIntakeChange } from "@/lib/deepIntake";

// 7일 체험 · 신규 로그인 직후 홈 상단 1줄 안내 카드 (2027-01-01)
// - 심층 질문지(23문항)를 아직 제출하지 않았을 때만 보입니다.
// - 제출하면 바로 사라지고, 기억 카드 안의 '심층 질문지 수정하기'로 이어집니다.

export default function DeepIntakeBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (!alive) return;
      setShow(!hasDeepIntake(readStores().activeStoreId));
    };
    Promise.resolve().then(load);
    const off = subscribeDeepIntakeChange(load);
    return () => {
      alive = false;
      off();
    };
  }, []);

  if (!show) return null;

  return (
    <Link
      href="/deep-intake"
      aria-label="심층 질문지 23문항 채우고 내 가게 기억 카드 완성하기"
      className="flex min-h-[52px] items-center gap-2.5 rounded-2xl border border-[#F2A6BE] px-3 py-2.5 shadow-[0_10px_24px_-18px_rgba(255,102,181,0.75)] transition active:scale-[0.99]"
      style={{ background: "linear-gradient(100deg, #FDE4EF 0%, #FFF2F7 62%, #FBF4EE 100%)" }}
    >
      <span
        aria-hidden
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[15px] shadow-[0_2px_6px_-3px_rgba(36,18,54,0.28)]"
      >
        📋
      </span>
      <span className="min-w-0 flex-1 text-[12.5px] leading-[1.35] font-extrabold tracking-[-0.02em] text-[#8E2456] break-keep">
        3분 심층 질문지 채우고{" "}
        <span className="whitespace-nowrap">
          내 가게 기억 카드 완성하기{" "}
          <span aria-hidden className="font-extrabold">
            →
          </span>
        </span>
      </span>
    </Link>
  );
}
