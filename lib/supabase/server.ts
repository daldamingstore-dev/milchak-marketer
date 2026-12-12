import "server-only"; // 클라이언트 컴포넌트에서 import 하면 빌드 오류가 납니다.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// 비밀 키(SUPABASE_SECRET_KEY)를 쓰는 서버 전용 클라이언트.
// Route Handler·서버 함수에서만 쓰고, 결과에서 필요한 값만 골라 응답합니다.
// 비밀 키는 RLS를 무시하므로 사용자 입력으로 조건을 만들 때 특히 조심합니다.

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupabaseConfigError";
  }
}

let cached: SupabaseClient | null = null;

export function createServerSupabase(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url) throw new SupabaseConfigError("NEXT_PUBLIC_SUPABASE_URL이 비어 있음");
  if (!secretKey) throw new SupabaseConfigError("SUPABASE_SECRET_KEY가 비어 있음");

  cached = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
