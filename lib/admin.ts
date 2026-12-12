import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";

// 운영자 확인: 로그인 토큰의 이메일이 ADMIN_EMAILS(쉼표로 구분)에 있어야 합니다.
// ADMIN_EMAILS 가 비어 있으면 아무도 운영자가 아닙니다(기본은 막힘).

export type AdminCheck = "ok" | "unauthenticated" | "forbidden";

function adminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

export async function checkAdmin(request: Request): Promise<AdminCheck> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return "unauthenticated";
  try {
    const { data, error } = await createServerSupabase().auth.getUser(token);
    if (error || !data.user) return "unauthenticated";
    const email = data.user.email?.toLowerCase() ?? "";
    return email && adminEmails().has(email) ? "ok" : "forbidden";
  } catch {
    return "unauthenticated";
  }
}
