import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { adminEmails, daysLeftUntil, isMissingTable, planLabel } from "@/lib/entitlement";
import { createServerSupabase } from "@/lib/supabase/server";

// 대표 전용 /admin — 회원 목록 및 이용권(On/Off · 만료일 연장).
// GET  → { ok, dbReady, members: AdminMember[] }
// POST { userId, action: "grant" | "extend" | "revoke", days?, plan? } → { ok, dbReady, message, member? }
// 011 SQL 전이면 dbReady:false 로 우아하게 폴백합니다(대표 계정은 항상 통과).

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

function maskEmail(v: string): string {
  const [id, domain] = v.split("@");
  if (!id || !domain) return "";
  return `${id.slice(0, 2)}***@${domain}`;
}

interface AdminMember {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  plan: string | null;
  planLabel: string;
  status: "active" | "locked";
  entitlementStatus: string | null;
  source: string | null;
  expiresAt: string | null;
  daysLeft: number | null;
  isAdmin: boolean;
}

const MAX_DAYS = 365;

export async function GET(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  const db = createServerSupabase();
  let dbReady = true;
  let users: { id: string; email?: string | null; created_at?: string; user_metadata?: Record<string, unknown> }[] = [];
  try {
    const { data, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) throw error;
    users = data.users as typeof users;
  } catch (e) {
    console.log(`[admin/members] 사용자 목록 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
    return json({ ok: false, dbReady, members: [] }, 500);
  }

  const entMap = new Map<string, { plan: string; status: string; source: string; expires_at: string | null }>();
  try {
    const { data, error } = await db
      .from("member_entitlements")
      .select("user_id, plan, status, source, expires_at")
      .limit(1000)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) {
      if (isMissingTable(error.code)) dbReady = false;
      else throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    } else {
      for (const r of data ?? []) {
        entMap.set(String(r.user_id), {
          plan: String(r.plan ?? "coupon"),
          status: String(r.status ?? "expired"),
          source: String(r.source ?? "coupon"),
          expires_at: typeof r.expires_at === "string" ? r.expires_at : null,
        });
      }
    }
  } catch (e) {
    console.log(`[admin/members] 이용권 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`);
  }

  const admins = adminEmails();
  const members: AdminMember[] = users.map((u) => {
    const mail = (u.email ?? "").toLowerCase();
    const isAdmin = !!mail && admins.has(mail);
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    const name =
      (typeof meta.business_name === "string" && meta.business_name) ||
      (typeof meta.owner_name === "string" && meta.owner_name) ||
      "";
    const row = entMap.get(u.id);
    const left = row?.expires_at ? daysLeftUntil(row.expires_at) : null;
    const active =
      isAdmin ||
      (!!row && row.status === "active" && (!row.expires_at || (left !== null && left > 0)));
    return {
      id: u.id,
      email: maskEmail(mail) || "(이메일 없음)",
      name,
      createdAt: String(u.created_at ?? ""),
      plan: isAdmin ? "admin" : (row?.plan as string | undefined) ?? null,
      planLabel: isAdmin ? planLabel("admin") : planLabel(row?.plan ?? null),
      status: active ? "active" : "locked",
      entitlementStatus: isAdmin ? "admin" : row?.status ?? null,
      source: isAdmin ? "admin" : row?.source ?? null,
      expiresAt: row?.expires_at ?? null,
      daysLeft: left,
      isAdmin,
    };
  });
  members.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return json({ ok: true, dbReady, members });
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
  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  const action = body.action;
  if (!userId || !["grant", "extend", "revoke"].includes(String(action))) {
    return json({ ok: false, message: "요청이 올바르지 않아요." }, 400);
  }
  const daysRaw = Number(body.days);
  const days = Number.isFinite(daysRaw) && daysRaw > 0 ? Math.min(MAX_DAYS, Math.round(daysRaw)) : 30;
  const planIn = body.plan === "light" || body.plan === "pro" || body.plan === "coupon" ? body.plan : null;

  const db = createServerSupabase();
  const now = new Date();
  const nowIso = now.toISOString();
  try {
    if (action === "revoke") {
      const { error } = await db
        .from("member_entitlements")
        .update({ status: "expired", updated_at: nowIso })
        .eq("user_id", userId)
        .abortSignal(AbortSignal.timeout(5_000));
      if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
      return json({ ok: true, dbReady: true, message: "이용권을 껐어요." });
    }

    // 기존 이용권 확인 → 연장/열기의 시작 시각 계산
    const { data: cur, error: curErr } = await db
      .from("member_entitlements")
      .select("plan, status, expires_at")
      .eq("user_id", userId)
      .abortSignal(AbortSignal.timeout(5_000))
      .maybeSingle();
    if (curErr) throw new Error(`${curErr.code ?? ""} ${curErr.message}`.trim());

    let base = now;
    if (action === "extend" && cur?.status === "active" && cur.expires_at) {
      const t = new Date(String(cur.expires_at)).getTime();
      if (Number.isFinite(t) && t > now.getTime()) base = new Date(t);
    }
    const expiresAt = new Date(base.getTime() + days * 86_400_000).toISOString();
    const plan = planIn ?? (cur?.plan as string | undefined) ?? "coupon";

    const { error } = await db
      .from("member_entitlements")
      .upsert(
        {
          user_id: userId,
          plan,
          status: "active",
          source: "manual",
          started_at: nowIso,
          expires_at: expiresAt,
          memo:
            action === "extend"
              ? `대표 연장 +${days}일`
              : `대표 수동 열기 ${days}일 (${planLabel(plan)})`,
          updated_at: nowIso,
        },
        { onConflict: "user_id" },
      )
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());

    return json({
      ok: true,
      dbReady: true,
      message:
        action === "extend"
          ? `만료일을 ${days}일 연장했어요.`
          : `${days}일 이용권을 열었어요.`,
      member: {
        id: userId,
        plan,
        planLabel: planLabel(plan),
        expiresAt,
        daysLeft: daysLeftUntil(expiresAt),
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (isMissingTable(msg.split(" ")[0])) {
      return json({
        ok: false,
        dbReady: false,
        message: "이용권 표가 아직 없어요. supabase/migrations/011_entitlements_coupons.sql 을 먼저 실행해 주세요.",
      });
    }
    console.log(`[admin/members] 처리 실패 reason="${msg}"`);
    return json({ ok: false, dbReady: true, message: "처리하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
  }
}
