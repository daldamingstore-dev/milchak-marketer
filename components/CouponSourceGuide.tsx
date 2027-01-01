"use client";

// 무료 진단 결과 전환 카드 — 7일 무료 쿠폰 버튼 바로 아래에 붙는 쿠폰 번호 · 원클릭 복사 박스 (2027-01-01)
// 버튼에는 쿠폰명을 쓰지 않고(짧고 담백한 CTA), 인스타 DM에서 받은 쿠폰임을 이 박스에서 알립니다.
// 버튼을 누르면 이 코드가 가입·쿠폰 입력 화면에 자동으로 채워집니다(복사·붙여넣기 없음).
// 혹시 코드를 직접 입력해야 할 때를 위해 [복사] 버튼으로 클립보드에 바로 담아 드립니다.

import { useEffect, useRef, useState } from "react";
import { trackFunnel } from "@/lib/funnel";

export const INSTA_COUPON_CODE = "INSTA-E5XYCJ";

export default function CouponSourceGuide({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const codeRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    // 쿠폰 복사 클릭은 전환 퍼널에 남깁니다(개인정보 0건 · 실패해도 화면 영향 0).
    trackFunnel("coupon_click");
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(INSTA_COUPON_CODE);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      // 클립보드 API가 막힌 브라우저(구형 웹뷰 등)용 폴백
      try {
        const ta = document.createElement("textarea");
        ta.value = INSTA_COUPON_CODE;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "0";
        ta.style.left = "-9999px";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, INSTA_COUPON_CODE.length);
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      // 둘 다 막혀 있으면 코드 전체를 선택해 두어 길게 눌러 복사할 수 있게 합니다.
      const el = codeRef.current;
      const sel = window.getSelection?.();
      if (el && sel) {
        const range = document.createRange();
        range.selectNodeContents(el);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      return;
    }
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div data-coupon-guide className={className}>
      <div className="rounded-2xl border border-white/10 bg-black/30 px-3 py-2.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <p className="text-[11px] leading-[1.3] font-bold tracking-[-0.005em] text-[#F6DCE7]/75">
          인스타 DM 7일 무료 쿠폰 번호
        </p>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="flex h-10 min-w-0 flex-1 items-center rounded-xl border border-white/10 bg-black/35 px-3">
            <span
              ref={codeRef}
              data-coupon-code
              className="font-mono text-[15px] leading-none font-extrabold tracking-[0.06em] text-white select-all"
            >
              {INSTA_COUPON_CODE}
            </span>
          </span>
          <button
            type="button"
            data-coupon-copy
            onClick={handleCopy}
            aria-label={`쿠폰 번호 ${INSTA_COUPON_CODE} 복사`}
            className={`inline-flex h-10 w-[84px] shrink-0 items-center justify-center rounded-xl border text-[12.5px] leading-none font-extrabold tracking-[-0.01em] whitespace-nowrap transition active:scale-[0.97] ${
              copied
                ? "border-[#E8B89A]/70 bg-[#E8B89A] text-[#2B0A1B]"
                : "border-white/15 bg-white/10 text-white hover:bg-white/15"
            }`}
          >
            {copied ? "복사됨 ✓" : "복사"}
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-[1.45] font-medium tracking-[-0.005em] break-keep text-[#F6DCE7]/75">
          아직 DM을 못 받으셨다면 <span className="font-bold text-white">@ming_dreaming</span>에{" "}
          &apos;시작&apos; 댓글 남기고 받으세요!
        </p>
      </div>
    </div>
  );
}
