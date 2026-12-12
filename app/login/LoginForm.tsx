"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { primaryButton, secondaryButton } from "@/components/BottomBar";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";

const MIN_PASSWORD = 6;

// 로그인 뒤 돌아갈 곳. 앱 안 경로만 허용합니다.
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/history";
}

// Supabase 오류를 그대로 보여 주지 않습니다(이메일·내부 메시지 노출 방지).
function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "이메일 또는 비밀번호가 맞지 않아요.";
  if (m.includes("email not confirmed")) return "메일 확인 링크를 먼저 눌러 주세요.";
  if (m.includes("rate limit") || m.includes("too many")) return "요청이 많아요. 잠시 뒤 다시 시도해 주세요.";
  if (m.includes("password")) return `비밀번호는 ${MIN_PASSWORD}자 이상으로 적어 주세요.`;
  if (m.includes("email")) return "이메일 주소를 다시 확인해 주세요.";
  return "지금은 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
}

type Notice = { kind: "error" | "info"; text: string } | null;

export default function LoginForm() {
  const router = useRouter();
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  // 이미 로그인했거나, 메일 확인 링크로 막 돌아온 경우 바로 이동
  useEffect(() => {
    if (auth.status === "in") router.replace(nextPath());
  }, [auth.status, router]);

  const passwordShort = password.length > 0 && password.length < MIN_PASSWORD;
  const canSubmit = !busy && email.trim().length > 0 && password.length >= MIN_PASSWORD;

  async function submit(mode: "login" | "signup") {
    // 6자 미만은 서버에 보내지 않습니다.
    if (password.length < MIN_PASSWORD) {
      setNotice({ kind: "error", text: `비밀번호는 ${MIN_PASSWORD}자 이상으로 적어 주세요.` });
      return;
    }
    const supabase = createBrowserSupabase();
    if (!supabase) {
      setNotice({ kind: "error", text: "지금은 로그인을 쓸 수 없어요. 관리자에게 알려 주세요." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setNotice({ kind: "error", text: friendlyError(error.message) });
        // 성공하면 useAuth가 'in'으로 바뀌어 위 effect가 이동시킵니다.
      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/login` },
        });
        if (error) setNotice({ kind: "error", text: friendlyError(error.message) });
        else {
          setPassword("");
          setNotice({ kind: "info", text: "가입 신청을 받았어요. 메일함에서 확인 링크를 눌러 주세요." });
        }
      }
    } catch {
      setNotice({ kind: "error", text: "지금은 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="pt-8 pb-10">
      <h1 className="text-[26px] leading-snug font-bold">로그인</h1>
      <p className="mt-2 text-[17px] text-ink/60">진단 결과와 가게 기록은 로그인한 뒤에 볼 수 있어요.</p>

      <form
        className="mt-8 flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit("login");
        }}
      >
        <label className="flex flex-col gap-2">
          <span className="text-[16px] font-semibold">이메일</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-14 rounded-2xl border border-ink/15 bg-white px-4 text-[17px] outline-none focus:border-point"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-[16px] font-semibold">비밀번호</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-14 rounded-2xl border border-ink/15 bg-white px-4 text-[17px] outline-none focus:border-point"
          />
          <span className={`text-[14px] ${passwordShort ? "font-semibold text-red-700" : "text-ink/50"}`}>
            {passwordShort ? `${MIN_PASSWORD}자 이상 적어 주세요 (${password.length}자)` : `${MIN_PASSWORD}자 이상`}
          </span>
        </label>

        {notice && (
          <p
            role={notice.kind === "error" ? "alert" : "status"}
            className={`rounded-xl px-4 py-3 text-[16px] leading-relaxed ${
              notice.kind === "error" ? "bg-red-50 text-red-800" : "bg-point-soft text-ink/80"
            }`}
          >
            {notice.text}
          </p>
        )}

        <div className="mt-2 flex flex-col gap-3">
          <button type="submit" disabled={!canSubmit} className={primaryButton}>
            {busy ? "처리하는 중…" : "로그인"}
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => submit("signup")}
            className={`${secondaryButton} disabled:opacity-40`}
          >
            회원가입
          </button>
        </div>
      </form>
    </section>
  );
}
