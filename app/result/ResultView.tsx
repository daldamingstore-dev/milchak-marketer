"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { captureSignature, loadCaptures } from "@/lib/captures";
import { STORAGE_KEYS } from "@/lib/brand";
import { authHeader } from "@/lib/supabase/client";
import { announceRemaining } from "@/lib/usageEvents";
import { hasAnyAnswer, normalizeBrand } from "@/lib/questions";
import type { Brand, StatementResponse } from "@/types";
import {
  AeoSection,
  AccountSection,
  ActionsSection,
  BottleneckSection,
  ProfileSection,
  StatementsSection,
  MatrixSection,
} from "./ResultSections";

// /result: 인터뷰 답(+실제 숫자·붙여 넣은 글)으로 /api/statement 를 한 번 불러 6가지 결과를 보여 줍니다.
// 같은 답이면 이 기기에 저장한 결과를 다시 씁니다(예시가 섞인 결과는 저장하지 않아 다음에 다시 시도).

type State =
  | { status: "empty" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "limit"; message: string }
  | {
      status: "ready";
      data: StatementResponse & {
        report: NonNullable<StatementResponse["report"]>;
      };
    };

type Ready = Extract<State, { status: "ready" }>["data"];

function loadDraft(): Brand | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    if (!raw) return null;
    const b = normalizeBrand(JSON.parse(raw));
    return hasAnyAnswer(b) ? b : null;
  } catch {
    return null;
  }
}

function isShape(v: unknown): v is StatementResponse {
  const r = v as StatementResponse | null;
  return !!r && Array.isArray(r.statements) && typeof r.fallback === "boolean";
}

/** 6가지 결과가 다 들어 있는 응답인지(모양만 확인, 글은 손대지 않음) */
function isFull(v: unknown): v is Ready {
  const r = v as StatementResponse | null;
  return (
    isShape(r) &&
    r.statements.length > 0 &&
    r.statements.every((s) => typeof s?.text === "string") &&
    !!r.report &&
    !!r.report.bottleneck &&
    Array.isArray(r.report.weekly) &&
    r.report.weekly.length > 0 &&
    Array.isArray(r.report.aeo) &&
    typeof r.report.brief === "string"
  );
}

function loadCached(key: string): Ready | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.statementResult);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { key?: string; data?: unknown };
    return saved.key === key && isFull(saved.data) ? saved.data : null;
  } catch {
    return null;
  }
}

// 같은 답으로 동시에 두 번 부르지 않도록 진행 중인 요청을 공유합니다.
const inflight = new Map<string, Promise<State>>();

function requestDiagnosis(
  brand: string,
  captures: string[],
  body: string,
): Promise<State> {
  // body 는 저장·중복 확인용 키(답 + 캡처 표식). 사진 자체는 저장 키에 넣지 않습니다.
  const running = inflight.get(body);
  if (running) return running;
  const p = (async (): Promise<State> => {
    try {
      const res = await fetch("/api/statement", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(await authHeader()),
        },
        body: `{"brand":${brand},"captures":${JSON.stringify(captures)}}`,
      });
      const json: unknown = await res.json();
      if (!isShape(json)) return { status: "error" };
      announceRemaining(json.remaining);
      if (json.limitReached) {
        return {
          status: "limit",
          message: json.message ?? "오늘 쓸 수 있는 횟수를 모두 썼어요.",
        };
      }
      if (!isFull(json)) return { status: "error" };
      const anyExample =
        json.fallback || Object.values(json.report.examples).some(Boolean);
      if (!anyExample) {
        localStorage.setItem(
          STORAGE_KEYS.statementResult,
          JSON.stringify({ key: body, data: json }),
        );
      }
      try {
        localStorage.setItem(
          STORAGE_KEYS.lastResult,
          JSON.stringify({ key: body, data: json }),
        );
      } catch {
        // 저장 공간이 없어도 화면은 그대로
      }
      return { status: "ready", data: json };
    } catch {
      return { status: "error" };
    } finally {
      inflight.delete(body);
    }
  })();
  inflight.set(body, p);
  return p;
}

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${card} text-[16px] leading-relaxed text-ink/75`}>
      {children}
    </div>
  );
}

export default function ResultView() {
  const [draft] = useState(loadDraft);
  const [captures] = useState(loadCaptures);
  const brandJson = draft ? JSON.stringify(draft) : "";
  const cacheKey = draft ? brandJson + captureSignature(captures) : "";
  const [state, setState] = useState<State>(() => {
    if (!draft) return { status: "empty" };
    const cached = loadCached(cacheKey);
    return cached ? { status: "ready", data: cached } : { status: "loading" };
  });

  useEffect(() => {
    if (state.status !== "loading" || !cacheKey) return;
    let alive = true;
    requestDiagnosis(brandJson, captures, cacheKey).then((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
    };
  }, [state.status, brandJson, captures, cacheKey]);

  if (state.status === "empty") {
    return (
      <Notice>
        아직 인터뷰 답변이 없어요.{" "}
        <Link href="/interview" className="font-semibold underline">
          질문에 답하러 가기
        </Link>
      </Notice>
    );
  }
  if (state.status === "loading") {
    return (
      <div className={`${card} flex items-center gap-3`} role="status">
        <span className="h-3 w-3 animate-pulse rounded-full bg-mint" />
        <p className="text-[16px] text-ink/75">
          병목 진단 · 한 문장 · 소개글 · 이번 주 글감 · GEO (AI 검색 노출 점검)를 만드는
          중이에요. 최대 1분 걸려요.
        </p>
      </div>
    );
  }
  if (state.status === "limit") {
    return (
      <Notice>
        <b className="text-ink">오늘 횟수를 다 썼어요.</b> {state.message}
      </Notice>
    );
  }
  if (state.status === "error") {
    return (
      <Notice>
        연결이 끊겨 결과를 받지 못했어요.
        <button
          type="button"
          onClick={() => setState({ status: "loading" })}
          className="ml-3 h-10 rounded-xl bg-navy px-4 text-[15px] font-semibold text-white"
        >
          다시 시도
        </button>
      </Notice>
    );
  }

  const { data } = state;
  const { report } = data;
  const anyExample =
    data.fallback || Object.values(report.examples).some(Boolean);
  const noMetrics =
    report.bottleneck.metrics.uploadsWeek === null &&
    report.bottleneck.metrics.views30 === null;

  return (
    <div className="flex flex-col gap-5">
      {(anyExample || noMetrics) && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-[14px] text-amber-900">
          <span className="min-w-0 flex-1">
            {anyExample
              ? "AI가 일부 칸을 만들지 못해 '예시' 표시가 붙은 칸은 예시 가게의 글로 채웠어요. 우리 가게 진단이 아니에요."
              : "실제 숫자를 넣지 않아 병목 점수가 낮게 나왔어요. 숫자를 넣으면 더 정확해져요."}
          </span>
          {anyExample ? (
            <button
              type="button"
              onClick={() => setState({ status: "loading" })}
              className="h-9 rounded-lg bg-navy px-3 text-[13px] font-semibold text-white"
            >
              다시 진단하기
            </button>
          ) : (
            <Link
              href="/interview"
              className="h-9 rounded-lg bg-navy px-3 text-[13px] leading-9 font-semibold text-white"
            >
              숫자 넣기
            </Link>
          )}
        </div>
      )}

      <div className="grid items-start gap-5 md:grid-cols-2">
        <MatrixSection
          matrix={report.matrix}
          example={!!report.examples.matrix}
          className={`${card} md:col-span-2`}
        />
        <AccountSection
          account={report.account}
          className={`${card} md:col-span-2`}
        />
        <ActionsSection
          actions={report.actions}
          basic={!!report.examples.actions}
          className={`${card} md:col-span-2`}
        />
        <BottleneckSection
          report={report}
          className={`${card} md:col-span-2`}
        />
        <StatementsSection
          data={data}
          example={report.examples.statements}
          className={card}
        />
        <ProfileSection
          profile={report.profile}
          example={report.examples.profile}
          className={card}
        />
        <AeoSection
          aeo={report.aeo}
          brief={report.brief}
          example={report.examples.aeo}
          className={`${card} md:col-span-2`}
        />
        <Link
          href="/studio"
          className={`${card} group flex flex-wrap items-center gap-4 md:col-span-2 hover:border-navy`}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint-soft text-[20px]">
            ✍️
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold">
              이번 주 글감 {report.weekly.length}개와 브랜드 카드는 콘텐츠
              스튜디오에
            </span>
            <span className="block text-[14px] text-ink/60">
              인스타·블로그·스레드 완성 원고, 키워드, 1080×1080 카드 PNG 저장
            </span>
          </span>
          <span className="rounded-xl bg-navy px-4 py-2.5 text-[14px] font-semibold text-white group-hover:bg-slate-800">
            스튜디오 열기 →
          </span>
        </Link>
      </div>

      <p className="text-[13px] text-ink/50">
        AI 초안입니다. 대표가 확인한 뒤 사용하세요.
      </p>
    </div>
  );
}
