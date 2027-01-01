import "server-only";
import { normalizeCheckupProfile } from "@/lib/checkup";
import { readCheckupRecord } from "@/lib/checkup";
import { createUserSupabase } from "@/lib/supabase/auth";
import type {
  CheckupProfileAnswers,
  CheckupRecord,
  CheckupScores,
} from "@/types";

// 서버 전용: 로그인한 사용자의 가장 최근 /checkup 기록(profile · scores jsonb)을 읽습니다.
// profile 안에 store(가게 기본 정보) · dna(비즈니스 DNA) · leanCanvas(비즈니스 캔버스)가 들어 있고,
// scores 는 100점 정밀 진단 10문항 점수(0~10)입니다.
// 사용자 토큰 + 공개 키(RLS)로 읽으므로 자기 기록만 보입니다. 실패해도 null(기능은 그대로 동작).

export interface LatestCheckupProfile {
  profile: CheckupProfileAnswers | null;
  /** 100점 진단 10문항 점수 (예전 기록·scores 열이 없으면 null) */
  scores: CheckupScores | null;
  createdAt: string;
}

function scoresOf(raw: unknown): CheckupScores | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  const hasNumber = Object.values(src).some(
    (v) => typeof v === "number" && Number.isFinite(v),
  );
  return hasNumber ? (src as CheckupScores) : null;
}

export async function readLatestCheckupProfile(
  token: string,
): Promise<LatestCheckupProfile | null> {
  if (!token) return null;
  try {
    const read = (columns: string) =>
      createUserSupabase(token)
        .from("checkups")
        .select(columns)
        .order("created_at", { ascending: false })
        .limit(1)
        .abortSignal(AbortSignal.timeout(5_000));
    let { data, error } = await read("profile, scores, created_at");
    // scores 열이 생기기 전 스키마면 profile 만 읽습니다.
    if (error && (error.code === "PGRST204" || error.code === "42703")) {
      ({ data, error } = await read("profile, created_at"));
    }
    if (error) {
      console.log(
        `[checkup-profile] 읽기 실패 reason="${`${error.code ?? ""} ${error.message}`.trim()}"`,
      );
      return null;
    }
    const row = ((data ?? []) as unknown as Record<string, unknown>[])[0];
    if (!row) return null;
    return {
      profile: normalizeCheckupProfile(row.profile),
      scores: scoresOf(row.scores),
      createdAt: typeof row.created_at === "string" ? row.created_at : "",
    };
  } catch (e) {
    console.log(
      `[checkup-profile] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return null;
  }
}

/** 서버 전용: 최근 /checkup 기록(점수 포함)을 최신순으로 읽습니다. 재진단 Before/After 비교용. */
export async function readRecentCheckups(
  token: string,
  limit = 8,
): Promise<CheckupRecord[]> {
  if (!token) return [];
  try {
    const read = (columns: string) =>
      createUserSupabase(token)
        .from("checkups")
        .select(columns)
        .order("created_at", { ascending: false })
        .limit(Math.min(20, Math.max(1, limit)))
        .abortSignal(AbortSignal.timeout(5_000));
    let { data, error } = await read(
      "id, timing, scores, weekly_inquiries, memo, created_at, profile",
    );
    if (error && (error.code === "PGRST204" || error.code === "42703")) {
      ({ data, error } = await read(
        "id, timing, scores, weekly_inquiries, memo, created_at",
      ));
    }
    if (error) {
      if (error.code === "PGRST205" || error.code === "42P01") return [];
      console.log(
        `[checkup-recent] 읽기 실패 reason="${`${error.code ?? ""} ${error.message}`.trim()}"`,
      );
      return [];
    }
    const out: CheckupRecord[] = [];
    for (const r of (data ?? []) as unknown as Record<string, unknown>[]) {
      const rec = readCheckupRecord({
        id: `db-${String(r.id)}`,
        timing: r.timing,
        scores: r.scores,
        weeklyInquiries:
          typeof r.weekly_inquiries === "number" ? r.weekly_inquiries : null,
        memo: typeof r.memo === "string" ? r.memo : "",
        createdAt: typeof r.created_at === "string" ? r.created_at : "",
        profile: r.profile ?? null,
      });
      if (rec) out.push(rec);
    }
    return out;
  } catch (e) {
    console.log(
      `[checkup-recent] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return [];
  }
}
