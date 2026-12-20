import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { isMissingTable } from "@/lib/entitlement";
import { createServerSupabase } from "@/lib/supabase/server";

// 대표 전용 /admin — 쿠폰 코드 발급(사용 횟수·유효기간·며칠 무료) 및 현황 관리.
// GET   → { ok, dbReady, coupons: AdminCoupon[] }
// POST  { code?, prefix?, days?, maxUses?, expiresAt?, note? } → { ok, dbReady, coupon, message }
// PATCH { code, active } → { ok, dbReady, message }  (켜기/끄기)
// prefix: 유입 채널 접두사(CARD- / CLASS- / EDU- / CONSULT- / INSTA- / VIP-). 없으면 MILCHAK-.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** /admin 유입 채널 빠른 선택 칩과 같은 접두사 목록 */
const CHANNEL_PREFIXES = ["CARD-", "CLASS-", "EDU-", "CONSULT-", "INSTA-", "VIP-"];

function randomPart(len = 6): string {
  let out = "";
  for (let i = 0; i < len; i += 1) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}

function randomCode(prefix = "MILCHAK-", len = 6): string {
  return `${prefix}${randomPart(len)}`;
}

function normalizeCode(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.trim().toUpperCase().replace(/\s+/g, "").replace(/[^0-9A-Z가-힣-]/g, "").slice(0, 40);
}

interface AdminCoupon {
  code: string;
  days: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string | null;
  note: string;
  createdAt: string;
  state: "active" | "off" | "expired" | "used_up";
}

export async function GET(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  try {
    const { data, error } = await createServerSupabase()
      .from("coupons")
      .select("code, days, max_uses, used_count, active, expires_at, note, created_at")
      .order("created_at", { ascending: false })
      .limit(300)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) {
      if (isMissingTable(error.code)) return json({ ok: true, dbReady: false, coupons: [] });
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    const now = Date.now();
    const coupons: AdminCoupon[] = (data ?? []).map((c) => {
      const expired = !!c.expires_at && new Date(String(c.expires_at)).getTime() < now;
      const usedUp = (Number(c.used_count) || 0) >= (Number(c.max_uses) || 1);
      const state: AdminCoupon["state"] =
        c.active === false ? "off" : expired ? "expired" : usedUp ? "used_up" : "active";
      return {
        code: String(c.code ?? ""),
        days: Number(c.days) || 7,
        maxUses: Number(c.max_uses) || 1,
        usedCount: Number(c.used_count) || 0,
        active: c.active !== false,
        expiresAt: typeof c.expires_at === "string" ? c.expires_at : null,
        note: String(c.note ?? ""),
        createdAt: String(c.created_at ?? ""),
        state,
      };
    });
    return json({ ok: true, dbReady: true, coupons });
  } catch (e) {
    console.log(`[admin/coupons] 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, dbReady: true, coupons: [] });
  }
}

export async function POST(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 400
  }
  const daysRaw = Number(body.days);
  const days = Number.isFinite(daysRaw) && daysRaw > 0 ? Math.min(365, Math.round(daysRaw)) : 7;
  const maxRaw = Number(body.maxUses);
  const maxUses = Number.isFinite(maxRaw) && maxRaw > 0 ? Math.min(100000, Math.round(maxRaw)) : 999;
  const note =
    typeof body.note === "string"
      ? Array.from(body.note.replace(/\s+/g, " ").trim()).slice(0, 120).join("")
      : "";
  let expiresAt: string | null = null;
  if (typeof body.expiresAt === "string" && body.expiresAt.trim()) {
    const t = new Date(body.expiresAt);
    if (Number.isFinite(t.getTime())) expiresAt = t.toISOString();
  }
  const given = normalizeCode(body.code);
  const rawPrefix = normalizeCode(body.prefix);
  const prefix = CHANNEL_PREFIXES.includes(rawPrefix) ? rawPrefix : "MILCHAK-";
  const db = createServerSupabase();

  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = given || randomCode(prefix);
      const { data, error } = await db
        .from("coupons")
        .insert({
          code,
          days,
          max_uses: maxUses,
          used_count: 0,
          active: true,
          expires_at: expiresAt,
          note: note || `${days}일 무료 체험 쿠폰`,
        })
        .select("code")
        .abortSignal(AbortSignal.timeout(5_000))
        .single();
      if (!error) {
        return json({
          ok: true,
          dbReady: true,
          code,
          message: `쿠폰 ${code} 를 발급했어요. (${days}일 무료 · ${maxUses}회)`,
        });
      }
      if ((error.code ?? "") === "23505" && !given) continue; // 코드 충돌 → 다시 뽑기
      if (isMissingTable(error.code)) {
        return json({
          ok: false,
          dbReady: false,
          message: "쿠폰 표가 아직 없어요. supabase/migrations/011_entitlements_coupons.sql 을 먼저 실행해 주세요.",
        });
      }
      if ((error.code ?? "") === "23505") {
        return json({ ok: false, message: "이미 있는 쿠폰 코드예요." }, 409);
      }
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    return json({ ok: false, message: "쿠폰 코드를 만들지 못했어요. 다시 시도해 주세요." });
  } catch (e) {
    console.log(`[admin/coupons] 발급 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, message: "쿠폰을 발급하지 못했어요." });
  }
}

export async function PATCH(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 400
  }
  const code = normalizeCode(body.code);
  if (!code || typeof body.active !== "boolean") {
    return json({ ok: false, message: "요청이 올바르지 않아요." }, 400);
  }
  try {
    const { error } = await createServerSupabase()
      .from("coupons")
      .update({ active: body.active })
      .eq("code", code)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    return json({ ok: true, dbReady: true, message: body.active ? "쿠폰을 켰어요." : "쿠폰을 껐어요." });
  } catch (e) {
    console.log(`[admin/coupons] 변경 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, message: "쿠폰 상태를 바꾸지 못했어요." });
  }
}
