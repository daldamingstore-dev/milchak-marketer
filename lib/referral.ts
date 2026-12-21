import "server-only";
import { getEntitlementForUser, isMissingTable, type EntitlementInfo } from "@/lib/entitlement";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  REFERRAL_RESET_AMOUNT,
  EMPTY_REFERRAL_SUMMARY,
  generateReferralCode,
  normalizeReferralCode,
  type ReferralSummary,
} from "@/lib/referralShared";
import { bonusPeriodKey, bonusPeriodKeys, getRemaining } from "@/lib/usage";

// 추천인 코드 · 'AI 10회 즉시 리셋권' (Superbase 015_referral_reset.sql)
// - 회원마다 고유 추천인 코드(예: MING-7K2P) 1개
// - 추천 1명 성공 → 추천인에게 'AI 10회 즉시 리셋권' 1장 누적 (status: available)
//   → 원할 때 버튼 한 번으로 즉시 사용: status applied + period_key(현재 기간) → AI 한도 +10회
// - 추천인 코드를 입력해 가입한 신규 친구 → 첫 AI +10회 보너스 자동 지급 (status: applied)
// - 015 SQL 전이면 어떤 함수도 던지지 않고 dbReady:false / 안내 문구로 안전하게 폴백합니다.

const MISSING_CODES = new Set(["PGRST205", "42P01", "PGRST204", "42703"]);

function missing(code: string | undefined | null): boolean {
  return isMissingTable(code) || MISSING_CODES.has(code ?? "");
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export type ReferralActionResult = {
  ok: boolean;
  code?: "db_not_ready" | "not_found" | "self" | "already" | "no_token" | "locked" | "unlimited" | "error";
  dbReady: boolean;
  message: string;
  remaining?: number;
  bonus?: number;
  tokenAvailable?: number;
  referral?: ReferralSummary;
};

/** 회원의 추천인 코드를 가져오거나 없으면 새로 만듭니다 (예: MING-7K2P). */
export async function getOrCreateReferralCode(
  userId: string,
): Promise<{ code: string | null; dbReady: boolean }> {
  const db = createServerSupabase();
  const { data: row, error } = await db
    .from("referral_codes")
    .select("code")
    .eq("user_id", userId)
    .abortSignal(AbortSignal.timeout(5_000))
    .maybeSingle();
  if (error) {
    if (missing(error.code)) return { code: null, dbReady: false };
    throw new Error(`${error.code ?? ""} ${error.message}`.trim());
  }
  if (row && typeof row.code === "string") return { code: row.code, dbReady: true };

  // 새 코드 발급: 코드 중복(23505)이면 다른 4자리로 다시 시도, 내 user_id 가 이미 있으면 그것을 사용
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = generateReferralCode();
    const { error: insErr } = await db
      .from("referral_codes")
      .insert({ user_id: userId, code: candidate })
      .abortSignal(AbortSignal.timeout(5_000));
    if (!insErr) return { code: candidate, dbReady: true };
    if (missing(insErr.code)) return { code: null, dbReady: false };
    if ((insErr.code ?? "") === "23505") {
      const { data: again } = await db
        .from("referral_codes")
        .select("code")
        .eq("user_id", userId)
        .abortSignal(AbortSignal.timeout(5_000))
        .maybeSingle();
      if (again && typeof again.code === "string") return { code: again.code, dbReady: true };
      continue; // 다른 사람 code와 겹침 → 새 코드로 재시도
    }
    throw new Error(`${insErr.code ?? ""} ${insErr.message}`.trim());
  }
  return { code: null, dbReady: true };
}

function emptySummary(dbReady: boolean, message?: string): ReferralSummary {
  return { ...EMPTY_REFERRAL_SUMMARY, ok: true, dbReady, message };
}

/** /referral 화면과 /api/referral 이 쓰는 한 덩어리 요약 */
export async function getReferralSummary(
  userId: string,
  ent: EntitlementInfo,
): Promise<ReferralSummary> {
  const db = createServerSupabase();
  try {
    const { code, dbReady } = await getOrCreateReferralCode(userId);
    if (!dbReady) {
      return emptySummary(false, "추천인 코드 시스템을 준비 중이에요. 곧 열려요.");
    }

    const [refRes, tokenRes, appliedRes, rem] = await Promise.all([
      db
        .from("referrals")
        .select("created_at")
        .eq("referrer_id", userId)
        .order("created_at", { ascending: false })
        .limit(60)
        .abortSignal(AbortSignal.timeout(5_000)),
      db
        .from("ai_bonus_credits")
        .select("id, amount, source, status, period_key, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(500)
        .abortSignal(AbortSignal.timeout(5_000)),
      db
        .from("referrals")
        .select("created_at")
        .eq("referee_id", userId)
        .abortSignal(AbortSignal.timeout(5_000))
        .maybeSingle(),
      getRemaining(userId, ent),
    ]);

    if (refRes.error && missing(refRes.error.code)) return emptySummary(false, "추천인 코드 시스템을 준비 중이에요. 곧 열려요.");
    if (tokenRes.error && missing(tokenRes.error.code)) return emptySummary(false, "추천인 코드 시스템을 준비 중이에요. 곧 열려요.");

    const refRows = Array.isArray(refRes.data) ? refRes.data : [];
    const tokenRows = Array.isArray(tokenRes.data)
      ? (tokenRes.data as {
          amount?: unknown;
          source?: unknown;
          status?: unknown;
          period_key?: unknown;
        }[])
      : [];
    const keys = bonusPeriodKeys(ent);
    let tokenAvailable = 0;
    let tokenUsed = 0;
    let tokenTotal = 0;
    let bonusApplied = 0;
    let bonusPending = 0;
    for (const t of tokenRows) {
      const amount = Number(t.amount) || 0;
      if (t.source === "referral_reset" || t.source === "admin") {
        if (t.status === "available") tokenAvailable += 1;
        if (t.status === "applied") tokenUsed += 1;
        if (t.status !== "void") tokenTotal += 1;
      }
      if (t.status === "applied") {
        const pk = typeof t.period_key === "string" ? t.period_key : "";
        if (keys.includes(pk)) bonusApplied += amount;
        else if (pk === "trial") bonusPending += amount;
      }
    }

    const appliedRow = appliedRes && !appliedRes.error ? appliedRes.data : null;
    return {
      ok: true,
      dbReady: true,
      code,
      tokenAvailable,
      tokenUsed,
      tokenTotal,
      referredCount: refRows.length,
      referrals: refRows
        .map((r) => ({ createdAt: typeof r.created_at === "string" ? r.created_at : "" }))
        .filter((r) => r.createdAt),
      applied: !!appliedRow,
      appliedAt: appliedRow && typeof appliedRow.created_at === "string" ? appliedRow.created_at : null,
      bonusApplied,
      bonusPending,
      periodKey: bonusPeriodKey(ent),
      remaining: rem.unlimited || rem.scope === "locked" ? null : rem.remaining,
      limit: rem.unlimited || rem.scope === "locked" ? null : rem.limit,
      bonus: rem.bonus,
      scope: rem.scope,
    };
  } catch (e) {
    console.log(`[referral] 요약 조회 실패 reason="${errText(e)}"`);
    return emptySummary(true, "추천인 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }
}

/** 추천 성공 처리: 신규 회원이 추천인 코드를 입력했을 때 (가입 직후 또는 /referral 에서) */
export async function applyReferralCode(
  refereeId: string,
  rawCode: unknown,
): Promise<ReferralActionResult> {
  const normalized = normalizeReferralCode(rawCode);
  if (normalized.length < 3) {
    return { ok: false, code: "not_found", dbReady: true, message: "추천인 코드를 정확히 입력해 주세요." };
  }
  const db = createServerSupabase();
  try {
    const { data: owner, error: oErr } = await db
      .from("referral_codes")
      .select("user_id, code")
      .eq("code", normalized)
      .abortSignal(AbortSignal.timeout(5_000))
      .maybeSingle();
    if (oErr) {
      if (missing(oErr.code)) {
        return { ok: false, code: "db_not_ready", dbReady: false, message: "추천인 코드 시스템을 준비 중이에요. 곧 열려요." };
      }
      throw new Error(`${oErr.code ?? ""} ${oErr.message}`.trim());
    }
    if (!owner || typeof owner.user_id !== "string") {
      return { ok: false, code: "not_found", dbReady: true, message: "존재하지 않는 추천인 코드예요. 코드를 다시 확인해 주세요." };
    }
    const referrerId = owner.user_id as string;
    if (referrerId === refereeId) {
      return { ok: false, code: "self", dbReady: true, message: "내 추천인 코드는 입력할 수 없어요. 친구에게 내 코드를 공유해 주세요." };
    }

    // 이미 추천인 코드를 등록한 계정인지 (신규 가입자 1명당 1회)
    const { data: prev, error: pErr } = await db
      .from("referrals")
      .select("id, referrer_id, created_at")
      .eq("referee_id", refereeId)
      .abortSignal(AbortSignal.timeout(5_000))
      .maybeSingle();
    if (pErr && !missing(pErr.code)) throw new Error(`${pErr.code ?? ""} ${pErr.message}`.trim());
    if (prev) {
      return { ok: false, code: "already", dbReady: true, message: "이미 추천인 코드를 등록한 계정이에요. 추천 보너스는 계정당 1회만 받을 수 있어요." };
    }

    // 추천 성공 기록 (referee_id unique → 동시 요청도 1건만)
    const { data: insRef, error: rErr } = await db
      .from("referrals")
      .insert({ referrer_id: referrerId, referee_id: refereeId, code: normalized })
      .select("id")
      .abortSignal(AbortSignal.timeout(5_000))
      .single();
    if (rErr) {
      if ((rErr.code ?? "") === "23505") {
        return { ok: false, code: "already", dbReady: true, message: "이미 추천인 코드를 등록한 계정이에요." };
      }
      if (missing(rErr.code)) {
        return { ok: false, code: "db_not_ready", dbReady: false, message: "추천인 코드 시스템을 준비 중이에요. 곧 열려요." };
      }
      throw new Error(`${rErr.code ?? ""} ${rErr.message}`.trim());
    }
    const referralId = (insRef as { id?: unknown } | null)?.id ?? null;
    const nowIso = new Date().toISOString();

    // 보너스는 이미 있는지 확인 후 없을 때만 넣습니다(재시도해도 중복 지급 없음).
    const { data: existingCredits } = await db
      .from("ai_bonus_credits")
      .select("id, source")
      .eq("referral_id", referralId)
      .abortSignal(AbortSignal.timeout(5_000));
    const have = new Set(
      (Array.isArray(existingCredits) ? existingCredits : []).map((c) => String((c as { source?: unknown }).source ?? "")),
    );

    if (!have.has("referral_reset")) {
      const { error: c1 } = await db
        .from("ai_bonus_credits")
        .insert({
          user_id: referrerId,
          amount: REFERRAL_RESET_AMOUNT,
          source: "referral_reset",
          status: "available",
          referral_id: referralId,
          memo: `추천 1명 성공 (${normalized}) · AI ${REFERRAL_RESET_AMOUNT}회 즉시 리셋권`,
        })
        .abortSignal(AbortSignal.timeout(5_000));
      if (c1) throw new Error(`${c1.code ?? ""} ${c1.message}`.trim());
    }

    if (!have.has("signup_bonus")) {
      const ent = await getEntitlementForUser(refereeId, null);
      // 이용권이 아직 없으면 'trial' 에 붙여 두고, 체험을 열 때 체험 기간 한도에 합쳐집니다.
      const periodKey = bonusPeriodKey(ent) ?? "trial";
      const { error: c2 } = await db
        .from("ai_bonus_credits")
        .insert({
          user_id: refereeId,
          amount: REFERRAL_RESET_AMOUNT,
          source: "signup_bonus",
          status: "applied",
          period_key: periodKey,
          referral_id: referralId,
          applied_at: nowIso,
          memo: `추천인 코드 ${normalized} 가입 보너스 · 첫 AI +${REFERRAL_RESET_AMOUNT}회`,
        })
        .abortSignal(AbortSignal.timeout(5_000));
      if (c2) throw new Error(`${c2.code ?? ""} ${c2.message}`.trim());
    }

    return {
      ok: true,
      dbReady: true,
      message: `추천인 코드가 등록됐어요! 첫 AI +${REFERRAL_RESET_AMOUNT}회 보너스가 지급됐어요.`,
    };
  } catch (e) {
    console.log(`[referral] 추천 코드 등록 실패 reason="${errText(e)}"`);
    return { ok: false, code: "error", dbReady: true, message: "추천인 코드를 등록하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
}

/** 'AI 10회 즉시 리셋권' 1장을 지금 바로 사용해 이번 기간 AI 한도 +10회 충전 */
export async function redeemResetToken(
  userId: string,
  ent: EntitlementInfo,
): Promise<ReferralActionResult> {
  if (ent.status !== "active") {
    return { ok: false, code: "locked", dbReady: ent.dbReady, message: "초대 쿠폰이나 요금제로 이용권을 먼저 열면 AI 10회 리셋권을 쓸 수 있어요." };
  }
  if (ent.isAdmin || ent.plan === "admin") {
    return { ok: false, code: "unlimited", dbReady: true, message: "대표 계정은 AI 횟수가 무제한이라 리셋권이 필요 없어요." };
  }
  const periodKey = bonusPeriodKey(ent);
  if (!periodKey) {
    return { ok: false, code: "error", dbReady: true, message: "지금은 리셋권을 쓸 수 없어요. 잠시 뒤 다시 시도해 주세요." };
  }
  const db = createServerSupabase();
  try {
    const { data: token, error: tErr } = await db
      .from("ai_bonus_credits")
      .select("id, amount")
      .eq("user_id", userId)
      .eq("source", "referral_reset")
      .eq("status", "available")
      .order("created_at", { ascending: true })
      .limit(1)
      .abortSignal(AbortSignal.timeout(5_000))
      .maybeSingle();
    if (tErr) {
      if (missing(tErr.code)) {
        return { ok: false, code: "db_not_ready", dbReady: false, message: "추천인 리셋권 시스템을 준비 중이에요. 곧 열려요." };
      }
      throw new Error(`${tErr.code ?? ""} ${tErr.message}`.trim());
    }
    if (!token) {
      return { ok: false, code: "no_token", dbReady: true, message: "사용할 수 있는 AI 10회 리셋권이 없어요. 친구를 초대하면 1명마다 1장씩 쌓여요." };
    }
    const amount = Number((token as { amount?: unknown }).amount) || REFERRAL_RESET_AMOUNT;
    const nowIso = new Date().toISOString();
    const { data: updated, error: uErr } = await db
      .from("ai_bonus_credits")
      .update({ status: "applied", period_key: periodKey, applied_at: nowIso })
      .eq("id", (token as { id?: unknown }).id)
      .eq("user_id", userId)
      .eq("status", "available")
      .select("id")
      .abortSignal(AbortSignal.timeout(5_000));
    if (uErr) {
      if (missing(uErr.code)) {
        return { ok: false, code: "db_not_ready", dbReady: false, message: "추천인 리셋권 시스템을 준비 중이에요. 곧 열려요." };
      }
      throw new Error(`${uErr.code ?? ""} ${uErr.message}`.trim());
    }
    if (!Array.isArray(updated) || updated.length === 0) {
      // 다른 요청이 먼저 사용한 경우
      return { ok: false, code: "no_token", dbReady: true, message: "방금 다른 화면에서 사용됐어요. 화면을 새로고침해 확인해 주세요." };
    }
    const rem = await getRemaining(userId, ent);
    const { count: left } = await db
      .from("ai_bonus_credits")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("source", "referral_reset")
      .eq("status", "available")
      .abortSignal(AbortSignal.timeout(5_000));
    return {
      ok: true,
      dbReady: true,
      message: `AI ${amount}회가 충전됐어요! 남은 AI ${rem.remaining}회`,
      remaining: rem.remaining,
      bonus: rem.bonus,
      tokenAvailable: typeof left === "number" ? left : 0,
    };
  } catch (e) {
    console.log(`[referral] 리셋권 사용 실패 reason="${errText(e)}"`);
    return { ok: false, code: "error", dbReady: true, message: "리셋권을 사용하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
}

/**
 * 추천인 코드로 가입한 친구가 이용권을 열 때, 대기 중이던 첫 +10회 보너스('trial')
 * 크레딧을 현재 기간 키에 붙여 줍니다. (015 SQL 전이거나 실패해도 조용히 넘어감)
 */
export async function attachPendingSignupBonus(
  userId: string,
  periodKey: string | null,
): Promise<void> {
  if (!periodKey) return;
  try {
    const { error } = await createServerSupabase()
      .from("ai_bonus_credits")
      .update({ period_key: periodKey })
      .eq("user_id", userId)
      .eq("source", "signup_bonus")
      .eq("status", "applied")
      .eq("period_key", "trial")
      .abortSignal(AbortSignal.timeout(5_000));
    if (error && !missing(error.code)) {
      console.log(`[referral] 대기 보너스 붙이기 실패 code=${error.code ?? ""}`);
    }
  } catch {
    // 표가 없거나 연결이 안 돼도 본 작업은 그대로 진행합니다.
  }
}
