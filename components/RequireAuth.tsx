"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authHeader } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";

// 로그인한 사람만 children을 봅니다. 비로그인은 /login 으로 보냅니다.
// needBrand: 가게 정보(brands 행)가 없으면 /interview 로 보냅니다.
// (화면 검사는 편의용입니다. 데이터는 서버 API가 토큰을 다시 확인합니다.)

async function hasBrand(): Promise<boolean> {
  try {
    const res = await fetch("/api/brand", { headers: await authHeader(), cache: "no-store" });
    const data = (await res.json()) as { brand?: unknown; ok?: boolean };
    // 확인에 실패하면(ok=false) 막지 않고 보여 줍니다.
    return data.ok === false || data.brand !== null;
  } catch {
    return true;
  }
}

export default function RequireAuth({
  children,
  needBrand = false,
}: {
  children: React.ReactNode;
  needBrand?: boolean;
}) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [brandChecked, setBrandChecked] = useState(!needBrand);

  useEffect(() => {
    if (auth.status === "out" || auth.status === "unavailable") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (auth.status !== "in" || !needBrand) return;
    let alive = true;
    hasBrand().then((ok) => {
      if (!alive) return;
      if (ok) setBrandChecked(true);
      else router.replace("/interview?need=brand");
    });
    return () => {
      alive = false;
    };
  }, [auth.status, needBrand, pathname, router]);

  if (auth.status !== "in" || !brandChecked) {
    return <p className="pt-10 text-center text-ink/60">확인하는 중…</p>;
  }
  return <>{children}</>;
}
