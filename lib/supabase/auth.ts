import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabase } from "@/lib/supabase/server";

// Route Handler에서 로그인 토큰을 서버가 직접 확인합니다(화면 검사만 믿지 않음).

export interface AuthUser {
  id: string;
  /** 사용자 본인 권한으로 DB를 읽을 때 씁니다(RLS 적용). */
  token: string;
  /** 로그인 이메일(대표 계정 ADMIN_EMAILS 확인용). */
  email: string | null;
}

export async function getUserFromRequest(request: Request): Promise<AuthUser | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  try {
    const { data, error } = await createServerSupabase().auth.getUser(token);
    if (error || !data.user) return null;
    return { id: data.user.id, token, email: data.user.email ?? null };
  } catch {
    return null;
  }
}

/**
 * 공개 키 + 사용자 토큰으로 만든 클라이언트.
 * 비밀 키를 쓰지 않으므로 RLS가 그대로 적용됩니다 → 자기 행만 읽힙니다.
 */
export function createUserSupabase(token: string): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) throw new Error("Supabase 공개 설정이 비어 있음");
  return createClient(url, publishableKey, {
    global: { headers: { authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** 로그인한 사용자의 가게 id (없으면 null). 서버 전용 조회. */
export async function getUserBrandId(userId: string): Promise<string | null> {
  const { data, error } = await createServerSupabase()
    .from("brands")
    .select("id")
    .eq("user_id", userId)
    .abortSignal(AbortSignal.timeout(5_000))
    .maybeSingle();
  if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
  return (data?.id as string | undefined) ?? null;
}
