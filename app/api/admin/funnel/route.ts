import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import { isMissingTable } from "@/lib/entitlement";
import {
  buildFunnelSteps,
  isFunnelRange,
  rangeDays,
  rangeLabelOf,
  type FunnelPayload,
  type FunnelRange,
  type FunnelStepKey,
} from "@/lib/funnelStats";
import { createServerSupabase } from "@/lib/supabase/server";

// 운영자(ADMIN_EMAILS) 전용 - /admin '📈 전환 퍼널' 카드 데이터. 읽기 전용.
// GET /api/admin/funnel?range=7d|30d|all
//  → { ok, dbReady, paidDbReady, range, rangeLabel, since, steps[7], bottleneck, generatedAt }
// ① 유입 → ② 진단 시작 → ③ 진단 완료 → ④ 쿠폰 클릭 → ⑤ 회원가입 → ⑥ 결제 신청 → ⑦ 유료 확정
// - ①~⑥: public.funnel_events(019_funnel_events.sql) 를 session_id DISTINCT 로 셉니다.
// - ⑦: member_entitlements(plan light/pro/vip) + payment_orders(status paid) 의 서로 다른 회원 수.
// - 019 SQL 을 아직 실행하지 않았으면 dbReady:false, ①~⑥ 수치는 null (가짜 수치 없음).
// - 017·011 등 기존 표를 못 읽으면 paidDbReady:false, ⑦만 null.

const DB_TIMEOUT_MS = 9_000;
const PAGE_SIZE = 1_000;
const MAX_ROWS = 100_000;
const MISSING_TABLE = new Set(["PGRST205", "42P01"]);
const PAID_PLANS = new Set(["light", "pro", "vip"]);

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

interface PageResult {
  rows: Record<string, unknown>[];
  error: { code?: string | null; message?: string } | null;
}

/** 1,000행씩 나눠 읽습니다(PostgREST 행 상한과 무관하게 전체를 셉니다). */
async function readAll(
  table: string,
  columns: string,
  opts: {
    since?: string | null;
    sinceColumn?: string;
    eq?: { column: string; value: string };
    /** 정렬 기준 열. 표마다 달라서 기본은 created_at, member_entitlements 는 started_at 을 넘깁니다. */
    orderColumn?: string;
  } = {},
): Promise<PageResult> {
  const db = createServerSupabase();
  const orderColumn = opts.orderColumn ?? "created_at";
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    let q = db
      .from(table)
      .select(columns)
      .order(orderColumn, { ascending: false })
      .range(from, from + PAGE_SIZE - 1)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (opts.eq) q = q.eq(opts.eq.column, opts.eq.value);
    if (opts.since && opts.sinceColumn) q = q.gte(opts.sinceColumn, opts.since);
    const { data, error } = await q;
    if (error) return { rows, error };
    const list = (data ?? []) as unknown as Record<string, unknown>[];
    rows.push(...list);
    if (list.length < PAGE_SIZE) break;
  }
  return { rows, error: null };
}

export async function GET(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  const rawRange = new URL(request.url).searchParams.get("range");
  const range: FunnelRange = isFunnelRange(rawRange) ? rawRange : "7d";
  const days = rangeDays(range);
  const since = days === null ? null : new Date(Date.now() - days * 86_400_000).toISOString();

  // 1) funnel_events - ①~⑥ (session_id DISTINCT)
  const counts: Partial<Record<FunnelStepKey, number | null>> = {};
  let dbReady = true;
  try {
    const { rows, error } = await readAll("funnel_events", "session_id, event", {
      since,
      sinceColumn: "created_at",
    });
    if (error) {
      if (MISSING_TABLE.has(error.code ?? "") || isMissingTable(error.code)) {
        console.log(
          `[admin/funnel] funnel_events 표 없음(019 미실행) reason="${error.code ?? ""} ${error.message ?? ""}"`,
        );
        dbReady = false;
      } else {
        throw new Error(`${error.code ?? ""} ${error.message ?? ""}`.trim());
      }
    } else {
      const sessionsByEvent = new Map<string, Set<string>>();
      for (const r of rows) {
        const ev = String(r.event ?? "");
        const sid = String(r.session_id ?? "");
        if (!ev || !sid) continue;
        let set = sessionsByEvent.get(ev);
        if (!set) {
          set = new Set<string>();
          sessionsByEvent.set(ev, set);
        }
        set.add(sid);
      }
      for (const key of [
        "visit",
        "checkup_start",
        "checkup_complete",
        "coupon_click",
        "signup_complete",
        "payment_request",
      ] as const) {
        counts[key] = sessionsByEvent.get(key)?.size ?? 0;
      }
    }
  } catch (e) {
    console.log(
      `[admin/funnel] funnel_events 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    dbReady = false;
  }

  // 2) ⑦ 유료 확정 - 기존 결제·이용권 기록의 서로 다른 회원 수
  let paidDbReady = true;
  let paidUsers: Set<string> | null = null;
  try {
    // member_entitlements 에는 created_at 이 없고 started_at 이 이용권 시작 시각입니다.
    const ent = await readAll("member_entitlements", "user_id, plan, started_at", {
      since,
      sinceColumn: "started_at",
      orderColumn: "started_at",
    });
    if (ent.error) {
      if (MISSING_TABLE.has(ent.error.code ?? "") || isMissingTable(ent.error.code)) {
        paidDbReady = false;
      } else {
        throw new Error(`${ent.error.code ?? ""} ${ent.error.message ?? ""}`.trim());
      }
    } else {
      paidUsers = new Set<string>();
      for (const r of ent.rows) {
        if (!PAID_PLANS.has(String(r.plan ?? ""))) continue;
        const uid = String(r.user_id ?? "");
        if (uid) paidUsers.add(uid);
      }
    }
  } catch (e) {
    console.log(
      `[admin/funnel] member_entitlements 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    paidDbReady = false;
  }
  try {
    // payment_orders 는 paid_at 을 기준으로 기간을 자릅니다(created_at 은 주문 시각).
    const db = createServerSupabase();
    for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
      let q = db
        .from("payment_orders")
        .select("user_id, status, paid_at")
        .eq("status", "paid")
        .order("created_at", { ascending: false })
        .range(from, from + PAGE_SIZE - 1)
        .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
      if (since) q = q.gte("paid_at", since);
      const { data, error } = await q;
      if (error) {
        if (!MISSING_TABLE.has(error.code ?? "")) {
          console.log(
            `[admin/funnel] payment_orders 조회 실패 reason="${error.code ?? ""} ${error.message}"`,
          );
        }
        break;
      }
      const list = (data ?? []) as unknown as Record<string, unknown>[];
      paidUsers = paidUsers ?? new Set<string>();
      for (const r of list) {
        const uid = String(r.user_id ?? "");
        if (uid) paidUsers.add(uid);
      }
      if (list.length < PAGE_SIZE) break;
    }
  } catch (e) {
    console.log(
      `[admin/funnel] payment_orders 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
  }
  counts.paid = paidUsers ? paidUsers.size : null;

  const { steps, bottleneck } = buildFunnelSteps(counts);
  const payload: FunnelPayload = {
    ok: true,
    dbReady,
    paidDbReady,
    range,
    rangeLabel: rangeLabelOf(range),
    since,
    steps,
    bottleneck,
    generatedAt: new Date().toISOString(),
  };
  return json(payload);
}
