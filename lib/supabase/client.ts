import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// 공개 키(publishable)만 쓰는 브라우저 클라이언트.
// 아직 화면에서 데이터를 읽는 용도로는 쓰지 않습니다(읽기는 서버 API를 거칩니다).
// 비밀 키는 여기서 절대 읽지 않습니다 — 서버용은 lib/supabase/server.ts.

let cached: SupabaseClient | null = null;

export function createBrowserSupabase(): SupabaseClient | null {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) return null;

  cached = createClient(url, publishableKey);
  return cached;
}
