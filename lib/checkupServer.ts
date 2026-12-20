import "server-only";
import { normalizeCheckupProfile } from "@/lib/checkup";
import { createUserSupabase } from "@/lib/supabase/auth";
import type { CheckupProfileAnswers } from "@/types";

// 서버 전용: 로그인한 사용자의 가장 최근 /checkup 기록(profile jsonb)을 읽습니다.
// profile 안에 store(가게 기본 정보) · dna(비즈니스 DNA) · leanCanvas(비즈니스 캔버스)가 들어 있습니다.
// 사용자 토큰 + 공개 키(RLS)로 읽으므로 자기 기록만 보입니다. 실패해도 null(기능은 그대로 동작).

export interface LatestCheckupProfile {
  profile: CheckupProfileAnswers | null;
  createdAt: string;
}

export async function readLatestCheckupProfile(
  token: string,
): Promise<LatestCheckupProfile | null> {
  if (!token) return null;
  try {
    const { data, error } = await createUserSupabase(token)
      .from("checkups")
      .select("profile, created_at")
      .order("created_at", { ascending: false })
      .limit(1)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) {
      console.log(
        `[checkup-profile] 읽기 실패 reason="${`${error.code ?? ""} ${error.message}`.trim()}"`,
      );
      return null;
    }
    const row = ((data ?? []) as Record<string, unknown>[])[0];
    if (!row) return null;
    return {
      profile: normalizeCheckupProfile(row.profile),
      createdAt: typeof row.created_at === "string" ? row.created_at : "",
    };
  } catch (e) {
    console.log(
      `[checkup-profile] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return null;
  }
}
