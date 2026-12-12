"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { STORAGE_KEYS } from "@/lib/brand";
import { authHeader, createBrowserSupabase } from "@/lib/supabase/client";
import type { AuthState } from "@/lib/supabase/useAuth";
import { USAGE_EVENT } from "@/lib/usageEvents";

// 사이드바 아래: '오늘 남은 AI 횟수' 안내 · 로그인한 이메일 · [로그아웃]. 비로그인이면 [로그인].

async function fetchRemaining(): Promise<{ remaining: number; limit: number } | null> {
  try {
    const res = await fetch("/api/usage", { headers: await authHeader(), cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { remaining?: unknown; limit?: unknown };
    if (typeof data.remaining !== "number") return null;
    return { remaining: data.remaining, limit: typeof data.limit === "number" ? data.limit : 0 };
  } catch {
    return null;
  }
}

export default function AuthStatus({ auth }: { auth: AuthState }) {
  const router = useRouter();
  const [usage, setUsage] = useState<{ remaining: number; limit: number } | null>(null);
  const signedIn = auth.status === "in";

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    fetchRemaining().then((u) => {
      if (alive) setUsage(u);
    });
    const onUsage = (e: Event) => {
      const n = (e as CustomEvent<number>).detail;
      setUsage((prev) => ({ remaining: n, limit: prev?.limit ?? 0 }));
    };
    window.addEventListener(USAGE_EVENT, onUsage);
    return () => {
      alive = false;
      window.removeEventListener(USAGE_EVENT, onUsage);
    };
  }, [signedIn]);

  if (auth.status === "loading" || auth.status === "unavailable") return null;

  if (auth.status === "out") {
    return (
      <Link
        href="/login"
        className="flex h-11 items-center justify-center rounded-xl bg-navy text-[15px] font-semibold text-white"
      >
        로그인
      </Link>
    );
  }

  async function logout() {
    await createBrowserSupabase()?.auth.signOut();
    // 같은 기기에서 다른 계정이 이전 사람의 답변·결과를 보지 않도록 지웁니다.
    for (const key of Object.values(STORAGE_KEYS)) localStorage.removeItem(key);
    router.replace("/login");
  }

  const ratio = usage && usage.limit > 0 ? Math.max(0, Math.min(1, usage.remaining / usage.limit)) : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-line bg-white p-3 shadow-sm" aria-live="polite">
        <p className="text-[13px] text-ink/60">오늘 남은 AI 횟수</p>
        <p className="mt-0.5 text-[20px] leading-tight font-bold">
          {usage ? `${usage.remaining}회` : "–"}
          {usage && usage.limit > 0 && (
            <span className="ml-1 text-[13px] font-medium text-ink/45">/ {usage.limit}회</span>
          )}
        </p>
        {usage && usage.limit > 0 && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-mint" style={{ width: `${ratio * 100}%` }} />
          </div>
        )}
        <p className="mt-2 text-[12px] text-ink/45">매일 00시(한국 시간)에 다시 채워져요.</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[13px] text-ink/60">{auth.email}</span>
        <button
          type="button"
          onClick={logout}
          className="h-9 shrink-0 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold text-ink active:bg-bg"
        >
          로그아웃
        </button>
      </div>
    </div>
  );
}
