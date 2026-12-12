"use client";

import { useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";

export type AuthState =
  | { status: "loading" }
  | { status: "in"; email: string }
  | { status: "out" }
  /** 공개 키 환경 변수가 없어 로그인을 쓸 수 없음 */
  | { status: "unavailable" };

/** 브라우저의 로그인 상태를 따라갑니다(공개 키 클라이언트). */
export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    const supabase = createBrowserSupabase();
    if (!supabase) {
      Promise.resolve().then(() => setState({ status: "unavailable" }));
      return;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      const s = data.session;
      setState(s ? { status: "in", email: s.user.email ?? "" } : { status: "out" });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      setState(session ? { status: "in", email: session.user.email ?? "" } : { status: "out" });
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}
