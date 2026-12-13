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
} from "@/lib/questions";
import PhotoButton from "@/components/PhotoButton";
import { loadCaptures, MAX_CAPTURES, saveCaptures } from "@/lib/captures";
import { fileToDataUrl, readCaptureFile } from "@/lib/photo";
import {
  answerOf,
  composeBrand,
  isAnswered,
  OTHER,
  seedSurvey,
  SURVEY,
  type Survey,
  type SurveyAnswer,
} from "@/lib/survey";
import type { Brand, BrandField } from "@/types";

// 0단계 = 기본 정보, 1~10단계 = 질문, 마지막 = 실제 숫자 3칸 + 지금 쓰는 글
const METRIC_STEP = SURVEY.length + 1;
const TOTAL_STEPS = SURVEY.length + 2;

function loadDraft(): Brand {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    return raw ? normalizeBrand(JSON.parse(raw)) : EMPTY_BRAND;
  } catch {
    return EMPTY_BRAND;
  }
}

function loadSurvey(): Survey {
  let raw: unknown = null;
  try {
    const v = localStorage.getItem(STORAGE_KEYS.survey);
    raw = v ? JSON.parse(v) : null;
  } catch {
    // 깨진 값은 버리고 예전 답에서 채움
  }
  return seedSurvey(raw, loadDraft());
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

/** 진단 시작 전 안내: 진단을 마치면 받는 것 */
const RESULTS = [
  "내 가게 밀착 채널 매트릭스 위치",
  "유입·신뢰·전환 맞춤 점수",
  "시간·예산 여건에 딱 맞춘 이번 주 실행 방법 3가지",
];

const inputClass =
  "w-full rounded-2xl border border-ink/15 bg-white px-4 py-4 text-lg placeholder:text-ink/35 focus:border-point focus:outline-none focus:ring-2 focus:ring-point/30";

export default function InterviewForm() {
  const router = useRouter();
  const [answers, setAnswers] = useState<Brand>(loadDraft);
  const [step, setStep] = useState<number>(loadStep);
  const firstFieldRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const [survey, setSurvey] = useState<Survey>(loadSurvey);
  // 답하던 중이면 안내를 건너뛰고 이어서 합니다.
  const [started, setStarted] = useState(() => loadStep() > 0);
  const [reading, setReading] = useState(false);
  const [captureNote, setCaptureNote] = useState("");
  const [captures, setCaptures] = useState<string[]>(loadCaptures);
  // 다른 화면에서 "가게 정보 없음"으로 보내졌는지
  const [needBrand] = useState(
    () => new URLSearchParams(window.location.search).get("need") === "brand",
  );
  const [saving, setSaving] = useState(false);

  const isBasic = step === 0;
  const isMetrics = step === METRIC_STEP;
  const question = isBasic || isMetrics ? null : SURVEY[step - 1];
  const isLast = step === TOTAL_STEPS - 1;
  const canNext = isBasic
    ? BASIC_FIELDS.every((f) => f.optional || answers[f.key].trim())
    : isMetrics
      ? METRIC_FIELDS.every((f) => /^\d+$/.test(answers[f.key].trim())) &&
        Array.from(answers.profile_text).length <= PROFILE_TEXT_MAX
      : isAnswered(survey, question!.id);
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

  function answer(next: SurveyAnswer) {
    const all = { ...survey, [question!.id]: next };
    setSurvey(all);
    localStorage.setItem(STORAGE_KEYS.survey, JSON.stringify(all));
    setAnswers((a) => composeBrand(a, all));
  }

  function pickOption(option: string) {
    const now = answerOf(survey, question!.id);
    if (question!.type === "single") {
      // '기타'를 다시 눌러도 적던 글은 남깁니다.
      return answer({
        picks: [option],
        text: option === OTHER ? now.text : "",
      });
    }
    const has = now.picks.includes(option);
    let picks = has
      ? now.picks.filter((p) => p !== option)
      : [...now.picks, option];
    // '거의 안 함'은 다른 채널과 함께 고를 수 없습니다.
    if (!has) {
      picks =
        option === "거의 안 함"
          ? [option]
          : picks.filter((p) => p !== "거의 안 함");
    }
    answer({ picks, text: picks.includes(OTHER) ? now.text : "" });
  }

  function keepCaptures(next: string[]) {
    setCaptures(next);
    return saveCaptures(next);
  }

  // 첨부(진단 AI가 읽음) + 보이는 숫자·프로필 문구 자동 채우기
  async function addCapture(file: File) {
    if (captures.length >= MAX_CAPTURES) return;
    setReading(true);
    setCaptureNote("");
    try {
      if (!keepCaptures([...captures, await fileToDataUrl(file)])) {
        setCaptureNote(
          "사진을 이 기기에 저장하지 못했어요. 이 화면에서 새로고침하면 사라질 수 있어요.",
        );
      }
    } catch {
      setReading(false);
      setCaptureNote("사진 파일을 열 수 없어요. JPG·PNG 캡처를 올려 주세요.");
      return;
    }
    const r = await readCaptureFile<{
      uploadsWeek: number | null;
      views30: number | null;
      inquiries30: number | null;
      profileText: string;
    }>("onboard", file);
    setReading(false);
    if (!r.ok) {
      setCaptureNote(`사진은 첨부했어요. ${r.message}`);
      return;
    }
    const d = r.reading;
    const patch: Partial<Brand> = {};
    if (d.uploadsWeek !== null) patch.uploads_week = String(d.uploadsWeek);
    if (d.views30 !== null) patch.views_30d = String(d.views30);
    if (d.inquiries30 !== null) patch.inquiries_30d = String(d.inquiries30);
    if (d.profileText) patch.profile_text = d.profileText;
    setAnswers((a) => ({ ...a, ...patch }));
    const found = [
      patch.uploads_week && "업로드 횟수",
      patch.views_30d && "조회수",
      patch.inquiries_30d && "문의 수",
      patch.profile_text && "프로필 문구",
    ].filter(Boolean);
    setCaptureNote(
      found.length
        ? `사진을 첨부하고 ${found.join("·")}를 채웠어요. 맞는지 확인해 주세요.`
        : "사진을 첨부했어요. 채울 숫자는 찾지 못해 직접 적어 주세요.",
    );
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

  if (!started) {
    return (
      <>
        <section className="mt-6 rounded-2xl border border-line bg-white p-6 shadow-sm">
          <p className="text-[13px] font-semibold text-point-strong">
            1:1 마케팅 밀착 진단
          </p>
          <h1 className="mt-1 text-[22px] leading-snug font-bold">
            시작하기 전에 알려 드려요
          </h1>
          {needBrand && (
            <p
              role="status"
              className="mt-3 rounded-xl bg-point-soft px-4 py-3 text-[16px] leading-relaxed text-ink/80"
            >
              가게 정보를 먼저 만들어 주세요. 진단을 마치면 대시보드와 밀착 코치
              챗봇을 쓸 수 있어요.
            </p>
          )}
          <p className="mt-3 text-[17px] leading-relaxed text-ink/75">
            사장님 가게에 꼭 맞는 밀착 마케팅과 실제 매출로 이어지는 실행 방법을
            찾기 위해 10가지 핵심 질문을 드립니다. 시간과 예산 여건까지 꼼꼼히
            알려주세요. (약 3~5분 소요)
          </p>
          <p className="mt-2 text-[15px] text-ink/55">
            채널 프로필·통계 캡처가 있으면 준비해 주세요. 마지막 단계에서 2장까지
            올릴 수 있어요(선택).
          </p>
          <h2 className="mt-6 text-base font-bold">진단을 마치면 받는 것</h2>
          <ol className="mt-3 flex flex-col gap-2">
            {RESULTS.map((r, i) => (
              <li
                key={r}
                className="flex items-center gap-3 rounded-xl bg-mint-soft px-4 py-3 text-[16px]"
              >
                <span className="font-bold text-point-strong">
                  {["①", "②", "③"][i]}
                </span>
                {r}
              </li>
            ))}
          </ol>
        </section>
        <BottomBar>
          <button
            type="button"
            onClick={() => setStarted(true)}
            className={primaryButton}
          >
            밀착 진단 시작하기
          </button>
        </BottomBar>
      </>
    );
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
                : `질문 ${step} / ${SURVEY.length}`}
          </span>
          <span className="text-ink/50">약 3~5분 · 10문항</span>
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
                가게 정보를 먼저 만들어 주세요. 인터뷰를 마치면 대시보드와 밀착
                코치 챗봇을 쓸 수 있어요.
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
            <fieldset className="mt-4 rounded-2xl border border-line bg-white p-4">
              <legend className="sr-only">채널 캡처 첨부</legend>
              <p className="text-base font-semibold">
                내 채널 프로필·통계 캡처 올리기
                <span className="ml-1 font-normal text-ink/50">
                  (최대 {MAX_CAPTURES}장, 선택)
                </span>
              </p>
              <p className="mt-1 text-[15px] text-ink/60">
                진단 AI가 캡처를 읽고 지금 계정 상태·문제점과 실행 방법을 더
                정확하게 알려 드려요.
              </p>
              {captures.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-3">
                  {captures.map((src, i) => (
                    <li key={i} className="flex flex-col items-center gap-1">
                      {/* 기기에 있는 data URL 미리보기라 next/image 를 쓰지 않습니다 */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`첨부한 캡처 ${i + 1}`}
                        className="h-32 w-24 rounded-xl border border-line bg-bg object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          keepCaptures(captures.filter((_, j) => j !== i));
                          setCaptureNote("");
                        }}
                        className="h-8 px-2 text-sm text-ink/60 underline"
                      >
                        {i + 1}번 빼기
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {captures.length < MAX_CAPTURES && (
                <PhotoButton
                  label={`캡처 사진 올리기 (${captures.length}/${MAX_CAPTURES})`}
                  onPick={addCapture}
                  busy={reading}
                  className="mt-3 w-full"
                />
              )}
              <p className="mt-2 text-sm text-ink/50">
                손님 이름·댓글·DM이 보이는 부분은 가려 주세요. 사진은 이 기기에
                두고 진단할 때만 AI에게 보내며, 서버에 저장하지 않아요.
              </p>
              {captureNote && (
                <p
                  role="status"
                  className="mt-2 rounded-xl bg-point-soft px-4 py-3 text-[15px]"
                >
                  {captureNote}
                </p>
              )}
            </fieldset>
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
          <fieldset key={question!.id}>
            <legend className="text-[24px] leading-snug font-bold">
              {question!.title}
              {question!.optional && (
                <span className="ml-1 text-base font-normal text-ink/50">
                  (선택)
                </span>
              )}
            </legend>
            <p className="mt-2 text-[17px] text-ink/60">{question!.hint}</p>
            {question!.options && (
              <div className="mt-6 flex flex-col gap-3">
                {question!.options.map((o) => {
                  const on = answerOf(survey, question!.id).picks.includes(o);
                  return (
                    <label
                      key={o}
                      className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border bg-white px-4 text-lg ${on ? "border-point ring-2 ring-point/30" : "border-ink/15"}`}
                    >
                      <input
                        type={
                          question!.type === "single" ? "radio" : "checkbox"
                        }
                        name={question!.id}
                        checked={on}
                        onChange={() => pickOption(o)}
                        className="h-5 w-5 accent-[#10b981]"
                      />
                      {o}
                    </label>
                  );
                })}
              </div>
            )}
            {question!.type === "text" && (
              <textarea
                ref={firstFieldRef}
                aria-label={question!.title}
                rows={4}
                value={answerOf(survey, question!.id).text}
                placeholder={question!.placeholder}
                maxLength={400}
                onChange={(e) => answer({ picks: [], text: e.target.value })}
                className={`${inputClass} mt-6 resize-none`}
              />
            )}
            {answerOf(survey, question!.id).picks.includes(OTHER) && (
              <input
                type="text"
                autoFocus
                aria-label="기타 직접 입력"
                value={answerOf(survey, question!.id).text}
                placeholder="직접 입력해 주세요"
                maxLength={100}
                onChange={(e) =>
                  answer({
                    ...answerOf(survey, question!.id),
                    text: e.target.value,
                  })
                }
                className={`${inputClass} mt-3`}
              />
            )}
          </fieldset>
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
