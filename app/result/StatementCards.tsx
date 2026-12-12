"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { STORAGE_KEYS } from "@/lib/brand";
import { copyText } from "@/lib/clipboard";
import { authHeader } from "@/lib/supabase/client";
import { announceRemaining } from "@/lib/usageEvents";
import { hasAnyAnswer, normalizeBrand } from "@/lib/questions";
import type {
  Brand,
  Statement,
  StatementResponse,
  StatementType,
} from "@/types";

const TYPE_NAMES: Record<StatementType, string> = {
  A: "고통 해결형",
  B: "철학형",
  C: "결과형",
};

type State =
  | { status: "empty" }
  | { status: "loading" }
  | { status: "error" }
  /** AI 호출이 실패해 문장이 없음(예시로 채우지 않음) */
  | { status: "failed" }
  /** 오늘 한도를 다 씀 */
  | { status: "limit"; message: string }
  | { status: "ready"; data: StatementResponse };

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

/** 실패·한도 응답도 같은 모양입니다(statements가 빈 배열). */
function isShape(v: unknown): v is StatementResponse {
  const r = v as StatementResponse | null;
  return !!r && Array.isArray(r.statements) && typeof r.fallback === "boolean";
}

/** 응답 모양만 확인합니다. 문장(text)은 손대지 않습니다. */
function isResponse(v: unknown): v is StatementResponse {
  const r = v as StatementResponse | null;
  return (
    !!r &&
    Array.isArray(r.statements) &&
    r.statements.length > 0 &&
    r.statements.every((s) => typeof s?.text === "string") &&
    typeof r.fallback === "boolean"
  );
}

function loadCached(key: string): StatementResponse | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.statementResult);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { key?: string; data?: unknown };
    return saved.key === key && isResponse(saved.data) ? saved.data : null;
  } catch {
    return null;
  }
}

// 같은 답변으로 동시에 두 번 부르지 않도록(개발 모드의 effect 이중 실행 등) 진행 중인 요청을 공유합니다.
const inflight = new Map<string, Promise<State>>();

/** body는 요청 JSON 문자열({brand}의 brand 부분)이자 캐시 키입니다. */
function requestStatements(body: string): Promise<State> {
  const running = inflight.get(body);
  if (running) return running;

  const p = (async (): Promise<State> => {
    try {
      const res = await fetch("/api/statement", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: `{"brand":${body}}`,
      });
      const json: unknown = await res.json();
      if (!isShape(json)) return { status: "error" };
      announceRemaining(json.remaining);
      if (json.limitReached) {
        return { status: "limit", message: json.message ?? "오늘 쓸 수 있는 횟수를 모두 썼어요." };
      }
      if (!isResponse(json)) return { status: "failed" };
      // 예시(fallback)는 저장하지 않아 다음에 다시 시도합니다.
      if (!json.fallback) {
        localStorage.setItem(
          STORAGE_KEYS.statementResult,
          JSON.stringify({ key: body, data: json }),
        );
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

export default function StatementCards() {
  const [draft] = useState(loadDraft);
  // 인터뷰 답변(Brand)이 곧 /api/statement 요청의 brand 입니다.
  const request = draft;
  const cacheKey = request ? JSON.stringify(request) : "";

  const [state, setState] = useState<State>(() => {
    if (!request) return { status: "empty" };
    const cached = loadCached(cacheKey);
    return cached ? { status: "ready", data: cached } : { status: "loading" };
  });

  useEffect(() => {
    if (state.status !== "loading" || !cacheKey) return;
    let alive = true;
    requestStatements(cacheKey).then((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
    };
  }, [state.status, cacheKey]);

  return (
    <div>
      <Body
        state={state}
        onRetry={() => setState({ status: "loading" })}
      />
      <p className="mt-5 text-sm text-ink/50">
        AI 초안입니다. 대표가 확인한 뒤 사용하세요.
      </p>
    </div>
  );
}

function Body({ state, onRetry }: { state: State; onRetry: () => void }) {
  if (state.status === "empty") {
    return (
      <p className="rounded-xl border border-dashed border-ink/15 p-4 text-base text-ink/60">
        아직 인터뷰 답변이 없어요.{" "}
        <Link href="/interview" className="font-semibold text-point-strong underline">
          6문항에 답하러 가기
        </Link>
      </p>
    );
  }

  if (state.status === "loading") {
    return (
      <p className="rounded-xl bg-point-soft p-4 text-base text-ink/70" role="status">
        한 문장 3안을 만드는 중이에요. 최대 20초 걸려요.
      </p>
    );
  }

  if (state.status === "limit") {
    return (
      <div className="rounded-xl border border-point/30 bg-point-soft p-4">
        <p className="text-base font-semibold text-point-strong">오늘 횟수를 다 썼어요</p>
        <p className="mt-1 text-base text-ink/80">{state.message}</p>
      </div>
    );
  }

  if (state.status === "failed") {
    return (
      <div className="rounded-xl border border-dashed border-ink/15 p-4">
        <p className="text-base text-ink/70">
          지금은 문장을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 h-12 rounded-xl border border-ink/15 bg-white px-5 text-base font-semibold active:bg-ink/5"
        >
          다시 시도
        </button>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="rounded-xl border border-dashed border-ink/15 p-4">
        <p className="text-base text-ink/70">
          연결이 끊겨 결과를 받지 못했어요.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 h-12 rounded-xl border border-ink/15 bg-white px-5 text-base font-semibold active:bg-ink/5"
        >
          다시 시도
        </button>
      </div>
    );
  }

  const { data } = state;
  const recommended =
    data.statements.find((s) => s.type === data.recommended) ??
    data.statements[0];

  return (
    <>
      {data.fallback && (
        <p className="mb-3 text-sm text-ink/50">지금은 예시를 보여 드려요</p>
      )}

      <div className="rounded-2xl bg-point-soft p-5">
        <p className="text-sm font-semibold text-point-strong">
          추천 · {recommended.type}안 {TYPE_NAMES[recommended.type] ?? ""}
        </p>
        <p className="mt-2 text-[22px] leading-snug font-bold select-all">
          {recommended.text}
        </p>
        <Meta s={recommended} />
        <CopyButton text={recommended.text} label={`추천 ${recommended.type}안`} />
      </div>

      <ul className="mt-4 flex flex-col gap-3">
        {data.statements.map((s) => (
          <li
            key={s.type}
            className="rounded-2xl border border-line bg-white shadow-sm p-5"
          >
            <p className="text-sm font-semibold text-ink/60">
              {s.type}안 {TYPE_NAMES[s.type] ?? ""}
              {s.type === recommended.type && (
                <span className="ml-2 rounded-full bg-point-soft px-2 py-0.5 text-point-strong">
                  추천
                </span>
              )}
            </p>
            <p className="mt-2 text-lg leading-snug font-bold select-all">
              {s.text}
            </p>
            <Meta s={s} />
            <CopyButton text={s.text} label={`${s.type}안`} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Meta({ s }: { s: Statement }) {
  return (
    <dl className="mt-3 flex flex-col gap-1 text-base text-ink/70">
      {s.use_when && (
        <div className="flex gap-2">
          <dt className="shrink-0 text-ink/50">쓰는 상황</dt>
          <dd>{s.use_when}</dd>
        </div>
      )}
      <div className="flex gap-2">
        <dt className="shrink-0 text-ink/50">점수</dt>
        <dd>{typeof s.score === "number" ? s.score : 0} / 20</dd>
      </div>
    </dl>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [result, setResult] = useState<"idle" | "done" | "fail">("idle");

  useEffect(() => {
    if (result === "idle") return;
    const t = setTimeout(() => setResult("idle"), 2000);
    return () => clearTimeout(t);
  }, [result]);

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={async () => setResult((await copyText(text)) ? "done" : "fail")}
        aria-label={`${label} 문장 복사`}
        className="flex h-12 w-full items-center justify-center rounded-xl border border-ink/15 bg-white text-base font-semibold active:bg-ink/5"
      >
        {result === "done" ? "복사했어요" : "복사"}
      </button>
      <p aria-live="polite" className="mt-1 min-h-5 text-sm text-ink/50">
        {result === "fail" && "복사가 안 됐어요. 문장을 길게 눌러 복사해 주세요."}
      </p>
    </div>
  );
}
