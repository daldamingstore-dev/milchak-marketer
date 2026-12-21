"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { STORAGE_KEYS } from "@/lib/brand";
import { authHeader, createBrowserSupabase } from "@/lib/supabase/client";
import type { AuthState } from "@/lib/supabase/useAuth";
import { USAGE_EVENT } from "@/lib/usageEvents";

// 사이드바 아래: '남은 AI 횟수'(플랜별 월/체험 기간 한도) · 로그인한 이메일 · [로그아웃]. 비로그인이면 [로그인].

interface UsageInfo {
  remaining: number;
  limit: number;
  bonus: number;
  tokensAvailable: number;
  unlimited: boolean;
  scope: "trial" | "month" | "unlimited" | "locked";
}

async function fetchRemaining(): Promise<UsageInfo | null> {
  try {
    const res = await fetch("/api/usage", { headers: await authHeader(), cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      remaining?: unknown;
      limit?: unknown;
      bonus?: unknown;
      tokensAvailable?: unknown;
      unlimited?: unknown;
      scope?: unknown;
    };
    if (typeof data.remaining !== "number") return null;
    const scope =
      data.scope === "trial" ||
      data.scope === "month" ||
      data.scope === "unlimited" ||
      data.scope === "locked"
        ? data.scope
        : "month";
    return {
      remaining: data.remaining,
      limit: typeof data.limit === "number" ? data.limit : 0,
      bonus: typeof data.bonus === "number" ? data.bonus : 0,
      tokensAvailable:
        typeof data.tokensAvailable === "number" ? data.tokensAvailable : 0,
      unlimited: data.unlimited === true,
      scope,
    };
  } catch {
    return null;
  }
}

function usageHint(u: UsageInfo): string {
  if (u.scope === "unlimited") return "대표 계정은 AI 횟수 제한이 없어요.";
  if (u.scope === "trial") return "무료 체험 기간 동안 쓰는 AI 횟수예요.";
  if (u.scope === "month") return "이번 달 한도예요. 매월 1일(한국 시간)에 다시 채워져요.";
  return "이용권을 열면 AI 횟수가 채워져요.";
}

export default function AuthStatus({ auth }: { auth: AuthState }) {
  const router = useRouter();
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const signedIn = auth.status === "in";

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    fetchRemaining().then((u) => {
      if (alive) setUsage(u);
    });
    const onUsage = (e: Event) => {
      const n = (e as CustomEvent<number>).detail;
      setUsage((prev) =>
        prev
          ? { ...prev, remaining: n }
          : { remaining: n, limit: 0, bonus: 0, tokensAvailable: 0, unlimited: false, scope: "month" },
      );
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

  const ratio =
    usage && usage.limit > 0
      ? Math.max(0, Math.min(1, usage.remaining / (usage.limit + usage.bonus)))
      : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-line bg-white p-3 shadow-sm" aria-live="polite">
        <p className="text-[13px] text-ink/60">남은 AI 횟수</p>
        <p className="mt-0.5 text-[20px] leading-tight font-bold">
          {!usage
            ? "–"
            : usage.unlimited
              ? "무제한"
              : `${usage.remaining}회`}
          {usage && !usage.unlimited && usage.limit > 0 && (
            <span className="ml-1 text-[13px] font-medium text-ink/45">/ {usage.limit}회</span>
          )}
        </p>
        {usage && !usage.unlimited && usage.limit > 0 && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-mint" style={{ width: `${ratio * 100}%` }} />
          </div>
        )}
        {usage && <p className="mt-2 text-[12px] text-ink/45">{usageHint(usage)}</p>}
        {usage && !usage.unlimited && usage.bonus > 0 && (
          <p className="mt-1 text-[11.5px] font-semibold text-mint-strong tabular-nums">
            리셋권 보너스 +{usage.bonus}회 포함
          </p>
        )}
        <Link
          href="/referral"
          className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-mint-soft px-2.5 py-2 text-[12px] font-bold text-mint-strong transition hover:brightness-95"
        >
          <span>🎁 친구 초대 → AI 10회 리셋권</span>
          <span className="shrink-0 tabular-nums">
            {usage && usage.tokensAvailable > 0
              ? `${usage.tokensAvailable}장 보유`
              : "+10회"}
          </span>
        </Link>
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
