"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CompassAngleGuide from "@/components/CompassAngleGuide";
import CustomerCompass, { COMPASS_TINTS } from "@/components/CustomerCompass";
import { compassPointAtAngle, COMPASS_SECTORS } from "@/lib/compass";
import { MATRIX_QUADRANTS } from "@/lib/matrixPlan";
import type { PlanKey } from "@/lib/plans";
import { useAuth } from "@/lib/supabase/useAuth";
import { useFunnelVisit } from "@/lib/funnel";
import { openPaywall, useEntitlement } from "@/lib/useEntitlement";

// 랜딩(/)에서 쓰는 작은 브라우저 조각들:
// - HomeRedirectIfActive: 이미 이용권이 열린 로그인 사용자는 /home 으로
// - CompassDemo: 원형 나침반 각도별 처방 데모(샘플 가게 4가지)
// - LockedCopyButton / PaywallLink: 맛보기 복사·시작 버튼 → 쿠폰/요금제 모달

export function HomeRedirectIfActive() {
  const auth = useAuth();
  const ent = useEntitlement();
  const router = useRouter();
  const [staying, setStaying] = useState(false);
  // 첫 렌더 순간의 URL에 재설정 토큰(type=recovery)이 있었는지 기억합니다(주소가 정리되기 전에 확인).
  const sawRecovery = useRef<boolean | null>(null);
  if (sawRecovery.current === null && typeof window !== "undefined") {
    try {
      sawRecovery.current =
        window.location.hash.includes("type=recovery") ||
        new URLSearchParams(window.location.search).get("type") === "recovery";
    } catch {
      sawRecovery.current = false;
    }
  }

  useEffect(() => {
    // 비밀번호 재설정 메일의 링크가 사이트 루트(/)로 떨어지면 새 비밀번호 설정 화면(/login?reset=1)으로 보냅니다.
    if (auth.status === "in") {
      const isRecovery =
        sawRecovery.current === true || window.location.hash.includes("type=recovery");
      if (isRecovery) {
        router.replace("/login?reset=1");
        return;
      }
    }
    if (auth.status === "in" && ent.status === "active" && !staying) {
      router.replace("/home");
    }
  }, [auth.status, ent.status, staying, router]);

  if (auth.status !== "in") return null;
  return (
    <div className="border-b border-white/10 bg-white/5">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-[13px] text-white/80 lg:px-10">
        <span>
          {ent.status === "active"
            ? `${ent.planLabel}으로 로그인되어 있어요. 내 홈으로 이동할게요…`
            : "로그인되어 있지만 아직 이용권이 열리지 않았어요. 아래는 맛보기 미리보기예요."}
        </span>
        <span className="flex items-center gap-2">
          {ent.status === "active" ? (
            <a href="/home" className="rounded-full bg-mint px-3 py-1 text-[12px] font-bold text-night">
              내 홈으로 →
            </a>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openPaywall()}
                className="rounded-full bg-mint px-3 py-1 text-[12px] font-bold text-night"
              >
                초대 쿠폰 체험
              </button>
              <button
                type="button"
                onClick={() => setStaying(true)}
                className="rounded-full border border-white/25 px-3 py-1 text-[12px] font-semibold text-white/80"
              >
                쇼룸 계속 보기
              </button>
            </>
          )}
        </span>
      </div>
    </div>
  );
}

const DEMO_CASES = [
  { name: "동네 베이커리", angle: 318 },
  { name: "온라인 컨설팅·강사", angle: 44 },
  { name: "전국 감성 브랜드", angle: 137 },
  { name: "동네 뷰티·네일", angle: 224 },
];

export function CompassDemo() {
  const [idx, setIdx] = useState(0);
  const off = DEMO_CASES[idx].angle % 360;
  const point = compassPointAtAngle(off);

  return (
    <div className="flex w-full flex-col items-center">
      <div className="w-full max-w-[360px] rounded-[28px] border border-[#E8B89A]/35 bg-white p-4 shadow-[0_30px_80px_-30px_rgba(242,166,190,0.45)] sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold tracking-[0.16em] text-rose-strong">
              MILCHAK COMPASS
            </p>
            <p className="text-[15px] leading-tight font-bold text-ink">밀착 나침반 데모</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-soft px-2.5 py-1 text-[11px] font-bold text-rose-strong tabular-nums">
            <span className="h-1.5 w-1.5 rounded-full bg-rose" aria-hidden />
            {point.angle}° 내 위치
          </span>
        </div>
        <div className="mt-3">
          <CustomerCompass
            point={point}
            highlightLabel="샘플 위치"
            showLegend={false}
            showAngleBadge={false}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1.5" role="tablist" aria-label="업종별 나침반 예시">
          {DEMO_CASES.map((c, i) => (
            <button
              key={c.name}
              type="button"
              role="tab"
              aria-selected={i === idx}
              onClick={() => setIdx(i)}
              className={`h-9 rounded-xl px-2 text-[12px] font-semibold transition ${
                i === idx
                  ? "bg-[#241236] text-white shadow-sm"
                  : "border border-line bg-white text-ink/60 hover:bg-[#fbf4f7]"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 text-center text-[12px] leading-relaxed text-ink/55">
        고객 답변·점수에 따라 0°~359° 사이 각도가 계산되고, 그 각도의 1순위 채널과 처방이
        바로 바뀝니다.
      </p>
      <CompassAngleGuide
        point={point}
        compact
        defaultCollapsed
        className="mt-4 w-full max-w-[440px] text-left"
      />
    </div>
  );
}

/** 맛보기 [복사] 버튼 — 누르면 쿠폰/요금제 모달 */
export function LockedCopyButton({
  label = "복사",
  reason = "복사는 초대 쿠폰으로 체험 중인 계정(또는 유료 구독자)만 쓸 수 있어요.",
  className = "",
}: {
  label?: string;
  reason?: string;
  className?: string;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        setDone(true);
        setTimeout(() => setDone(false), 1500);
        openPaywall(reason);
      }}
      className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-line bg-white px-3 text-[12px] font-semibold text-ink shadow-sm transition hover:bg-[#fbf4f7] ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <rect x="9" y="9" width="11" height="11" rx="2" />
        <path d="M5 15V6a2 2 0 0 1 2-2h9" />
      </svg>
      {done ? "이용권을 열면 복사돼요" : label}
    </button>
  );
}

// 랜딩('/') 첫 방문을 전환 퍼널에 남깁니다(탭 세션마다 1회, 개인정보 0건).
export function LandingVisitTracker() {
  useFunnelVisit("/");
  return null;
}

/** 랜딩 CTA 버튼 — 비로그인은 /login?start=coupon, 로그인 상태면 쿠폰 모달 */
// coupon 을 넘기면 그 쿠폰 코드가 가입·쿠폰 입력 화면에 자동으로 채워집니다(2027-01-01).
// onClick 은 전환 퍼널(coupon_click) 같은 추적용 · 눌러도 이동은 그대로입니다.
export function StartCta({
  children,
  className = "",
  coupon,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  coupon?: string;
  onClick?: () => void;
}) {
  const auth = useAuth();
  const ent = useEntitlement();
  if (auth.status === "in") {
    if (ent.status === "active") {
      return (
        <a href="/home" className={className} onClick={onClick}>
          {children}
        </a>
      );
    }
    return (
      <button
        type="button"
        onClick={() => {
          onClick?.();
          openPaywall(undefined, coupon);
        }}
        className={className}
      >
        {children}
      </button>
    );
  }
  const href = coupon
    ? `/login?start=coupon&coupon=${encodeURIComponent(coupon)}`
    : "/login?start=coupon";
  return (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  );
}

/** 랜딩 [구독하기] — 비로그인은 선택한 요금제를 들고 로그인/간편 가입으로, 로그인 상태면 /pricing 으로 */
export function SubscribeButton({
  plan,
  children,
  className = "",
}: {
  plan: PlanKey;
  children: React.ReactNode;
  className?: string;
}) {
  const auth = useAuth();
  const href =
    auth.status === "in"
      ? `/pricing?plan=${plan}`
      : `/login?plan=${plan}&mode=signup&next=${encodeURIComponent(`/pricing?plan=${plan}`)}`;
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function LandingSectorCards() {
  const keys = ["local-proof", "national-proof", "national-mood", "local-mood"] as const;
  const [openKey, setOpenKey] = useState<(typeof keys)[number] | null>(null);
  return (
    <div className="flex flex-col gap-2.5">
      {keys.map((k) => {
        const s = COMPASS_SECTORS[k];
        const t = COMPASS_TINTS[k];
        const plan = MATRIX_QUADRANTS[k];
        const isOpen = openKey === k;
        const panelId = `sector-panel-${k}`;
        return (
          <article
            key={k}
            className={`mil-card relative overflow-hidden transition-shadow ${
              isOpen ? "shadow-[0_18px_44px_-26px_rgba(36,18,54,0.32)]" : ""
            }`}
          >
            <span
              className="absolute inset-y-0 left-0 w-1"
              style={{ background: `linear-gradient(180deg, ${t.from}, ${t.to})` }}
              aria-hidden
            />
            <button
              type="button"
              onClick={() => setOpenKey((cur) => (cur === k ? null : k))}
              aria-expanded={isOpen}
              aria-controls={panelId}
              className="flex w-full items-start gap-2.5 py-3.5 pr-4 pl-5 text-left transition active:bg-[#fbf4f7]"
            >
              <span
                className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: t.dot }}
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span
                    className="text-[12px] font-bold tabular-nums"
                    style={{ color: t.stroke }}
                  >
                    {s.center}° · {s.shortLabel}
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border px-2.5 py-1 text-[11.5px] font-bold transition ${
                      isOpen
                        ? "border-mint/60 bg-mint-soft text-mint-strong"
                        : "border-line bg-white text-ink/55"
                    }`}
                  >
                    {isOpen ? "접기" : "자세히"}
                    <span
                      aria-hidden
                      className={`inline-block text-[10px] transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    >
                      ▾
                    </span>
                  </span>
                </span>
                <span className="mt-0.5 block text-[16px] leading-snug font-extrabold text-ink">
                  {s.label}
                </span>
                <span className="mt-1.5 inline-flex rounded-full bg-[#f8f1f4] px-2 py-0.5 text-[10.5px] font-semibold text-ink/60">
                  1순위 {s.primaryChannel}
                </span>
              </span>
            </button>
            {isOpen && (
              <div id={panelId} className="border-t border-line px-4 pt-3.5 pb-4">
                <p className="text-[13px] leading-relaxed text-ink/60">{s.summary}</p>
                <p className="mt-2 text-[12px] leading-relaxed text-ink/65">
                  <b className="text-mint-strong">🗺️ 밀착 매트릭스</b> · {plan.vibe}
                </p>
                <ul className="mt-2.5 flex flex-col gap-1.5 rounded-xl border border-line bg-bg/60 px-3 py-2.5">
                  {plan.channels.map((ch) => (
                    <li key={ch.key} className="text-[12.5px] leading-snug text-ink/75">
                      <b className="font-bold text-ink">
                        <span aria-hidden>{ch.emoji}</span> {ch.label}
                      </b>
                      <span className="mt-0.5 block text-[12px] text-ink/60">
                        {ch.fills.join(" · ")}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2.5 rounded-xl bg-[#faf4f7] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink/70">
                  {s.prescription}
                </p>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
