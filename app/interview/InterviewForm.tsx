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
  METRIC_FIELDS,
  normalizeBrand,
  PROFILE_TEXT_MAX,
  QUESTIONS,
} from "@/lib/questions";
import type { Brand, BrandField } from "@/types";

// 0단계 = 기본 정보, 1~6단계 = 질문, 마지막 = 실제 숫자 3칸 + 지금 쓰는 글
const METRIC_STEP = QUESTIONS.length + 1;
const TOTAL_STEPS = QUESTIONS.length + 2;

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
  const isMetrics = step === METRIC_STEP;
  const question = isBasic || isMetrics ? null : QUESTIONS[step - 1];
  const isLast = step === TOTAL_STEPS - 1;
  const canNext = isBasic
    ? BASIC_FIELDS.every((f) => f.optional || answers[f.key].trim())
    : isMetrics
      ? METRIC_FIELDS.every((f) => /^\d+$/.test(answers[f.key].trim())) &&
        Array.from(answers.profile_text).length <= PROFILE_TEXT_MAX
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
            {isBasic
              ? "기본 정보"
              : isMetrics
                ? "실제 숫자"
                : `질문 ${step} / ${QUESTIONS.length}`}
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
              <p
                role="status"
                className="mt-3 rounded-xl bg-point-soft px-4 py-3 text-[16px] leading-relaxed text-ink/80"
              >
                가게 정보를 먼저 만들어 주세요. 인터뷰를 마치면 대시보드와
                밀착 코치 챗봇을 쓸 수 있어요.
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
                      <span className="ml-1 font-normal text-ink/50">
                        (선택)
                      </span>
                    )}
                  </span>
                  <input
                    id={`f-${f.key}`}
                    ref={i === 0 ? firstFieldRef : undefined}
                    type="text"
                    value={answers[f.key]}
                    placeholder={f.placeholder}
                    enterKeyHint={
                      i === BASIC_FIELDS.length - 1 ? "next" : "enter"
                    }
                    onChange={(e) => update(f.key, e.target.value)}
                    className={inputClass}
                  />
                </label>
              ))}
            </div>
          </>
        ) : isMetrics ? (
          <>
            <h1 className="text-[24px] leading-snug font-bold">
              지금 숫자를 알려 주세요
            </h1>
            <p className="mt-2 text-[17px] text-ink/60">
              유입·신뢰·전환 병목을 이 숫자로 채점해요. 모르면 0을 적어 주세요.
            </p>
            <div className="mt-6 flex flex-col gap-5">
              {METRIC_FIELDS.map((f, i) => (
                <label key={f.key} htmlFor={`m-${f.key}`} className="block">
                  <span className="mb-2 block text-base font-semibold">
                    {f.label}
                  </span>
                  <span className="flex items-center gap-2">
                    <input
                      id={`m-${f.key}`}
                      ref={i === 0 ? firstFieldRef : undefined}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={answers[f.key]}
                      placeholder={f.placeholder}
                      onChange={(e) =>
                        update(
                          f.key,
                          e.target.value.replace(/[^0-9]/g, "").slice(0, 7),
                        )
                      }
                      className={inputClass}
                    />
                    <span className="shrink-0 text-base text-ink/60">
                      {f.unit}
                    </span>
                  </span>
                </label>
              ))}
              <label htmlFor="m-profile_text" className="block">
                <span className="mb-1 block text-base font-semibold">
                  지금 쓰는 인스타·지도 프로필 문구 또는 최근 올린 글 1개
                  <span className="ml-1 font-normal text-ink/50">(선택)</span>
                </span>
                <span className="mb-2 block text-[15px] text-ink/55">
                  붙여 넣으면 타깃·문제 해결·행동 유도·금지어를 점검해요.
                </span>
                <textarea
                  id="m-profile_text"
                  rows={5}
                  value={answers.profile_text}
                  placeholder="예) 구미 신평동 출근길 커피 ☕ 미리 주문하면 바로 픽업! DM 주세요"
                  onChange={(e) => update("profile_text", e.target.value)}
                  className={`${inputClass} resize-none`}
                />
                <span
                  className={`mt-1 block text-right text-sm ${Array.from(answers.profile_text).length > PROFILE_TEXT_MAX ? "font-semibold text-red-700" : "text-ink/45"}`}
                >
                  {Array.from(answers.profile_text).length} / {PROFILE_TEXT_MAX}
                  자
                </span>
              </label>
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
          <button
            type="button"
            onClick={handleBack}
            className={secondaryButton}
          >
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
