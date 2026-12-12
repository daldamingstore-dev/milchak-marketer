"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { STORAGE_KEYS } from "@/lib/brand";
import { authHeader, createBrowserSupabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";
import { USAGE_EVENT } from "@/lib/usageEvents";

// 상단: 오늘 남은 횟수 · 로그인한 이메일 · [로그아웃]. 비로그인이면 [로그인] 링크.

async function fetchRemaining(): Promise<number | null> {
  try {
    const res = await fetch("/api/usage", { headers: await authHeader(), cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { remaining?: unknown };
    return typeof data.remaining === "number" ? data.remaining : null;
  } catch {
    return null;
  }
}

export default function AuthStatus() {
  const auth = useAuth();
  const router = useRouter();
  const [remaining, setRemaining] = useState<number | null>(null);
  const signedIn = auth.status === "in";

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    fetchRemaining().then((n) => {
      if (alive) setRemaining(n);
    });
    const onUsage = (e: Event) => setRemaining((e as CustomEvent<number>).detail);
    window.addEventListener(USAGE_EVENT, onUsage);
    return () => {
      alive = false;
      window.removeEventListener(USAGE_EVENT, onUsage);
    };
  }, [signedIn]);

  if (auth.status === "loading" || auth.status === "unavailable") return null;

  if (auth.status === "out") {
    return (
      <div className="mx-auto flex h-10 max-w-md items-center justify-end px-5">
        <Link href="/login" className="flex h-10 items-center px-2 text-[15px] font-semibold text-point-strong">
          로그인
        </Link>
      </div>
    );
  }

  async function logout() {
    await createBrowserSupabase()?.auth.signOut();
    // 같은 기기에서 다른 계정이 이전 사람의 답변·결과를 보지 않도록 지웁니다.
    for (const key of Object.values(STORAGE_KEYS)) localStorage.removeItem(key);
    router.replace("/login");
  }

  return (
    <div className="mx-auto flex h-10 max-w-md items-center gap-2 px-5">
      <span className="shrink-0 text-[14px] font-semibold text-point-strong" aria-live="polite">
        {remaining === null ? "" : `오늘 남은 횟수 ${remaining}회`}
      </span>
      <span className="min-w-0 flex-1 truncate text-right text-[14px] text-ink/60">{auth.email}</span>
      <button
        type="button"
        onClick={logout}
        className="flex h-10 shrink-0 items-center px-1 text-[15px] font-semibold text-point-strong"
      >
        로그아웃
      </button>
    </div>
  );
}
