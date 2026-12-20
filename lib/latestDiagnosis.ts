import "server-only";
import { readActions } from "@/lib/actions";
import { readMatrix } from "@/lib/matrix";
import { createServerSupabase } from "@/lib/supabase/server";
import type { ChannelMatrix, LatestDiagnosis } from "@/types";

// diagnoses 표에서 내 가게의 가장 최근 진단 1건을 읽습니다(서버 전용, 읽기만).
// 저장 모양: statement_json {statements, recommended, bottleneck, matrix, profile, weekly, banned, examples, inputs}
//           aeo_json {items, brief}

const DB_TIMEOUT_MS = 5_000;

async function readLatestRow(brandId: string) {
  const db = createServerSupabase();
  const { data, error } = await db
    .from("diagnoses")
    .select("statement_json, aeo_json, rubric_json, created_at")
    .eq("brand_id", brandId)
    .order("created_at", { ascending: false })
    .limit(1)
    .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
  if (error)
    throw new Error(`diagnoses: ${error.code ?? ""} ${error.message}`.trim());
  return (data?.[0] ?? null) as Record<string, unknown> | null;
}

const obj = (v: unknown) =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : null;

export async function readLatestDiagnosis(
  brandId: string,
): Promise<LatestDiagnosis | null> {
  const row = await readLatestRow(brandId);
  if (!row) return null;
  const st = obj(row.statement_json) ?? {};
  const aeo = obj(row.aeo_json);
  return {
    at: typeof row.created_at === "string" ? row.created_at : "",
    statements: Array.isArray(st.statements)
      ? (st.statements as LatestDiagnosis["statements"])
      : [],
    recommended:
      typeof st.recommended === "string"
        ? (st.recommended as LatestDiagnosis["recommended"])
        : "A",
    rubric: (obj(row.rubric_json) as LatestDiagnosis["rubric"]) ?? null,
    bottleneck: (obj(st.bottleneck) as LatestDiagnosis["bottleneck"]) ?? null,
    matrix: readMatrix(st.matrix),
    actions: readActions(st.actions),
    profile: (obj(st.profile) as LatestDiagnosis["profile"]) ?? null,
    weekly: Array.isArray(st.weekly)
      ? (st.weekly as LatestDiagnosis["weekly"])
      : [],
    aeo: Array.isArray(aeo?.items) ? (aeo.items as LatestDiagnosis["aeo"]) : [],
    brief: typeof aeo?.brief === "string" ? aeo.brief : "",
  };
}

/** 밀착코치용: 최근 진단의 채널 매트릭스만. 실패하면 null(밀착코치은 그대로 동작). */
export async function readLatestMatrix(
  brandId: string,
): Promise<ChannelMatrix | null> {
  try {
    const row = await readLatestRow(brandId);
    return readMatrix(obj(row?.statement_json)?.matrix);
  } catch (e) {
    console.log(
      `[chat] 채널 처방 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return null;
  }
}
