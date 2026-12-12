"use client";

import { useState } from "react";
import { authHeader } from "@/lib/supabase/client";
import { FEEDBACK_MAX_LENGTH, type FeedbackSource } from "@/lib/feedback";

// 한 줄 의견 입력칸. 로그인했으면 그 계정으로, 아니면 이름 없이 저장됩니다.

type Notice = { ok: boolean; text: string } | null;

export default function FeedbackBox({
  source,
  label,
  placeholder,
}: {
  source: FeedbackSource;
  label: string;
  placeholder: string;
}) {
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const length = Array.from(content.trim()).length;
  const tooLong = length > FEEDBACK_MAX_LENGTH;

  async function submit() {
    if (busy || length < 1 || tooLong) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ content: content.trim(), source }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      const ok = data.ok === true;
      setNotice({ ok, text: data.message ?? (ok ? "의견을 받았어요." : "지금은 저장하지 못했어요.") });
      if (ok) setContent("");
    } catch {
      setNotice({ ok: false, text: "지금은 저장하지 못했어요. 잠시 뒤 다시 보내 주세요." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor={`feedback-${source}`} className="text-[16px] font-semibold">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={`feedback-${source}`}
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={placeholder}
          className="h-12 min-w-0 flex-1 rounded-xl border border-ink/15 bg-white px-3 text-[16px] outline-none focus:border-point"
        />
        <button
          type="submit"
          disabled={busy || length < 1 || tooLong}
          className="h-12 shrink-0 rounded-xl bg-point px-4 text-[16px] font-semibold text-white disabled:bg-ink/15 disabled:text-ink/40"
        >
          {busy ? "보내는 중" : "보내기"}
        </button>
      </div>
      {tooLong && (
        <p className="text-[14px] font-semibold text-red-700">
          {FEEDBACK_MAX_LENGTH}자까지 적을 수 있어요 ({length}자)
        </p>
      )}
      {notice && (
        <p role="status" className={`text-[14px] ${notice.ok ? "text-point-strong" : "text-red-700"}`}>
          {notice.text}
        </p>
      )}
    </form>
  );
}
