"use client";

import { useEffect, useRef, useState } from "react";
import { primaryButton } from "@/components/BottomBar";
import { authHeader } from "@/lib/supabase/client";
import { announceRemaining } from "@/lib/usageEvents";
import type { ChatResponse, ChatSource } from "@/types";

const MAX_LENGTH = 300;
const EXAMPLES = [
  "픽업 예약은 언제 어떻게 알렸었지?",
  "원두 이야기를 쓴 글이 있었나요?",
  "다른 카페는 출근길 손님을 어떻게 모았나요?",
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
    <li className="rounded-xl border border-line bg-white shadow-sm px-4 py-3">
      <span className="text-[13px] font-semibold text-point-strong">
        {source.type === "case" ? "익명 사례" : "지난 글"}
      </span>
      <p className="mt-0.5 text-[16px] leading-snug">{source.title}</p>
      <p className="mt-1 text-[13px] text-ink/50">
        비슷한 정도 {Math.round(source.similarity * 100)}%
      </p>
    </li>
  );
}

function Answer({ turn, onRetry }: { turn: Turn; onRetry: (q: string) => void }) {
  if (turn.status === "loading") {
    return <p className="text-[16px] text-ink/50">기록을 찾아보고 있어요…</p>;
  }
  // 실패(호출 오류): 다시 시도 안내
  if (turn.status === "error" || turn.data.fallback) {
    return (
      <div className="rounded-2xl border border-line bg-white shadow-sm px-4 py-4">
        <p className="text-[13px] font-semibold text-ink/50">연결 문제</p>
        <p className="mt-1 text-[17px] leading-relaxed">
          {turn.status === "done" ? turn.data.answer : "지금은 답을 만들지 못했어요. 잠시 뒤 다시 물어봐 주세요."}
        </p>
        <button
          type="button"
          onClick={() => onRetry(turn.question)}
          className="mt-3 h-11 rounded-xl border border-ink/15 px-4 text-[16px] font-semibold active:bg-ink/5"
        >
          다시 묻기
        </button>
      </div>
    );
  }
  const { answer, sources } = turn.data;
  // 오늘 한도를 다 씀: AI를 부르지 않았음
  if (turn.data.limitReached) {
    return (
      <div className="rounded-2xl border border-point/30 bg-point-soft px-4 py-4">
        <p className="text-[13px] font-semibold text-point-strong">오늘 횟수를 다 썼어요</p>
        <p className="mt-1 text-[17px] leading-relaxed text-ink/80">{answer}</p>
      </div>
    );
  }
  // 거부(근거 없음): 조용한 안내
  if (!sources.length) {
    return (
      <div className="rounded-2xl bg-ink/5 px-4 py-4">
        <p className="text-[13px] font-semibold text-ink/50">기록에서 찾지 못했어요</p>
        <p className="mt-1 text-[17px] leading-relaxed text-ink/80">{answer}</p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-point/30 bg-white px-4 py-4">
      <p className="text-[17px] leading-relaxed">{answer}</p>
      <p className="mt-4 text-[13px] font-semibold text-ink/50">근거로 쓴 글</p>
      <ul className="mt-2 flex flex-col gap-2">
        {sources.map((s, i) => (
          <SourceCard key={`${s.type}-${s.title}-${i}`} source={s} />
        ))}
      </ul>
    </div>
  );
}

export default function Coach() {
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
    const question = raw.trim();
    const len = charCount(question);
    if (busy || len < 1 || len > MAX_LENGTH) return; // 넘으면 AI를 부르지 않음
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

  return (
    <>
      {turns.length === 0 && (
        <section className="mt-6">
          <p className="text-[15px] font-semibold text-ink/60">이렇게 물어보세요</p>
          <div className="mt-3 flex flex-col gap-2">
            {EXAMPLES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => send(q)}
                className="min-h-14 rounded-2xl border border-ink/15 bg-white px-4 py-3 text-left text-[17px] active:bg-ink/5"
              >
                {q}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="mt-6 flex flex-col gap-6">
        {turns.map((turn) => (
          <article key={turn.id} className="flex flex-col gap-3">
            <p className="self-end rounded-2xl bg-point px-4 py-3 text-[17px] leading-relaxed text-white">
              {turn.question}
            </p>
            <Answer turn={turn} onRetry={send} />
          </article>
        ))}
      </div>
      <div ref={endRef} className="h-44" aria-hidden />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white shadow-sm lg:left-60"
      >
        <div className="mx-auto max-w-md px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <label htmlFor="coach-input" className="sr-only">
            질문
          </label>
          <textarea
            id="coach-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={2}
            placeholder="가게 기록에 대해 물어보세요"
            className="w-full resize-none rounded-2xl border border-ink/15 bg-white px-4 py-3 text-[17px] leading-snug outline-none focus:border-point"
          />
          <div className="mt-2 flex items-center gap-3">
            <p className={`flex-1 text-[14px] ${tooLong ? "font-semibold text-red-700" : "text-ink/50"}`}>
              {tooLong ? `${MAX_LENGTH}자까지만 물어볼 수 있어요 (${count}자)` : `${count} / ${MAX_LENGTH}자`}
            </p>
            <button
              type="submit"
              disabled={busy || count < 1 || tooLong}
              className={`${primaryButton} !h-12 !flex-none !px-6 !text-[17px]`}
            >
              묻기
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
