import { readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { createUserSupabase, getUserFromRequest } from "@/lib/supabase/auth";
import type { DashboardData, DashboardRecentItem } from "@/types";

// 응답 모양(DashboardData)은 그대로 둡니다.
// - 로그인 사용자: 사용자 토큰(공개 키)으로 읽어 RLS가 자기 행만 돌려줍니다. 예시(mock)는 쓰지 않고,
//   0건이면 0건 그대로. DB를 못 읽으면 503 → 화면이 "불러오지 못했어요"를 보여 줍니다.
// - 비로그인: 예시(mock)만 돌려줍니다(화면은 로그인 필요라 거의 쓰이지 않음).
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

const fail = (label: string, error: { code?: string; message: string } | null) => {
  if (error) throw new Error(`${label}: ${error.code ?? ""} ${error.message}`.trim());
};

async function readUserDashboard(token: string): Promise<DashboardData> {
  const db = createUserSupabase(token);
  const signal = () => AbortSignal.timeout(DB_TIMEOUT_MS);

  const [brand, diagCount, lastDiag, planned, recent] = await Promise.all([
    db.from("brands").select("name").abortSignal(signal()).maybeSingle(),
    db.from("diagnoses").select("id", { count: "exact", head: true }).abortSignal(signal()),
    db.from("diagnoses").select("score").order("created_at", { ascending: false })
      .limit(1).abortSignal(signal()),
    db.from("contents").select("id", { count: "exact", head: true }).eq("status", "예정")
      .abortSignal(signal()),
    db.from("contents").select("title, planned_at").eq("status", "발행됨")
      .order("planned_at", { ascending: false, nullsFirst: false })
      .limit(RECENT_LIMIT).abortSignal(signal()),
  ]);
  fail("brands", brand.error);
  fail("diagnoses", diagCount.error);
  fail("diagnoses", lastDiag.error);
  fail("contents", planned.error);
  fail("contents", recent.error);

  const items: DashboardRecentItem[] = (recent.data ?? []).map((row, i) => ({
    id: i + 1,
    title: typeof row.title === "string" ? row.title : "",
    at: typeof row.planned_at === "string" ? row.planned_at : "",
  }));
  const score = lastDiag.data?.[0]?.score;

  return {
    brandName: typeof brand.data?.name === "string" ? brand.data.name : "",
    totalDiagnoses: diagCount.count ?? 0,
    lastScore: typeof score === "number" ? score : 0,
    nextPlanned: planned.count ?? 0,
    recent: items,
    source: "db",
  };
}

function reply(body: DashboardData, source: "db" | "mock", status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-data-source": source,
    },
  });
}

export async function GET(request: Request) {
  // 요청마다 새로 읽습니다(빌드 때 굳히지 않음).
  await connection();

  const user = await getUserFromRequest(request);
  if (!user) return reply(await readMock(), "mock");

  const startedAt = Date.now();
  try {
    const data = await readUserDashboard(user.token);
    console.log(`[dashboard] source=db rows=${data.recent.length} ms=${Date.now() - startedAt}`);
    return reply(data, "db");
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    console.log(`[dashboard] 읽기 실패 ms=${Date.now() - startedAt} reason="${reason}"`);
    return reply({ ...EMPTY, source: "db" }, "db", 503);
  }
}
