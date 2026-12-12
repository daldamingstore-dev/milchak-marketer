import { getUserFromRequest } from "@/lib/supabase/auth";
import { getRemaining } from "@/lib/usage";

// 오늘 남은 AI 호출 횟수 → { remaining, limit }
export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) {
    return Response.json({ remaining: 0, limit: 0 }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const { remaining, limit } = await getRemaining(user.id);
  return Response.json({ remaining, limit }, { headers: { "cache-control": "no-store" } });
}
