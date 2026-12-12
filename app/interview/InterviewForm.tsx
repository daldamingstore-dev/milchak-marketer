"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BottomBar, {
  primaryButton,
  secondaryButton,
} from "@/components/BottomBar";
import { STORAGE_KEYS } from "@/lib/brand";
import { authHeader } from "@/lib/supabase/client";
import {
  BASIC_FIELDS,
  EMPTY_BRAND,
  normalizeBrand,
  QUESTIONS,
} from "@/lib/questions";
import type { Brand, BrandField } from "@/types";

// 0단계 = 기본 정보, 1~6단계 = 질문
const TOTAL_STEPS = QUESTIONS.length + 1;

function loadDraft(): Brand {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    return raw ? normalizeBrand(JSON.parse(raw)) : EMPTY_BRAND;
  } catch {
    return EMPTY_BRAND;
  }
}

function loadStep(): number {
  const n = Number(localStorage.getItem(STORAGE_KEYS.interviewStep));
  return Number.isInteger(n) && n >= 0 && n < TOTAL_STEPS ? n : 0;
}

// 인터뷰를 마치면 로그인한 사용자의 가게(brands 행)로 저장합니다. 실패해도 결과 화면으로 넘어갑니다.
async function saveBrand(brand: Brand): Promise<void> {
  try {
    await fetch("/api/brand", {
      method: "POST",
      headers: { "content-type": "application/json", ...(await authHeader()) },
      body: JSON.stringify({ brand }),
      signal: AbortSignal.timeout(6_000),
    });
  } catch {
    // 저장 실패는 화면을 막지 않습니다.
  }
}

const inputClass =
  "w-full rounded-2xl border border-ink/15 bg-white px-4 py-4 text-lg placeholder:text-ink/35 focus:border-point focus:outline-none focus:ring-2 focus:ring-point/30";

export default function InterviewForm() {
  const router = useRouter();
  const [answers, setAnswers] = useState<Brand>(loadDraft);
  const [step, setStep] = useState<number>(loadStep);
  const firstFieldRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  // 다른 화면에서 "가게 정보 없음"으로 보내졌는지
  const [needBrand] = useState(
    () => new URLSearchParams(window.location.search).get("need") === "brand",
  );
  const [saving, setSaving] = useState(false);

  const isBasic = step === 0;
  const question = isBasic ? null : QUESTIONS[step - 1];
  const isLast = step === TOTAL_STEPS - 1;
  const canNext = isBasic
    ? BASIC_FIELDS.every((f) => f.optional || answers[f.key].trim())
    : answers[question!.key].trim().length > 0;
  const progress = Math.round(((step + 1) / TOTAL_STEPS) * 100);

  // 입력할 때마다 저장 → 새로고침해도 유지
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.interviewDraft, JSON.stringify(answers));
  }, [answers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.interviewStep, String(step));
    firstFieldRef.current?.focus({ preventScroll: true });
  }, [step]);

  function update(key: BrandField, value: string) {
    setAnswers((a) => ({ ...a, [key]: value }));
  }

  function handleNext() {
    if (!canNext || saving) return;
    if (isLast) {
      setSaving(true);
      saveBrand(answers).then(() => router.push("/result"));
      return;
    }
    setStep((s) => s + 1);
  }

  function handleBack() {
    if (step > 0) setStep((s) => s - 1);
  }

  return (
    <>
      <div className="pt-6">
        <div className="flex items-center justify-between text-base">
          <span className="font-semibold text-point-strong">
            {isBasic ? "기본 정보" : `질문 ${step} / ${QUESTIONS.length}`}
          </span>
          <span className="text-ink/50">약 5분</span>
        </div>
        <div
          className="mt-2 h-2 w-full overflow-hidden rounded-full bg-ink/10"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label="진행률"
        >
          <div
            className="h-full rounded-full bg-point transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <form
        className="pt-8"
        onSubmit={(e) => {
          e.preventDefault();
          handleNext();
        }}
      >
        {isBasic ? (
          <>
            <h1 className="text-[24px] leading-snug font-bold">
              어떤 가게인지 알려 주세요
            </h1>
            {needBrand && (
              <p role="status" className="mt-3 rounded-xl bg-point-soft px-4 py-3 text-[16px] leading-relaxed text-ink/80">
                가게 정보를 먼저 만들어 주세요. 인터뷰를 마치면 대시보드와 브랜드 코치를 쓸 수 있어요.
              </p>
            )}
            <p className="mt-2 text-[17px] text-ink/60">
              문장에 들어갈 기본 정보예요.
            </p>
            <div className="mt-6 flex flex-col gap-5">
              {BASIC_FIELDS.map((f, i) => (
                <label key={f.key} htmlFor={`f-${f.key}`} className="block">
                  <span className="mb-2 block text-base font-semibold">
                    {f.label}
                    {f.optional && (
                      <span className="ml-1 font-normal text-ink/50">(선택)</span>
                    )}
                  </span>
                  <input
                    id={`f-${f.key}`}
                    ref={i === 0 ? firstFieldRef : undefined}
                    type="text"
                    value={answers[f.key]}
                    placeholder={f.placeholder}
                    enterKeyHint={i === BASIC_FIELDS.length - 1 ? "next" : "enter"}
                    onChange={(e) => update(f.key, e.target.value)}
                    className={inputClass}
                  />
                </label>
              ))}
            </div>
          </>
        ) : (
          <>
            <label htmlFor={`q-${question!.key}`} className="block">
              <span className="block text-[24px] leading-snug font-bold">
                {question!.title}
              </span>
              <span className="mt-2 block text-[17px] text-ink/60">
                {question!.hint}
              </span>
            </label>
            <textarea
              key={question!.key}
              id={`q-${question!.key}`}
              ref={firstFieldRef}
              rows={4}
              value={answers[question!.key]}
              placeholder={question!.placeholder}
              onChange={(e) => update(question!.key, e.target.value)}
              className={`${inputClass} mt-6 resize-none`}
            />
          </>
        )}
        <p className="mt-3 text-sm text-ink/50">
          입력한 내용은 이 기기에 자동 저장됩니다.
        </p>
        {/* Enter로 다음 단계 */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>

      <BottomBar>
        {step > 0 && (
          <button type="button" onClick={handleBack} className={secondaryButton}>
            이전
          </button>
        )}
        <button
          type="button"
          onClick={handleNext}
          disabled={!canNext || saving}
          className={primaryButton}
        >
          {isLast ? (saving ? "저장하는 중…" : "진단 결과 보기") : "다음"}
        </button>
      </BottomBar>
    </>
  );
}
