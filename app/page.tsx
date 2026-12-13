"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/supabase/useAuth";

// 첫 주소는 화면이 따로 없습니다. 로그인했으면 /history, 아니면 /login 으로 보냅니다.
// (로그인 세션이 브라우저에만 있어 브라우저에서 판단합니다.)
export default function Home() {
  const router = useRouter();
  const { status } = useAuth();

  useEffect(() => {
    if (status === "loading") return;
    router.replace(status === "in" ? "/history" : "/login");
  }, [status, router]);

  return (
    <p role="status" className="pt-24 text-center text-ink/60">
      불러오는 중…
    </p>
  );
}
