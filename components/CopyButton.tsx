"use client";

import { useEffect, useState } from "react";
import { copyText } from "@/lib/clipboard";
import { openPaywall } from "@/lib/useEntitlement";

// [복사] 버튼. 서버가 준 글을 그대로 복사합니다(다듬지 않음).
// locked=true(맛보기)이면 복사하지 않고 30일 무료 쿠폰 모달을 엽니다.
export default function CopyButton({
  text,
  label,
  block = false,
  locked = false,
  className = "",
}: {
  text: string;
  /** 화면 읽기용 이름 (예: "인스타그램 소개글") */
  label: string;
  /** 가로로 꽉 차는 큰 버튼 */
  block?: boolean;
  /** 맛보기 잠금: 복사 대신 쿠폰 안내 */
  locked?: boolean;
  className?: string;
}) {
  const [result, setResult] = useState<"idle" | "done" | "fail">("idle");

  useEffect(() => {
    if (result === "idle") return;
    const t = setTimeout(() => setResult("idle"), 2000);
    return () => clearTimeout(t);
  }, [result]);

  return (
    <span
      className={`inline-flex flex-col ${block ? "w-full" : ""} ${className}`}
    >
      <button
        type="button"
        onClick={async () => {
          if (locked) {
            openPaywall("복사는 30일 무료 쿠폰을 받은 계정(또는 유료 구독자)만 쓸 수 있어요.");
            return;
          }
          setResult((await copyText(text)) ? "done" : "fail");
        }}
        aria-label={`${label} 복사`}
        disabled={!text}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-semibold shadow-sm disabled:opacity-40 ${
          result === "done"
            ? "border-mint bg-mint-soft text-mint-strong"
            : "border-line bg-white text-ink hover:bg-bg"
        } ${block ? "h-11 w-full text-[15px]" : "h-8 px-3 text-[13px]"}`}
      >
        {locked ? "🔒 " : ""}
        {result === "done" ? "복사했어요" : "복사"}
      </button>
      {result === "fail" && (
        <span role="status" className="mt-1 text-[12px] text-red-700">
          복사가 안 됐어요. 글을 길게 눌러 복사해 주세요.
        </span>
      )}
    </span>
  );
}
