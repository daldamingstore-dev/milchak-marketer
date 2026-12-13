import { connection } from "next/server";
import { readLatestDiagnosis } from "@/lib/latestDiagnosis";
import { getUserBrandId, getUserFromRequest } from "@/lib/supabase/auth";

// 내 가게의 가장 최근 진단(읽기 전용). /studio·/history 가 씁니다.
// → { ok, diagnosis: LatestDiagnosis | null }. 실패하면 ok:false 로 답하고 화면은 이 기기의 결과로 그립니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, diagnosis: null }, 401);
  try {
    const brandId = await getUserBrandId(user.id);
    if (!brandId) return json({ ok: true, diagnosis: null });
    return json({ ok: true, diagnosis: await readLatestDiagnosis(brandId) });
  } catch (e) {
    console.log(
      `[diagnosis/latest] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, diagnosis: null });
  }
}
