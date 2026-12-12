import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// 공개 키(publishable)만 쓰는 브라우저 클라이언트. 로그인 세션을 관리합니다.
// 데이터 읽기·쓰기는 서버 API를 거칩니다(이 클라이언트로 표를 직접 읽지 않음).
// 비밀 키는 여기서 절대 읽지 않습니다 — 서버용은 lib/supabase/server.ts(server-only).

let cached: SupabaseClient | null = null;

export function createBrowserSupabase(): SupabaseClient | null {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) return null;

  cached = createClient(url, publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return cached;
}

/** 서버 API에 보낼 로그인 토큰 헤더. 로그인 안 했으면 빈 객체. */
export async function authHeader(): Promise<Record<string, string>> {
  const supabase = createBrowserSupabase();
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { authorization: `Bearer ${token}` } : {};
}
