"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BottomBar, {
  primaryButton,
  secondaryButton,
} from "@/components/BottomBar";
import { STORAGE_KEYS } from "@/lib/brand";
import { EMPTY_BRAND, QUESTIONS } from "@/lib/questions";
import type { Brand } from "@/types";

function loadDraft(): Brand {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    if (!raw) return EMPTY_BRAND;
    return { ...EMPTY_BRAND, ...(JSON.parse(raw) as Partial<Brand>) };
  } catch {
    return EMPTY_BRAND;
  }
}

function loadStep(): number {
  const n = Number(localStorage.getItem(STORAGE_KEYS.interviewStep));
  return Number.isInteger(n) && n >= 0 && n < QUESTIONS.length ? n : 0;
}

export default function InterviewForm() {
  const router = useRouter();
  const [answers, setAnswers] = useState<Brand>(loadDraft);
  const [step, setStep] = useState<number>(loadStep);
  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  const question = QUESTIONS[step];
  const value = answers[question.key];
  const isLast = step === QUESTIONS.length - 1;
  const canNext = value.trim().length > 0;
  const progress = Math.round(((step + 1) / QUESTIONS.length) * 100);

  // 입력할 때마다 저장 → 새로고침해도 유지
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.interviewDraft, JSON.stringify(answers));
  }, [answers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.interviewStep, String(step));
    inputRef.current?.focus({ preventScroll: true });
  }, [step]);

  function handleNext() {
    if (!canNext) return;
    if (isLast) {
      // AI 호출은 아직 없음. 입력값은 그대로 두고 결과 화면으로 이동.
      router.push("/result");
      return;
    }
    setStep((s) => s + 1);
  }

  function handleBack() {
    if (step > 0) setStep((s) => s - 1);
  }

  const inputClass =
    "mt-6 w-full rounded-2xl border border-ink/15 bg-white px-4 py-4 text-lg placeholder:text-ink/35 focus:border-point focus:outline-none focus:ring-2 focus:ring-point/30";

  return (
    <>
      <div className="pt-6">
        <div className="flex items-center justify-between text-base">
          <span className="font-semibold text-point-strong">
            {step + 1} / {QUESTIONS.length}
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
        <label htmlFor={`q-${question.key}`} className="block">
          <span className="block text-[24px] leading-snug font-bold">
            {question.title}
          </span>
          <span className="mt-2 block text-[17px] text-ink/60">
            {question.hint}
          </span>
        </label>

        {question.multiline ? (
          <textarea
            key={question.key}
            id={`q-${question.key}`}
            ref={inputRef}
            rows={4}
            value={value}
            placeholder={question.placeholder}
            onChange={(e) =>
              setAnswers((a) => ({ ...a, [question.key]: e.target.value }))
            }
            className={`${inputClass} resize-none`}
          />
        ) : (
          <input
            key={question.key}
            id={`q-${question.key}`}
            ref={inputRef}
            type="text"
            value={value}
            placeholder={question.placeholder}
            enterKeyHint={isLast ? "done" : "next"}
            onChange={(e) =>
              setAnswers((a) => ({ ...a, [question.key]: e.target.value }))
            }
            className={inputClass}
          />
        )}
        <p className="mt-3 text-sm text-ink/50">
          입력한 내용은 이 기기에 자동 저장됩니다.
        </p>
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
          disabled={!canNext}
          className={primaryButton}
        >
          {isLast ? "진단 결과 보기" : "다음"}
        </button>
      </BottomBar>
    </>
  );
}
