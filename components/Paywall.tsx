"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { authHeader } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";
import {
  openPaywall,
  PAYWALL_EVENT,
  refreshEntitlement,
  useEntitlement,
} from "@/lib/useEntitlement";

// 유료 잠금 안내 모달 + 맛보기 배지 + 잠금 화면(쿠폰 입력·요금제 신청).
// 7일 무료 체험: 코드 입력 → 정확히 7일(쿠폰별 설정 일수, 기본 7일) 이용권 활성화 → 만료일 지나면 자동 잠금.
// 요금제: 라이트 월 29,000원 / 프로 월 59,000원 → 결제 신청 → /admin 1클릭 승인.

const PLANS = [
  {
    key: "light" as const,
    label: "라이트",
    price: "월 29,000원",
    desc: "처음 시작하는 사장님",
    items: [
      "100점 진단 · 원형 나침반 처방",
      "4대 채널 세팅 폼",
      "AI 글·진단 월 100회",
      "카드뉴스 200종 무제한",
    ],
  },
  {
    key: "pro" as const,
    label: "프로",
    price: "월 59,000원",
    desc: "매주 꾸준히 발행하는 사장님",
    items: [
      "라이트의 모든 기능",
      "사진→4채널 원고 (블로그 1,200자+)",
      "AI 글·진단 월 300회",
      "카드뉴스 200종 무제한",
    ],
  },
];

function CouponForm({ onDone }: { onDone?: () => void }) {
  const auth = useAuth();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function submit() {
    if (busy) return;
    const c = code.trim();
    if (c.length < 3) {
      setMsg({ kind: "err", text: "쿠폰 코드를 정확히 입력해 주세요." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/coupon/redeem", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ code: c }),
      });
      const d = (await res.json()) as { ok?: boolean; message?: string };
      if (!d.ok) {
        setMsg({ kind: "err", text: d.message || "쿠폰을 등록하지 못했어요." });
        return;
      }
      await refreshEntitlement();
      setMsg({ kind: "ok", text: d.message || "무료 체험 이용권이 열렸어요." });
      onDone?.();
    } catch {
      setMsg({ kind: "err", text: "연결이 원활하지 않아요. 잠시 뒤 다시 시도해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  if (auth.status === "in") {
    return (
      <div>
        <label htmlFor="coupon-code" className="text-[13px] font-bold text-ink">
          무료 체험 쿠폰 코드
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="coupon-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder="예) MILCHAK-7K2P9Q"
            autoComplete="off"
            maxLength={40}
            className="mil-input flex-1 font-mono tracking-wide uppercase"
          />
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy}
            className="h-[46px] shrink-0 rounded-xl bg-mint px-4 text-[14px] font-bold text-night shadow-sm transition active:scale-[0.98] disabled:opacity-50"
          >
            {busy ? "확인 중…" : "쿠폰 등록"}
          </button>
        </div>
        <p className="mt-1.5 text-[12px] leading-relaxed text-ink/55">
          카드 등록·자동 결제 0원. 등록일부터 정확히 7일간 열리고, 체험 기간 AI 15회를 쓸 수 있어요. 7일 뒤 자동으로 잠겨요.
        </p>
        {msg && (
          <p
            role={msg.kind === "err" ? "alert" : "status"}
            className={`mt-2 rounded-xl px-3 py-2 text-[13px] leading-relaxed ${
              msg.kind === "ok" ? "bg-mint-soft text-mint-strong" : "bg-red-50 text-red-700"
            }`}
          >
            {msg.text}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-slate-50 px-4 py-3">
      <p className="text-[13px] font-bold text-ink">무료 체험 쿠폰이 있나요?</p>
      <p className="mt-1 text-[12.5px] leading-relaxed text-ink/60">
        쿠폰 번호는 <b>로그인한 뒤</b> 입력할 수 있어요. 로그인 화면에서도 바로 넣을 수
        있습니다.
      </p>
      <Link
        href="/login?start=coupon"
        className="mt-2.5 inline-flex h-10 items-center rounded-xl bg-navy px-4 text-[13px] font-bold text-white"
      >
        로그인하고 쿠폰 입력하기 →
      </Link>
    </div>
  );
}

function PlanRequestButton({ plan }: { plan: "light" | "pro" }) {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function request() {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/payment/request", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ plan }),
      });
      const d = (await res.json()) as { ok?: boolean; message?: string };
      setMsg({
        kind: d.ok ? "ok" : "err",
        text: d.message || (d.ok ? "결제 신청을 접수했어요." : "신청을 접수하지 못했어요."),
      });
    } catch {
      setMsg({ kind: "err", text: "연결이 원활하지 않아요. 잠시 뒤 다시 시도해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  if (auth.status !== "in") {
    return (
      <Link
        href="/login"
        className="flex h-11 w-full items-center justify-center rounded-xl bg-navy text-[14px] font-bold text-white"
      >
        로그인 후 신청하기
      </Link>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => void request()}
        disabled={busy}
        className="h-11 w-full rounded-xl bg-navy text-[14px] font-bold text-white transition active:scale-[0.98] disabled:opacity-50"
      >
        {busy ? "접수 중…" : "이 플랜으로 결제 신청"}
      </button>
      {msg && (
        <p
          role={msg.kind === "err" ? "alert" : "status"}
          className={`mt-2 text-[12px] leading-relaxed ${
            msg.kind === "ok" ? "text-mint-strong" : "text-red-700"
          }`}
        >
          {msg.text}
        </p>
      )}
    </>
  );
}

/** 루트 레이아웃에 한 번 깔리는 모달 호스트 */
export function PaywallHost() {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [registered, setRegistered] = useState(false);
  const ent = useEntitlement();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOpen = (e: Event) => {
      setReason((e as CustomEvent<{ reason?: string }>).detail?.reason ?? "");
      setRegistered(false);
      setOpen(true);
    };
    window.addEventListener(PAYWALL_EVENT, onOpen);
    return () => window.removeEventListener(PAYWALL_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = useCallback(() => setOpen(false), []);
  if (!open) return null;

  const active = ent.status === "active";
  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-night/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="paywall-title"
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint-strong">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
              7일 무료 체험 · 자동 결제 0원
            </span>
            <h2 id="paywall-title" className="mt-2 text-[21px] leading-snug font-bold">
              {active ? "이용권이 열려 있어요" : "7일 무료 체험으로 시작하기"}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="닫기"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-[16px] text-ink/60 hover:bg-slate-50"
          >
            ✕
          </button>
        </div>

        {reason && (
          <p className="mt-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink/70">
            {reason}
          </p>
        )}

        {active ? (
          <div className="mt-4 rounded-xl border border-mint/40 bg-mint-soft px-4 py-3">
            <p className="text-[14px] font-bold text-mint-strong">
              {ent.planLabel || "이용권 사용 중"}
              {ent.daysLeft !== null ? ` · ${ent.daysLeft}일 남음` : ""}
            </p>
            {ent.expiresAt && (
              <p className="mt-0.5 text-[12.5px] text-ink/65">
                만료일{" "}
                {new Date(ent.expiresAt).toLocaleDateString("ko-KR", {
                  timeZone: "Asia/Seoul",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}{" "}
                까지 모든 기능이 열려 있어요.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-4">
            <CouponForm onDone={() => setRegistered(true)} />
          </div>
        )}

        {registered && active && (
          <button
            type="button"
            onClick={close}
            className="mt-3 h-12 w-full rounded-xl bg-navy text-[15px] font-bold text-white"
          >
            확인 · 이어서 하기
          </button>
        )}

        <div className="mt-5 border-t border-line pt-4">
          <p className="text-[13px] font-bold text-ink">요금제</p>
          <p className="mt-0.5 text-[12px] text-ink/55">
            신청 후 대표 확인(1클릭)으로 열려요. 지금은 카드 등록·자동 결제가 일어나지 않아요.
          </p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {PLANS.map((p) => (
              <div
                key={p.key}
                className={`flex flex-col rounded-2xl border p-4 ${
                  p.key === "pro" ? "border-navy bg-slate-50" : "border-line bg-white"
                }`}
              >
                <span className="flex items-center justify-between">
                  <span className="text-[14px] font-bold">{p.label}</span>
                  {p.key === "pro" && (
                    <span className="rounded-full bg-navy px-2 py-0.5 text-[10px] font-bold text-mint">
                      추천
                    </span>
                  )}
                </span>
                <span className="mt-1 text-[19px] leading-none font-extrabold tabular-nums">
                  {p.price}
                </span>
                <span className="mt-1 text-[11.5px] text-ink/55">{p.desc}</span>
                <ul className="mt-2.5 flex flex-1 flex-col gap-1">
                  {p.items.map((it) => (
                    <li key={it} className="flex gap-1.5 text-[12px] leading-snug text-ink/70">
                      <span className="text-mint-strong">✓</span>
                      {it}
                    </li>
                  ))}
                </ul>
                <div className="mt-3">
                  <PlanRequestButton plan={p.key} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-ink/45">
          무료 체험 쿠폰은 만료일(기본 7일)이 지나면 자동으로 잠깁니다. 유료 플랜의 AI
          한도는 매월 1일(한국 시간)에 다시 채워지고, 대표 계정은 항상 모든 기능이 열려
          있어요.
        </p>
      </div>
    </div>
  );
}

/** 맛보기 미리보기 상단 띠 — 샘플 가게 기준임을 알리고 쿠폰/요금제를 부릅니다. */
export function PreviewBanner({ sampleName = "온기제과" }: { sampleName?: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[13px] leading-relaxed text-amber-900">
        <b>맛보기 미리보기</b> · 샘플 가게 <b>{sampleName}</b> 기준으로 보여 드려요. 실제 내
        가게 정보 입력·AI 생성·복사·PNG 저장·밀착코치 질문은 이용권을 열면 됩니다.
      </p>
      <button
        type="button"
        onClick={() => openPaywall("7일 무료 체험 쿠폰을 입력하면 샘플이 아닌 내 가게로 바로 만들 수 있어요.")}
        className="h-10 shrink-0 rounded-xl bg-night px-4 text-[13px] font-bold text-white"
      >
        7일 무료 체험 시작하기
      </button>
    </div>
  );
}

/** 잠긴 기능을 열기 위한 큼직한 안내 카드 */
export function LockPanel({
  title = "이 기능은 이용권을 열면 사용할 수 있어요",
  desc = "7일 무료 체험 쿠폰을 입력하거나 요금제를 신청하면 내 가게 정보로 바로 만들 수 있어요. 카드 등록·자동 결제는 없어요.",
}: {
  title?: string;
  desc?: string;
}) {
  const ent = useEntitlement();
  return (
    <section className="mil-card mx-auto mt-6 flex w-full max-w-lg flex-col items-center px-5 py-8 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-night text-[24px] text-mint">
        🔒
      </span>
      <h2 className="mt-4 text-[20px] leading-snug font-bold">{title}</h2>
      <p className="mt-2 text-[14px] leading-relaxed text-ink/60">{desc}</p>
      {ent.status === "locked" && (
        <p className="mt-2 text-[12px] text-ink/45">
          {ent.dbReady
            ? "지금 계정에는 열린 이용권이 없어요."
            : "쿠폰 등록표를 준비 중이에요. 대표님께 문의해 주세요."}
        </p>
      )}
      <div className="mt-5 flex w-full flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => openPaywall()}
          className="h-12 flex-1 rounded-xl bg-mint text-[15px] font-bold text-night shadow-sm transition active:scale-[0.98]"
        >
          7일 무료 체험 시작하기
        </button>
        <Link
          href="/"
          className="flex h-12 flex-1 items-center justify-center rounded-xl border border-line bg-white text-[15px] font-semibold text-ink hover:bg-slate-50"
        >
          쇼룸 둘러보기
        </Link>
      </div>
    </section>
  );
}
