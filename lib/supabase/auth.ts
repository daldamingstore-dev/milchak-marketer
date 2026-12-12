import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";

// Route Handler에서 로그인 토큰을 서버가 직접 확인합니다(화면 검사만 믿지 않음).

export interface AuthUser {
  id: string;
}

export async function getUserFromRequest(request: Request): Promise<AuthUser | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  try {
    const { data, error } = await createServerSupabase().auth.getUser(token);
    if (error || !data.user) return null;
    return { id: data.user.id };
  } catch {
    return null;
  }
}
