import { readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import type { DashboardData, DashboardRecentItem } from "@/types";

// 응답 모양(DashboardData)은 그대로 둡니다.
// recent(최근 콘텐츠)만 Supabase contents 표에서 읽고, 나머지 값은 아직 mock 입니다.
// DB를 못 읽으면 mock 전체로 화면을 엽니다.
const MOCK_PATH = path.join(process.cwd(), "data", "dashboard.mock.json");
const RECENT_LIMIT = 10;
const DB_TIMEOUT_MS = 5_000;

const EMPTY: DashboardData = {
  brandName: "",
  totalDiagnoses: 0,
  lastScore: 0,
  nextPlanned: 0,
  recent: [],
  source: "mock",
};

async function readMock(): Promise<DashboardData> {
  try {
    const data = JSON.parse(await readFile(MOCK_PATH, "utf-8")) as DashboardData;
    return { ...EMPTY, ...data, source: "mock" };
  } catch (e) {
    console.log(`[dashboard] mock 파일을 읽지 못함: ${e instanceof Error ? e.message : String(e)}`);
    return EMPTY;
  }
}

async function readRecentFromDb(): Promise<DashboardRecentItem[]> {
  const supabase = createServerSupabase();
  const { data, error } = await supabase
    .from("contents")
    .select("title, channel, planned_at")
    .eq("status", "발행됨")
    .order("planned_at", { ascending: false, nullsFirst: false })
    .limit(RECENT_LIMIT)
    .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));

  if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());

  // 응답 모양 유지: { id, title, at }. id 열은 읽지 않으므로 목록 순서로 매깁니다.
  return (data ?? []).map((row, i) => ({
    id: i + 1,
    title: typeof row.title === "string" ? row.title : "",
    at: typeof row.planned_at === "string" ? row.planned_at : "",
  }));
}

function reply(body: DashboardData, source: "db" | "mock") {
  return Response.json(body, {
    headers: {
      "cache-control": "no-store",
      "x-data-source": source,
    },
  });
}

export async function GET() {
  // 요청마다 새로 읽습니다(빌드 때 굳히지 않음).
  await connection();

  const mock = await readMock();
  const startedAt = Date.now();

  try {
    const recent = await readRecentFromDb(); // 빈 배열도 정상
    console.log(`[dashboard] source=db rows=${recent.length} ms=${Date.now() - startedAt}`);
    return reply({ ...mock, recent, source: "db" }, "db");
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    console.log(`[dashboard] source=mock ms=${Date.now() - startedAt} reason="${reason}"`);
    return reply(mock, "mock");
  }
}
