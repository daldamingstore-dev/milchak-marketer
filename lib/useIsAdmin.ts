"use client";

import { useEffect, useState } from "react";
import { authHeader } from "@/lib/supabase/client";

// [운영자 모드] 버튼을 보일지 정합니다(ADMIN_EMAILS 확인은 서버가 합니다).
// 버튼을 보여 주는 용도일 뿐이고, 운영자 데이터는 /api/admin/* 가 매번 다시 확인합니다.
export function useIsAdmin(signedIn: boolean): boolean {
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    authHeader()
      .then((headers) => fetch("/api/admin/check", { headers, cache: "no-store" }))
      .then((res) => res.json() as Promise<{ admin?: unknown }>)
      .then((data) => {
        if (alive) setAdmin(data.admin === true);
      })
      .catch(() => {
        if (alive) setAdmin(false);
      });
    return () => {
      alive = false;
    };
  }, [signedIn]);

  return signedIn && admin;
}
