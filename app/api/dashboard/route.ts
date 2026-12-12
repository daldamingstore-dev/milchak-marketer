import { readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";

// DB 연결 전: data/dashboard.mock.json 을 그대로 돌려줍니다.
// 6주차에 supabase 조회로 바꿀 때도 응답 모양(DashboardData)은 유지합니다.
const MOCK_PATH = path.join(process.cwd(), "data", "dashboard.mock.json");

export async function GET() {
  // 빌드 때 굳히지 않고 요청마다 파일을 읽습니다(mock 파일을 고치면 바로 반영).
  await connection();

  try {
    const body = await readFile(MOCK_PATH, "utf-8");
    JSON.parse(body); // 잘못된 JSON이면 500으로 처리
    return new Response(body, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-data-source": "mock",
      },
    });
  } catch {
    return Response.json(
      { error: "대시보드 데이터를 읽지 못했습니다." },
      { status: 500, headers: { "x-data-source": "mock" } },
    );
  }
}
