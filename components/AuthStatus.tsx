"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";

// 상단: 로그인한 이메일 + [로그아웃]. 비로그인이면 [로그인] 링크.
export default function AuthStatus() {
  const auth = useAuth();
  const router = useRouter();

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
    router.replace("/login");
  }

  return (
    <div className="mx-auto flex h-10 max-w-md items-center justify-end gap-2 px-5">
      <span className="min-w-0 truncate text-[14px] text-ink/60">{auth.email}</span>
      <button
        type="button"
        onClick={logout}
        className="flex h-10 shrink-0 items-center px-2 text-[15px] font-semibold text-point-strong"
      >
        로그아웃
      </button>
    </div>
  );
}
