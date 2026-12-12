import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { createServerSupabase } from "@/lib/supabase/server";

// 운영자 보드 숫자와 가입 브랜드 목록. 운영자(ADMIN_EMAILS)만. 읽기 전용.
// → { ok, stats: { brands, diagnoses, aiToday, feedback }, brands: AdminBrandRow[] }
// 숫자를 못 읽은 칸은 null(화면은 "–"). 가게 이름·지역·이메일은 가려서 내보냅니다.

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
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** 첫 글자와 끝 글자만 남깁니다. 예) 모퉁이 커피 → 모****피 */
function maskName(v: string): string {
  const c = Array.from(v.trim());
  if (c.length <= 1) return c.length ? "*" : "";
  if (c.length === 2) return `${c[0]}*`;
  return `${c[0]}${"*".repeat(Math.min(c.length - 2, 4))}${c[c.length - 1]}`;
}

/** 큰 지역 이름(첫 단어)만 남깁니다. 예) 서울 마포구 망원동 → 서울 ** */
function maskArea(v: string): string {
  const parts = v.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  return parts.length === 1 ? parts[0] : `${parts[0]} **`;
}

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

  const list: AdminBrandRow[] = (brandRows.data ?? []).map((b) => ({
    id: String(b.id),
    name: maskName(String(b.name ?? "")),
    industry: String(b.industry ?? ""),
    area: maskArea(String(b.area ?? "")),
    owner: b.user_id ? maskEmail(emails.get(String(b.user_id)) ?? "") || "회원" : "예시 데이터",
    diagnoses: perBrand.get(String(b.id)) ?? 0,
    created_at: String(b.created_at ?? ""),
  }));

  return json({
    ok: !brandRows.error,
    stats: { brands, diagnoses, aiToday, feedback },
    brands: list,
  });
}
