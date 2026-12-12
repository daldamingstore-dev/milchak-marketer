import { checkAdmin } from "@/lib/admin";

// 사이드바에 '의견함' 메뉴를 보일지 정하는 용도. → { admin: boolean }
// 운영자 이메일 목록은 내보내지 않습니다. 실제 목록 보호는 /api/admin/feedback 가 따로 합니다.
export async function GET(request: Request) {
  const admin = (await checkAdmin(request)) === "ok";
  return Response.json({ admin }, { headers: { "cache-control": "no-store" } });
}
