"use client";

import { useEffect, useRef, useState } from "react";
import { primaryButton } from "@/components/BottomBar";
import { PreviewBanner } from "@/components/Paywall";
import { SAMPLE_BRAND, SAMPLE_COACH_EXAMPLES } from "@/lib/sample";
import { authHeader } from "@/lib/supabase/client";
import { announceRemaining } from "@/lib/usageEvents";
import { openPaywall, useEntitlement } from "@/lib/useEntitlement";
import type { ChatResponse, ChatSource } from "@/types";

const MAX_LENGTH = 300;
const EXAMPLES = [
  "이번 주 네이버 플레이스 유입이 줄었는데 뭐부터 손보면 좋을까요?",
  "리뷰 답글은 어떤 말투로 쓰면 좋아요?",
  "주말 이벤트 문구 만들어 줘",
];

type Turn =
  | { id: number; question: string; status: "loading" }
  | { id: number; question: string; status: "done"; data: ChatResponse }
  | { id: number; question: string; status: "error" };

const charCount = (s: string) => Array.from(s.trim()).length;

function isChatResponse(v: unknown): v is ChatResponse {
  const r = v as ChatResponse | null;
  return !!r && typeof r.answer === "string" && Array.isArray(r.sources) && typeof r.fallback === "boolean";
}

async function ask(question: string): Promise<ChatResponse | null> {
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", ...(await authHeader()) },
      body: JSON.stringify({ question }),
    });
    const data: unknown = await res.json();
    if (!isChatResponse(data)) return null;
    announceRemaining(data.remaining);
    return data;
  } catch {
    return null;
  }
}

function SourceCard({ source }: { source: ChatSource }) {
  return (
    <li className="rounded-xl border border-line bg-white px-4 py-3 shadow-sm">
      <span className="text-[12px] font-semibold text-mint-strong">
        {source.type === "case" ? "익명 사례" : "지난 글"}
      </span>
      <p className="mt-0.5 text-[14.5px] leading-snug">{source.title}</p>
      <p className="mt-1 text-[12px] text-ink/50">
        비슷한 정도 {Math.round(source.similarity * 100)}%
      </p>
    </li>
  );
}

function Answer({ turn, onRetry }: { turn: Turn; onRetry: (q: string) => void }) {
  if (turn.status === "loading") {
    return <p className="text-[14px] text-ink/50">기록을 찾아보고 있어요…</p>;
  }
  if (turn.status === "error" || turn.data.fallback) {
    return (
      <div className="rounded-2xl border border-line bg-white px-4 py-4 shadow-sm">
        <p className="text-[12px] font-semibold text-ink/50">연결 문제</p>
        <p className="mt-1 text-[15px] leading-relaxed">
          {turn.status === "done" ? turn.data.answer : "지금은 답을 만들지 못했어요. 잠시 뒤 다시 물어봐 주세요."}
        </p>
        {turn.status === "done" && turn.data.locked ? (
          <button
            type="button"
            onClick={() => openPaywall(turn.data.answer)}
            className="mt-3 h-10 rounded-xl bg-mint px-4 text-[13px] font-bold text-night"
          >
            30일 무료 쿠폰 입력하기
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onRetry(turn.question)}
            className="mt-3 h-11 rounded-xl border border-ink/15 px-4 text-[14px] font-semibold active:bg-ink/5"
          >
            다시 묻기
          </button>
        )}
      </div>
    );
  }
  const { answer, sources } = turn.data;
  if (turn.data.limitReached) {
    return (
      <div className="rounded-2xl border border-point/30 bg-point-soft px-4 py-4">
        <p className="text-[12px] font-semibold text-point-strong">오늘 횟수를 다 썼어요</p>
        <p className="mt-1 text-[15px] leading-relaxed text-ink/80">{answer}</p>
      </div>
    );
  }
  if (!sources.length) {
    return (
      <article className="w-full rounded-2xl rounded-tl-sm border border-line bg-white px-4 py-4 shadow-sm">
        <header className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-night font-mono text-[10px] font-bold text-mint">
            밀
          </span>
          <span className="text-[13px] font-bold">밀착코치</span>
          <span className="text-[11px] font-bold text-mint-strong">진단 기반</span>
        </header>
        <p className="mt-2 text-[15px] leading-relaxed text-ink/85">{answer}</p>
      </article>
    );
  }
  return (
    <article className="w-full rounded-2xl rounded-tl-sm border border-line bg-white px-4 py-4 shadow-sm">
      <header className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-night font-mono text-[10px] font-bold text-mint">
          밀
        </span>
        <span className="text-[13px] font-bold">밀착코치</span>
        <span className="text-[11px] font-bold text-mint-strong">진단 기반</span>
      </header>
      <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-wrap">{answer}</p>
      <p className="mt-4 text-[12px] font-semibold text-ink/50">근거로 쓴 글</p>
      <ul className="mt-2 flex flex-col gap-2">
        {sources.map((s, i) => (
          <SourceCard key={`${s.type}-${s.title}-${i}`} source={s} />
        ))}
      </ul>
    </article>
  );
}

export default function Coach() {
  const ent = useEntitlement();
  const locked = ent.status === "locked";
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);

  const count = charCount(input);
  const tooLong = count > MAX_LENGTH;
  const busy = turns.some((t) => t.status === "loading");

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  function send(raw: string) {
    if (locked) {
      openPaywall("밀착코치 질문은 30일 무료 쿠폰을 받은 계정(또는 유료 구독자)만 실행할 수 있어요.");
      return;
    }
    const question = raw.trim();
    const len = charCount(question);
    if (busy || len < 1 || len > MAX_LENGTH) return;
    const id = nextId.current++;
    setTurns((prev) => [...prev, { id, question, status: "loading" }]);
    setInput("");
    ask(question).then((data) => {
      setTurns((prev) =>
        prev.map((t) =>
          t.id !== id ? t : data ? { id, question, status: "done", data } : { id, question, status: "error" },
        ),
      );
    });
  }

  if (locked) {
    return (
      <div className="flex flex-col gap-4 pb-4">
        <PreviewBanner sampleName={SAMPLE_BRAND.name} />
        <div className="flex flex-col gap-3">
          {SAMPLE_COACH_EXAMPLES.map((ex) => (
            <div key={ex.q} className="flex flex-col gap-2">
              <p className="max-w-[85%] self-end rounded-2xl rounded-tr-sm bg-navy px-4 py-2.5 text-[13.5px] leading-relaxed text-white">
                {ex.q}
              </p>
              <article className="rounded-2xl rounded-tl-sm border border-line bg-white px-4 py-3.5 shadow-sm">
                <header className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-night font-mono text-[10px] font-bold text-mint">
                    밀
                  </span>
                  <span className="text-[13px] font-bold">밀착코치</span>
                  <span className="text-[11px] font-bold text-mint-strong">진단 기반 · 맛보기</span>
                </header>
                <p className="mt-2 rounded-xl bg-slate-50 px-3.5 py-3 text-[13.5px] leading-relaxed text-ink/80">
                  {ex.a}
                </p>
              </article>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => openPaywall("30일 무료 쿠폰을 입력하면 내 가게 기록을 근거로 밀착코치에게 바로 물어볼 수 있어요.")}
          className="h-13 min-h-[52px] w-full rounded-xl bg-navy text-[15px] font-bold text-white shadow-sm"
        >
          30일 무료 쿠폰으로 밀착코치에게 묻기 →
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="mt-4 rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-mint-soft px-2.5 py-0.5 text-[11px] font-bold text-mint-strong">
            오늘의 한 줄 처방
          </span>
          <span className="text-[11px] text-ink/45">가게 진단 맞춤</span>
        </div>
        <p className="mt-1.5 text-[14px] leading-snug font-bold">
          이번 주 1순위 채널부터 세팅 폼으로 채워 보세요
        </p>
        <button
          type="button"
          onClick={() => send(EXAMPLES[0])}
          className="mt-1.5 text-[12.5px] font-bold text-mint-strong hover:underline"
        >
          초안 바로 물어보기 →
        </button>
      </div>

      {turns.length === 0 && (
        <section className="mt-5">
          <p className="text-[13px] font-semibold text-ink/55">이렇게 물어보세요</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {EXAMPLES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => send(q)}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-[12px] font-semibold text-ink hover:border-navy"
              >
                {q}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="mt-5 flex flex-col gap-5">
        {turns.map((turn) => (
          <article key={turn.id} className="flex flex-col gap-2.5">
            <p className="max-w-[85%] self-end rounded-2xl rounded-tr-sm bg-navy px-4 py-2.5 text-[14px] leading-relaxed text-white">
              {turn.question}
            </p>
            <Answer turn={turn} onRetry={send} />
          </article>
        ))}
      </div>
      <div ref={endRef} className="h-52" aria-hidden />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="fixed inset-x-0 bottom-[64px] z-30 border-t border-line bg-white shadow-sm lg:bottom-0 lg:left-60"
      >
        <div className="mx-auto max-w-lg px-4 pt-2.5 pb-2.5">
          <label htmlFor="coach-input" className="sr-only">
            질문
          </label>
          <div className="flex items-center gap-2">
            <textarea
              id="coach-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={1}
              placeholder="가게 마케팅 고민을 편하게 물어보세요"
              className="min-h-11 flex-1 resize-none rounded-full border border-line bg-slate-50 px-4 py-2.5 text-[14px] leading-snug outline-none focus:border-navy focus:bg-white"
            />
            <button
              type="submit"
              disabled={busy || count < 1 || tooLong}
              className={`${primaryButton} !h-11 !w-11 !flex-none !rounded-full !px-0 !text-[13px]`}
            >
              ↑
            </button>
          </div>
          <p className={`mt-1 text-right text-[11px] ${tooLong ? "font-semibold text-red-700" : "text-ink/40"}`}>
            {tooLong ? `${MAX_LENGTH}자까지만 물어볼 수 있어요 (${count}자)` : `${count} / ${MAX_LENGTH}자`}
          </p>
        </div>
      </form>
    </>
  );
}
