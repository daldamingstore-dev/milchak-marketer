import "server-only";
import { getUserBrandId } from "@/lib/supabase/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import type { StatementResponse } from "@/types";

// 문장 3안 결과를 diagnoses 표에 1행 저장합니다(서버 전용, 비밀 키 클라이언트).
// - AI가 실제로 만든 결과(fallback=false)만 저장합니다. 예시·한도 초과·실패는 저장하지 않습니다.
// - 저장에 실패해도 화면 응답은 그대로 나갑니다(로그 한 줄만 남김).

/** 프롬프트를 바꾸면 이 값을 올려 진단끼리 비교할 때 구분합니다. */
export const STATEMENT_PROMPT_VERSION = "diagnosis-v2";

/** 총점(0~20): 루브릭 4칸 합. 루브릭이 모두 0이면 추천 문장의 점수. */
export function diagnosisScore(response: StatementResponse): number {
  const r = response.rubric;
  const sum = r.specific + r.voice + r.unique + r.actionable;
  if (sum > 0) return sum;
  const pick =
    response.statements.find((s) => s.type === response.recommended) ??
    response.statements[0];
  return typeof pick?.score === "number" ? pick.score : 0;
}

export async function saveDiagnosis(input: {
  userId: string;
  response: StatementResponse;
  model: string;
  /** 진단에 쓴 실제 숫자·붙여 넣은 글(DB 열 없이 statement_json 에 함께 둠) */
  inputs?: Record<string, string>;
}): Promise<void> {
  if (input.response.fallback || input.response.statements.length === 0) return;
  const startedAt = Date.now();
  try {
    const brandId = await getUserBrandId(input.userId);
    if (!brandId) {
      console.log(`[diagnosis] 저장 건너뜀 reason="가게 정보 없음"`);
      return;
    }
    const { statements, recommended, rubric, report } = input.response;
    const row = {
      brand_id: brandId,
      user_id: input.userId,
      prompt_version: STATEMENT_PROMPT_VERSION,
      model: input.model,
      statement_json: {
        statements,
        recommended,
        inputs: input.inputs ?? null,
        bottleneck: report?.bottleneck ?? null,
        matrix: report?.matrix ?? null,
        actions: report?.actions ?? null,
        account: report?.account ?? null,
        banned: report?.banned ?? null,
        profile: report?.profile ?? null,
        weekly: report?.weekly ?? null,
        examples: report?.examples ?? null,
      },
      aeo_json: report ? { items: report.aeo, brief: report.brief } : null,
      aeo_score: report ? report.aeo.filter((a) => a.done).length : null,
      rubric_json: rubric,
      score: diagnosisScore(input.response),
      // 일부 칸이 예시로 채워졌으면 partial
      status:
        report && Object.values(report.examples).some(Boolean)
          ? "partial"
          : "ok",
    };

    const db = createServerSupabase();
    let { error } = await db
      .from("diagnoses")
      .insert(row)
      .abortSignal(AbortSignal.timeout(5_000));
    // 005(user_id 열)를 아직 실행하지 않은 DB면 user_id 없이 한 번 더 저장합니다.
    if (error && (error.code === "PGRST204" || /user_id/.test(error.message))) {
      const { user_id: _omit, ...withoutUser } = row;
      void _omit;
      ({ error } = await db
        .from("diagnoses")
        .insert(withoutUser)
        .abortSignal(AbortSignal.timeout(5_000)));
    }
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    console.log(
      `[diagnosis] 저장 ok score=${row.score} ms=${Date.now() - startedAt}`,
    );
  } catch (e) {
    console.log(
      `[diagnosis] 저장 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
  }
}
