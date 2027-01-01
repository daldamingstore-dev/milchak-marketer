import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { normalizeCheckupProfile } from "@/lib/checkup";
import { resolveCompassAngle } from "@/lib/compass";
import { dnaTypeForAngle } from "@/lib/dna";
import { storeIndustry } from "@/lib/storeInfo";
import { isMissingTable } from "@/lib/entitlement";
import { createServerSupabase } from "@/lib/supabase/server";

// 운영자 보드 숫자와 가입 브랜드 목록. 운영자(ADMIN_EMAILS)만. 읽기 전용.
// → { ok, stats: { brands, diagnoses, aiToday, feedback }, brands: AdminBrandRow[] }
// 숫자를 못 읽은 칸은 null(화면은 "–"). 가게 이름·지역은 그대로, 계정 이메일만 가려서 내보냅니다.

const DB_TIMEOUT_MS = 5_000;
const BRAND_LIMIT = 200;

interface AdminBrandRow {
  id: string;
  name: string;
  industry: string;
  area: string;
  owner: string;
  diagnoses: number;
  created_at: string;
  /** 최신 checkups · usage_logs · coupon_redemptions 조인 */
  compassAngle: number | null;
  dnaTypeName: string;
  aiTotal: number;
  aiMonth: number;
  couponCode: string;
  couponChannel: string;
}

const COUPON_CHANNELS = [
  { prefix: "CARD-", label: "명함 구매" },
  { prefix: "CLASS-", label: "강의·수강생" },
  { prefix: "EDU-", label: "소셜에듀텍" },
  { prefix: "CONSULT-", label: "1:1 컨설팅" },
  { prefix: "INSTA-", label: "인스타·SNS" },
  { prefix: "VIP-", label: "VIP 초대" },
] as const;

function couponChannelLabel(code: string): string {
  const up = code.toUpperCase();
  return COUPON_CHANNELS.find((c) => up.startsWith(c.prefix))?.label ?? "";
}

function kstMonthStartIso(): string {
  const kst = new Date(Date.now() + 9 * 3_600_000);
  return new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), 1) - 9 * 3_600_000).toISOString();
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** 아이디 앞 2글자와 도메인만. 예) daldaming@gmail.com → da***@gmail.com */
function maskEmail(v: string): string {
  const [id, domain] = v.split("@");
  if (!id || !domain) return "";
  return `${id.slice(0, 2)}***@${domain}`;
}

/** 한국 시간 오늘 00시(UTC ISO) */
function kstMidnightIso(): string {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  return new Date(`${today}T00:00:00+09:00`).toISOString();
}

async function countRows(table: string, since?: string): Promise<number | null> {
  try {
    let q = createServerSupabase().from(table).select("id", { count: "exact", head: true });
    if (since) q = q.gte("created_at", since);
    const { count, error } = await q.abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    return count ?? 0;
  } catch (e) {
    console.log(`[admin/overview] ${table} 건수 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return null;
  }
}

async function ownerEmails(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const { data, error } = await createServerSupabase().auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if (u.email) map.set(u.id, u.email);
  } catch (e) {
    console.log(`[admin/overview] 사용자 목록 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }
  return map;
}

export async function GET(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  const db = createServerSupabase();
  const [brands, diagnoses, aiToday, feedback, brandRows, diagRows, emails] = await Promise.all([
    countRows("brands"),
    countRows("diagnoses"),
    countRows("usage_logs", kstMidnightIso()),
    countRows("feedback"),
    db.from("brands")
      .select("id, name, industry, area, user_id, created_at")
      .order("created_at", { ascending: false })
      .limit(BRAND_LIMIT)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS)),
    db.from("diagnoses").select("brand_id").limit(10_000).abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS)),
    ownerEmails(),
  ]);

  if (brandRows.error) {
    console.log(`[admin/overview] 브랜드 목록 실패 reason="${brandRows.error.code ?? ""} ${brandRows.error.message}"`);
  }
  const perBrand = new Map<string, number>();
  for (const r of diagRows.data ?? []) {
    const id = String(r.brand_id ?? "");
    perBrand.set(id, (perBrand.get(id) ?? 0) + 1);
  }

  // 회원별 최신 진단(나침반 각도·비즈니스 DNA) · AI 사용 · 유입 쿠폰 코드
  const compassByUser = new Map<string, { angle: number | null; dna: string }>();
  // 전체 합산 통계 재료 (2027-01-01 P4)
  const aggRows: {
    userId: string;
    total: number | null;
    timing: string;
    createdAt: string;
    industry: string;
  }[] = [];
  try {
    const q1 = await db
      .from("checkups")
      .select("user_id, profile, scores, total, timing, created_at")
      .order("created_at", { ascending: false })
      .limit(2000)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    let data = (q1.data ?? null) as Record<string, unknown>[] | null;
    let error = q1.error as { code?: string | null; message?: string } | null;
    if (error && (error.code === "42703" || error.code === "PGRST204")) {
      // 예전 스키마(일부 열 없음)면 있는 열만 읽습니다.
      const q2 = await db
        .from("checkups")
        .select("user_id, profile, scores, created_at")
        .order("created_at", { ascending: false })
        .limit(2000)
        .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
      data = (q2.data ?? null) as Record<string, unknown>[] | null;
      error = q2.error as { code?: string | null; message?: string } | null;
    }
    if (error) {
      if (!isMissingTable(error.code) && error.code !== "42703" && error.code !== "PGRST204") {
        console.log(`[admin/overview] checkups 조회 실패 reason="${error.code ?? ""} ${error.message}"`);
      }
    } else {
      for (const r of data ?? []) {
        const uid = String(r.user_id ?? "");
        const prof = normalizeCheckupProfile(r.profile);
        if (uid) {
          aggRows.push({
            userId: uid,
            total: typeof r.total === "number" ? r.total : null,
            timing: typeof r.timing === "string" ? r.timing : "before",
            createdAt: String(r.created_at ?? ""),
            industry: storeIndustry(prof?.store),
          });
        }
        if (!uid || compassByUser.has(uid)) continue;
        if (!prof) {
          compassByUser.set(uid, { angle: null, dna: "" });
          continue;
        }
        try {
          const angle = resolveCompassAngle(prof, (r.scores ?? null) as never);
          compassByUser.set(uid, { angle, dna: dnaTypeForAngle(angle).name });
        } catch {
          compassByUser.set(uid, { angle: null, dna: "" });
        }
      }
    }
  } catch (e) {
    console.log(`[admin/overview] checkups 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  // ── 전체 합산 통계 (2027-01-01 P4) ────────────────────────────────
  // 평균 진단 점수 · 업종 분포 TOP · 재진단 평균 점수 변화폭(있는 경우만) · PDF 발행 총수.
  const scored = aggRows.filter((r): r is typeof r & { total: number } => r.total !== null);
  const avgScore = scored.length
    ? Math.round((scored.reduce((s, r) => s + r.total, 0) / scored.length) * 10) / 10
    : null;
  const industryMap = new Map<string, number>();
  for (const r of aggRows) {
    const key = r.industry.trim();
    if (!key) continue;
    industryMap.set(key, (industryMap.get(key) ?? 0) + 1);
  }
  const industryTop = [...industryMap.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko"))
    .slice(0, 3);
  // 재진단: 회원의 가장 최근 BEFORE와 가장 최근 AFTER가 둘 다 있을 때만 차이를 셉니다.
  const perUser = new Map<string, { before: number | null; beforeAt: string; after: number | null; afterAt: string }>();
  for (const r of aggRows) {
    if (r.total === null) continue;
    const cur = perUser.get(r.userId) ?? { before: null, beforeAt: "", after: null, afterAt: "" };
    if (r.timing === "after") {
      if (cur.after === null || r.createdAt > cur.afterAt) {
        cur.after = r.total;
        cur.afterAt = r.createdAt;
      }
    } else if (cur.before === null || r.createdAt > cur.beforeAt) {
      cur.before = r.total;
      cur.beforeAt = r.createdAt;
    }
    perUser.set(r.userId, cur);
  }
  const deltas: number[] = [];
  for (const u of perUser.values()) {
    if (u.before !== null && u.after !== null) deltas.push(u.after - u.before);
  }
  const recheck =
    deltas.length > 0
      ? {
          count: deltas.length,
          avgDelta: Math.round((deltas.reduce((s, d) => s + d, 0) / deltas.length) * 10) / 10,
        }
      : null;
  const pdfTotal = await countRows("report_logs");
  const aggregate = { checkupCount: aggRows.length, avgScore, industryTop, recheck, pdfTotal };

  const aiTotalByUser = new Map<string, number>();
  const aiMonthByUser = new Map<string, number>();
  try {
    const monthStart = kstMonthStartIso();
    const { data, error } = await db
      .from("usage_logs")
      .select("user_id, created_at")
      .limit(50000)
      .abortSignal(AbortSignal.timeout(8_000));
    if (!error) {
      for (const r of (data ?? []) as Record<string, unknown>[]) {
        const uid = String(r.user_id ?? "");
        if (!uid) continue;
        aiTotalByUser.set(uid, (aiTotalByUser.get(uid) ?? 0) + 1);
        if (String(r.created_at ?? "") >= monthStart) {
          aiMonthByUser.set(uid, (aiMonthByUser.get(uid) ?? 0) + 1);
        }
      }
    }
  } catch (e) {
    console.log(`[admin/overview] usage_logs 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  const couponByUser = new Map<string, string>();
  try {
    const { data, error } = await db
      .from("coupon_redemptions")
      .select("user_id, coupon_code, redeemed_at")
      .order("redeemed_at", { ascending: false })
      .limit(5000)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (!error) {
      for (const r of (data ?? []) as Record<string, unknown>[]) {
        const uid = String(r.user_id ?? "");
        if (uid && !couponByUser.has(uid)) couponByUser.set(uid, String(r.coupon_code ?? ""));
      }
    }
  } catch (e) {
    console.log(`[admin/overview] coupon_redemptions 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  const list: AdminBrandRow[] = (brandRows.data ?? []).map((b) => {
    const uid = b.user_id ? String(b.user_id) : "";
    const c = compassByUser.get(uid);
    const couponCode = couponByUser.get(uid) ?? "";
    return {
      id: String(b.id),
      name: String(b.name ?? ""),
      industry: String(b.industry ?? ""),
      area: String(b.area ?? ""),
      owner: b.user_id ? maskEmail(emails.get(uid) ?? "") || "회원" : "예시 데이터",
      diagnoses: perBrand.get(String(b.id)) ?? 0,
      created_at: String(b.created_at ?? ""),
      compassAngle: c?.angle ?? null,
      dnaTypeName: c?.dna ?? "",
      aiTotal: aiTotalByUser.get(uid) ?? 0,
      aiMonth: aiMonthByUser.get(uid) ?? 0,
      couponCode,
      couponChannel: couponChannelLabel(couponCode),
    };
  });

  return json({
    ok: !brandRows.error,
    stats: { brands, diagnoses, aiToday, feedback },
    aggregate,
    brands: list,
  });
}
