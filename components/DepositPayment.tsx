"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { copyText } from "@/lib/clipboard";
import { BUSINESS } from "@/lib/business";
import { PLAN_CARDS, type PlanKey } from "@/lib/plans";
import type { BankInfo } from "@/lib/bankShared";

// 결제 신청 공통 조각 (2027-01-01 P0) : /pricing 화면과 페이월 모달이 함께 씁니다.
// - 입금자명 입력칸(최대 80자) · 환불 규정 안내 한 줄(/refund)
// - 입금 계좌 카드(은행 · 계좌 · 예금주 · 입금 금액 + 복사 버튼): Vercel 환경변수 BANK_NAME · BANK_ACCOUNT · BANK_HOLDER 가
//   모두 있을 때만 표시하고, 없으면 "이메일로 입금 계좌 안내" 폴백 문구만 보여 줍니다.
// - 신청 완료 안내: 입금 금액 · 입력한 입금자명 · 계좌 안내(또는 폴백) · 다음 행동.
// 실제 계좌 값은 서버 응답(/api/payment/info · /api/payment/request)으로만 받습니다(코드에 하드코딩하지 않음).

export type { BankInfo };

export const DEPOSITOR_MAX = 80;

export async function fetchBankInfo(): Promise<BankInfo | null> {
  try {
    const res = await fetch("/api/payment/info", { cache: "no-store" });
    const d = (await res.json()) as { ok?: boolean; bank?: BankInfo | null };
    if (!d.ok || !d.bank) return null;
    const { bankName, accountNumber, holder } = d.bank;
    if (!bankName || !accountNumber || !holder) return null;
    return { bankName, accountNumber, holder };
  } catch {
    return null;
  }
}

export function useBankInfo(): BankInfo | null {
  const [bank, setBank] = useState<BankInfo | null>(null);
  useEffect(() => {
    let alive = true;
    void fetchBankInfo().then((b) => {
      if (alive) setBank(b);
    });
    return () => {
      alive = false;
    };
  }, []);
  return bank;
}

/** 입금자명 입력칸 (입금 확인용 이름) */
export function DepositorField({
  id,
  value,
  onChange,
  inputRef,
  error,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  error?: string | null;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-bold text-ink">
        입금자명{" "}
        <span className="text-[11.5px] font-medium text-ink/45">(입금 확인용 이름)</span>
      </label>
      <input
        id={id}
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={DEPOSITOR_MAX}
        placeholder="예) 홍길동 / 모퉁이커피"
        autoComplete="name"
        data-depositor-input
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        className="mil-input"
      />
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-[12px] leading-snug font-semibold text-red-700"
        >
          {error}
        </p>
      ) : (
        <p id={`${id}-hint`} className="text-[11.5px] leading-relaxed text-ink/50 break-keep">
          입금하실 때 표시되는 이름을 적어 주세요. 대표가 입금과 계정을 정확히 확인하는 데 씁니다.
        </p>
      )}
    </div>
  );
}

/** 결제·환불 규정 확인 안내 한 줄 (/refund 링크) */
export function RefundNotice({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[11.5px] leading-relaxed text-ink/55 break-keep ${className}`}>
      결제 전에{" "}
      <Link
        href="/refund"
        target="_blank"
        className="font-bold text-mint-strong underline underline-offset-2"
      >
        환불 규정
      </Link>
      을 꼭 확인해 주세요. 디지털·AI 즉시 이용 서비스는 콘텐츠 열람 또는 AI 생성 기능 이용을
      개시하면 단순 변심 환불이 제한됩니다.
    </p>
  );
}

/** 입금 계좌 카드 (은행 · 계좌 · 예금주 · 입금 금액 + 복사 버튼) */
export function DepositAccountCard({
  bank,
  amountWon,
  depositor,
}: {
  bank: BankInfo;
  amountWon: number;
  depositor?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    const ok = await copyText(bank.accountNumber);
    if (!ok) return;
    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div
      data-deposit-account
      className="rounded-2xl border border-[#E8B89A]/70 bg-[#FFF9F4] px-4 py-3.5"
    >
      <p className="text-[13px] font-extrabold text-ink">입금 계좌 안내</p>
      <dl className="mt-2.5 flex flex-col gap-2 text-[13px] leading-snug">
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-ink/50">은행</dt>
          <dd className="text-right font-bold text-ink">{bank.bankName}</dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-ink/50">계좌</dt>
          <dd className="flex min-w-0 items-center justify-end gap-2">
            <span className="font-mono text-[13.5px] leading-[1.4] font-bold break-all text-ink">
              {bank.accountNumber}
            </span>
            <button
              type="button"
              onClick={() => void copy()}
              data-copy-account
              className="h-8 shrink-0 rounded-lg border border-[#E8B89A] bg-white px-2.5 text-[11.5px] font-bold text-[#8A5A38] transition active:scale-[0.97]"
            >
              {copied ? "복사됨 ✓" : "복사"}
            </button>
          </dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-ink/50">예금주</dt>
          <dd className="text-right font-bold text-ink">{bank.holder}</dd>
        </div>
        <div className="flex items-start justify-between gap-3 border-t border-[#E8B89A]/40 pt-2">
          <dt className="shrink-0 text-ink/50">입금 금액</dt>
          <dd className="text-right font-extrabold text-[#B8326F] tabular-nums">
            {amountWon.toLocaleString("ko-KR")}원
          </dd>
        </div>
      </dl>
      {depositor ? (
        <p className="mt-2 text-[12px] leading-relaxed text-ink/60 break-keep">
          입금자명 <b className="font-bold text-ink">{depositor}</b>으로 입금해 주세요.
        </p>
      ) : null}
    </div>
  );
}

/** 신청 완료 안내 : 입금 금액 · 입금자명 · 계좌 안내(환경변수 유무에 따라) · 다음 행동 */
export function DepositSuccessBox({
  plan,
  depositor,
  bank,
  message,
}: {
  plan: PlanKey;
  depositor: string;
  bank: BankInfo | null;
  message?: string;
}) {
  const card = PLAN_CARDS[plan];
  const amount = `${card.priceNumber.toLocaleString("ko-KR")}원`;
  return (
    <section
      data-deposit-result
      aria-label="결제 신청 접수 안내"
      className="rounded-2xl border border-mint/50 bg-white p-4 shadow-[0_10px_28px_-20px_rgba(36,18,54,0.35),0_1px_2px_rgba(36,18,54,0.04)]"
    >
      {bank ? (
        <p className="text-[15px] leading-snug font-extrabold text-mint-strong">
          신청이 접수되었어요!
        </p>
      ) : (
        <p className="text-[14px] leading-[1.7] font-bold text-mint-strong break-keep">
          신청이 접수되었어요! 입금 계좌 안내는 확인 후 이메일(daldamingstore@gmail.com)로 보내
          드리며, 입금 확인 즉시 이용권이 열려요.
        </p>
      )}
      {message ? (
        <p className="mt-1.5 text-[12px] leading-relaxed text-ink/55 break-keep">{message}</p>
      ) : null}

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[12.5px] leading-snug">
        <dt className="text-ink/50">신청 요금제</dt>
        <dd className="text-right font-bold text-ink" data-deposit-plan>
          {card.label}
        </dd>
        <dt className="text-ink/50">입금 금액</dt>
        <dd
          className="text-right font-extrabold text-[#B8326F] tabular-nums"
          data-deposit-amount
        >
          {card.label} {amount}
        </dd>
        <dt className="text-ink/50">입금자명</dt>
        <dd className="text-right font-bold break-keep text-ink" data-deposit-name>
          {depositor || "미입력"}
        </dd>
      </dl>

      {bank ? (
        <div className="mt-3">
          <DepositAccountCard bank={bank} amountWon={card.priceNumber} depositor={depositor} />
        </div>
      ) : null}

      <div className="mt-3 rounded-xl bg-bg px-3 py-2.5 text-[12px] leading-relaxed text-ink/65 break-keep">
        <p className="font-bold text-ink">다음 행동</p>
        {bank ? (
          <p className="mt-0.5">
            위 계좌로 입금 금액({amount})을 입금해 주세요. 입금이 확인되면 이용권(30일)이
            열려요. 입금자명이 가입 정보와 다르면 이메일({BUSINESS.email})로 알려 주세요.
          </p>
        ) : (
          <p className="mt-0.5">
            이메일({BUSINESS.email})로 보내 드리는 입금 계좌 안내를 확인한 뒤 입금해 주세요.
            입금이 확인 즉시 이용권(30일)이 열려요. 문의도 같은 이메일로 답장해 주세요.
          </p>
        )}
      </div>
    </section>
  );
}
