"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SiteFooter from "@/components/SiteFooter";
import {
  DEPOSITOR_MAX,
  DepositAccountCard,
  DepositSuccessBox,
  DepositorField,
  RefundNotice,
  fetchBankInfo,
  type BankInfo,
} from "@/components/DepositPayment";
import { BUSINESS } from "@/lib/business";
import { trackFunnel, useFunnelVisit } from "@/lib/funnel";
import { PLAN_CARD_LIST, PLAN_CARDS, PRICE_ANCHOR, type PlanKey } from "@/lib/plans";
import { authHeader } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";
import { openPaywall, useEntitlement } from "@/lib/useEntitlement";

// /pricing : 요금제 선택·구독 신청 화면
// - 랜딩·페이월의 [구독하기]를 누르면 요금제가 선택된 상태(?plan=pro 등)로 이 화면에 옵니다.
// - 비로그인: 로그인/간편 가입 후 이 화면으로 돌아와 선택한 요금제로 구독 신청
// - 로그인: 입금자명을 적고 [이 플랜으로 구독하기] → POST /api/payment/request { plan, note } (카드 등록·자동 결제 없음)
//   → 신청 완료 안내(입금 금액 · 입금자명 · 계좌 안내 또는 이메일 폴백 · 다음 행동) → 대표 확인 후 열림
// - 무료 체험(초대 쿠폰 7일)은 그대로 열려 있습니다.

function isPlanKey(v: string | null): v is PlanKey {
  return v === "light" || v === "pro" || v === "vip";
}

export default function PricingView() {
  const auth = useAuth();
  const ent = useEntitlement();
  // /pricing 첫 진입(visit)을 전환 퍼널에 남깁니다(개인정보 0건).
  useFunnelVisit("/pricing");
  const searchParams = useSearchParams();
  const planQuery = searchParams.get("plan");
  const [picked, setPicked] = useState<PlanKey | null>(null);
  const selected: PlanKey = picked ?? (isPlanKey(planQuery) ? planQuery : "pro");
  const [busy, setBusy] = useState<PlanKey | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  // 2027-01-01 P0 결제 신청: 입금자명 · 입금 계좌(환경변수 있을 때만) · 신청 완료 안내
  const [depositor, setDepositor] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [bank, setBank] = useState<BankInfo | null>(null);
  const [completed, setCompleted] = useState<{
    plan: PlanKey;
    depositor: string;
    bank: BankInfo | null;
    message?: string;
  } | null>(null);
  const depositorRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    void fetchBankInfo().then((b) => {
      if (alive) setBank(b);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function requestPlan(plan: PlanKey) {
    if (busy) return;
    const name = Array.from(depositor.trim()).slice(0, DEPOSITOR_MAX).join("");
    if (!name) {
      setFieldError("입금자명을 먼저 적어 주세요. 입금하실 때 표시되는 이름이에요.");
      depositorRef.current?.focus();
      return;
    }
    setFieldError(null);
    setBusy(plan);
    setNotice(null);
    setCompleted(null);
    try {
      const res = await fetch("/api/payment/request", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ plan, note: name }),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        message?: string;
        bank?: BankInfo | null;
      };
      if (d.ok) {
        // 결제 신청 성공 직후를 전환 퍼널에 남깁니다(실패해도 화면 영향 0).
        trackFunnel("payment_request", { path: "/pricing" });
        const b = d.bank === undefined ? bank : d.bank;
        setBank(b);
        setCompleted({ plan, depositor: name, bank: b, message: d.message });
        window.setTimeout(() => {
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 60);
      } else {
        setNotice({
          kind: "err",
          text: d.message || "신청을 접수하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
        });
      }
    } catch {
      setNotice({
        kind: "err",
        text: "연결이 원활하지 않아요. 잠시 뒤 다시 시도해 주세요.",
      });
    } finally {
      setBusy(null);
    }
  }

  const loggedIn = auth.status === "in";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 pt-6 pb-8">
      <header className="mil-hero-grid relative overflow-hidden rounded-3xl px-5 py-7 text-white sm:px-8 sm:py-9">
        <p className="inline-flex items-center gap-2 rounded-full border border-[#F2A6BE]/30 bg-[#F2A6BE]/[0.08] px-3 py-1 text-[11.5px] font-semibold text-[#F5B6CA]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#E8B89A]" aria-hidden />
          PRICING · 요금제
        </p>
        <h1 className="mt-3 text-[25px] leading-snug font-extrabold tracking-[-0.02em] break-keep sm:text-[32px]">
          🧭 나침반으로 방향을 잡고,
          <br className="hidden sm:block" /> 🗺️ 매트릭스로 매일 실행하는 밀착마케터
        </h1>
        {/* 런칭 얼리버드 · 눈에 확 띄는 큰 카드형 배너 (2027-01-01 대표 지시) */}
        <div className="mt-4 w-full max-w-[560px] rounded-2xl border-2 border-[#F59CC0]/70 bg-gradient-to-r from-[#531942]/80 to-[#2F163D]/90 px-5 py-4 shadow-[0_20px_44px_-24px_rgba(245,156,192,0.75)]">
          <p className="text-[15.5px] leading-snug font-extrabold tracking-[-0.02em] break-keep text-white sm:text-[17px]">
            🎉 {PRICE_ANCHOR.founding}
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed font-medium tracking-[-0.01em] break-keep text-[#FCE7F1]">
            {PRICE_ANCHOR.foundingNote}
          </p>
        </div>
        <p className="mt-2.5 max-w-2xl text-[13.5px] leading-relaxed text-white/70">
          요금제를 골라 <b className="text-white">구독하기</b>를 누르면 결제 신청이 접수돼요.
          지금은 카드 등록·자동 결제 없이 대표 확인(1클릭)으로 열리고, 승인 전까지 비용은 0원이에요.
          초대 쿠폰이 있으면 7일 무료 체험부터 시작해도 돼요.
        </p>
        {loggedIn && ent.status === "active" && (
          <p className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-xl border border-mint/40 bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
            지금 이용 중 · {ent.planLabel}
            {ent.daysLeft !== null ? ` · ${ent.daysLeft}일 남음` : ""}
          </p>
        )}
        {loggedIn && ent.status === "locked" && (
          <p className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-xl border border-[#E8B89A]/35 bg-white/[0.06] px-3.5 py-2 text-[12.5px] font-semibold text-white/85">
            아직 열린 이용권이 없어요. 아래에서 요금제를 고르거나, 7일 무료 체험(초대 쿠폰)으로
            먼저 써 볼 수 있어요.
          </p>
        )}
      </header>

      {/* 가격 앵커 비교 카드 (2027-01-01 대표 확정) */}
      <section
        aria-label="가격 앵커 비교"
        className="relative overflow-hidden rounded-3xl border border-[#F2A6BE]/70 bg-white px-5 py-5 shadow-[0_16px_34px_-22px_rgba(226,61,139,0.5)] sm:px-7 sm:py-6"
      >
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 h-[4px]"
          style={{ background: "linear-gradient(100deg, #FF66B5 0%, #F2A6BE 52%, #E8B89A 100%)" }}
        />
        <p className="text-center text-[13px] leading-snug font-semibold text-[#8E7B9B]">
          <s className="decoration-[#C9B4D1] decoration-1">{PRICE_ANCHOR.cancel}</s>
        </p>
        <p className="mt-2 text-center text-[21px] leading-[1.35] font-extrabold tracking-[-0.035em] break-keep text-ink sm:text-[27px]">
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: "linear-gradient(100deg, #B42A6C 0%, #E23D8B 55%, #C97A4E 100%)" }}
          >
            커피 10잔 값(월 59,000원)
          </span>
          으로
          <br /> 내 가게 전담 마케터 두기!
        </p>
        <p className="mt-2 text-center text-[12.5px] leading-relaxed font-semibold tracking-[-0.015em] break-keep text-[#7A6787]">
          {PRICE_ANCHOR.sub}
        </p>
        <p className="mt-3 text-center text-[12px] leading-relaxed break-keep text-ink/55">
          결제 금액은 정가 그대로 29,000 / 59,000 / 129,000원 · 얼리버드 혜택은 프로 이상 선착순 20명 한정
        </p>
      </section>

      {/* 결제 신청 전 확인 (2027-01-01 P0) : 입금자명 + 환불 규정 안내 */}
      <section aria-label="결제 신청 전 확인" className="mil-card flex flex-col gap-3 p-5">
        <div>
          <h2 className="text-[14.5px] font-extrabold text-ink">결제 신청 전에 확인해 주세요</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink/60 break-keep">
            지금은 카드 등록·자동 결제 없이 계좌 입금으로 진행돼요. 입금자명을 적고 요금제
            카드에서 구독하기를 누르면 신청이 접수돼요.
          </p>
        </div>
        <DepositorField
          id="pricing-depositor"
          value={depositor}
          onChange={(v) => {
            setDepositor(v);
            if (fieldError) setFieldError(null);
          }}
          inputRef={depositorRef}
          error={fieldError}
        />
        <RefundNotice />
      </section>

      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
        {PLAN_CARD_LIST.map((p) => {
          const mine = selected === p.key;
          const activePlan = loggedIn && ent.status === "active" && ent.plan === p.key;
          const half = PLAN_CARDS[p.key];
          return (
            <article
              key={p.key}
              aria-label={`${half.label} 요금제`}
              className={`relative flex flex-col rounded-3xl border bg-white p-5 shadow-sm transition sm:p-6 ${
                mine
                  ? "border-mint ring-2 ring-mint/45"
                  : "border-line hover:border-mint/50"
              }`}
            >
              {mine && (
                <span className="absolute -top-2.5 left-5 rounded-full bg-navy px-2.5 py-0.5 text-[10.5px] font-bold text-mint shadow-sm">
                  선택한 요금제
                </span>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[15px] font-extrabold text-ink">{half.label}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                    half.recommended
                      ? "mil-cta-rose text-white"
                      : "border border-mint/50 bg-mint-soft text-mint-strong"
                  }`}
                >
                  {half.badge}
                </span>
                {half.recommended && (
                  <span className="ml-auto rounded-full mil-cta-rose px-2.5 py-0.5 text-[10.5px] font-extrabold text-white">
                    추천
                  </span>
                )}
              </div>
              <p className="mt-2 text-[32px] leading-none font-extrabold text-ink tabular-nums">
                {half.price}
              </p>
              <p className="mt-1.5 text-[12.5px] text-ink/55">{half.desc}</p>
              <ul className="mt-4 flex flex-1 flex-col gap-2 text-[13.5px] text-ink/80">
                {half.inherits && (
                  <li className="flex gap-2 text-[14px] font-extrabold text-ink">
                    <span className="font-bold text-mint-strong" aria-hidden>
                      ++
                    </span>
                    <span>{half.inherits}</span>
                  </li>
                )}
                {p.items.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="font-bold text-mint-strong" aria-hidden>
                      ✓
                    </span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5">
                {activePlan ? (
                  <p className="flex h-12 items-center justify-center rounded-xl border border-mint bg-mint-soft text-[14px] font-extrabold text-mint-strong">
                    ✓ 현재 이용 중인 플랜
                  </p>
                ) : loggedIn ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPicked(p.key);
                      void requestPlan(p.key);
                    }}
                    disabled={busy !== null}
                    className={`inline-flex h-12 w-full items-center justify-center rounded-xl text-[15px] font-extrabold shadow-sm transition active:scale-[0.99] disabled:opacity-50 ${
                      half.recommended
                        ? "mil-cta-rose text-white"
                        : "bg-navy text-white hover:bg-slate-800"
                    }`}
                  >
                    {busy === p.key
                      ? "신청 접수 중…"
                      : `${half.label} 구독하기`}
                  </button>
                ) : (
                  <Link
                    href={`/login?plan=${p.key}&mode=signup&next=${encodeURIComponent(`/pricing?plan=${p.key}`)}`}
                    onClick={() => setPicked(p.key)}
                    className={`inline-flex h-12 w-full items-center justify-center rounded-xl text-[15px] font-extrabold shadow-sm transition active:scale-[0.99] ${
                      half.recommended
                        ? "mil-cta-rose text-white"
                        : "bg-navy text-white hover:bg-slate-800"
                    }`}
                  >
                    {half.label} 구독하기 →
                  </Link>
                )}
                <p className="mt-1.5 text-center text-[11.5px] text-ink/45">
                  {loggedIn
                    ? "결제 신청 → 대표 확인 후 이용권이 열려요 (자동 결제 0원)"
                    : "로그인·간편 가입 후 이 요금제로 결제 신청으로 이어져요"}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {completed && (
        <div ref={resultRef} className="scroll-mt-24">
          <DepositSuccessBox
            plan={completed.plan}
            depositor={completed.depositor}
            bank={completed.bank}
            message={completed.message}
          />
        </div>
      )}

      {notice && (
        <p
          role={notice.kind === "err" ? "alert" : "status"}
          className={`rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed ${
            notice.kind === "ok"
              ? "border border-mint bg-mint-soft text-mint-strong"
              : "border border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* 입금 안내 (2027-01-01 P0) : 계좌는 Vercel 환경변수 3개가 모두 있을 때만 표시, 없으면 이메일 안내 폴백 */}
      <section aria-label="입금 안내" className="mil-card flex flex-col gap-3 p-5">
        <h2 className="text-[14.5px] font-extrabold text-ink">입금 안내</h2>
        <ol className="flex flex-col gap-1.5 text-[12.5px] leading-relaxed text-ink/65 break-keep">
          <li>
            <b className="mr-1 text-mint-strong">1.</b>
            요금제 카드에서 구독하기를 누르면 결제 신청이 접수돼요.
          </li>
          <li>
            <b className="mr-1 text-mint-strong">2.</b>
            {bank
              ? "아래 입금 계좌로 입금 금액을 입금해 주세요."
              : `신청 후 이메일(${BUSINESS.email})로 보내 드리는 입금 계좌로 입금해 주세요.`}
          </li>
          <li>
            <b className="mr-1 text-mint-strong">3.</b>
            입금이 확인되면 대표가 승인하고 이용권(30일)이 열려요.
          </li>
        </ol>
        {bank ? (
          <DepositAccountCard
            bank={bank}
            amountWon={PLAN_CARDS[selected].priceNumber}
            depositor={depositor.trim()}
          />
        ) : (
          <p className="rounded-2xl border border-line bg-bg px-4 py-3 text-[12.5px] leading-relaxed text-ink/60 break-keep">
            입금 계좌는 결제 신청 후 이메일({BUSINESS.email})로 안내드려요. 입금이 확인 즉시
            이용권이 열려요. 환불·청약철회 기준은{" "}
            <Link
              href="/refund"
              className="font-bold text-mint-strong underline underline-offset-2"
            >
              환불 규정
            </Link>
            에서 확인할 수 있어요.
          </p>
        )}
      </section>

      <section className="mil-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[14px] font-extrabold">🎁 밀착마케터 구독자 전용 특전</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink/65">
            「밀착 명함」 스탠다드 20% 할인(99,000원 → 79,000원) + 밀착 나침반·비즈니스 DNA
            진단 결과 맞춤 문구 무료 세팅
          </p>
        </div>
        <a
          href="https://milchak-card.vercel.app/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white px-3.5 text-[12.5px] font-bold text-ink hover:bg-bg"
        >
          밀착 명함 구경하기 →
        </a>
      </section>

      <section className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white px-4 py-4 text-[13px] leading-relaxed text-ink/65 sm:flex-row sm:items-center sm:justify-between">
        <p>
          🎟️ <b className="text-ink">7일 무료 체험(초대 쿠폰)</b>도 그대로 열려 있어요. 카드
          등록·자동 결제 0원, 체험 기간 AI 15회.
        </p>
        <div className="flex shrink-0 flex-wrap gap-2">
          {loggedIn ? (
            <button
              type="button"
              onClick={() =>
                openPaywall("초대 쿠폰으로 7일 무료 체험을 시작해 보세요.")
              }
              className="inline-flex h-10 items-center justify-center rounded-xl bg-mint px-3.5 text-[12.5px] font-bold text-night shadow-sm"
            >
              초대 쿠폰 입력하기
            </button>
          ) : (
            <Link
              href="/login?start=coupon"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-mint px-3.5 text-[12.5px] font-bold text-night shadow-sm"
            >
              초대 쿠폰으로 7일 시작
            </Link>
          )}
          <Link
            href="/referral"
            className="inline-flex h-10 items-center justify-center rounded-xl border border-line bg-white px-3.5 text-[12.5px] font-bold text-ink hover:bg-bg"
          >
            🎁 친구 초대 → AI 10회 리셋권
          </Link>
        </div>
      </section>

      <p className="text-center text-[12.5px] text-ink/50">
        <Link href="/" className="font-semibold underline hover:text-ink">
          ← 랜딩으로 돌아가기
        </Link>
        {" · "}
        <Link href="/home" className="font-semibold underline hover:text-ink">
          내 홈으로
        </Link>
      </p>

      <SiteFooter className="mt-2" />
    </div>
  );
}
