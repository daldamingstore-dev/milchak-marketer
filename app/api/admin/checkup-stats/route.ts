import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import {
  emptyCheckupStats,
  groupCheckupUsers,
  summarizeCheckups,
  toAdminCheckupRow,
  type AdminCheckupRow,
  type CheckupStatsPayload,
} from "@/lib/checkupStats";
import {
  emptyGuestStats,
  summarizeGuestCheckups,
  toGuestCheckupRow,
  type GuestCheckupRow,
} from "@/lib/guestCheckup";
import { createServerSupabase } from "@/lib/supabase/server";

// 운영자(ADMIN_EMAILS) 전용 — /admin '📊 진단 통계' 탭 데이터. 읽기 전용.
// GET → { ok, dbReady, stats, users, guestDbReady, guest, generatedAt }
// - 회원 진단: checkups(010_v2_board_checkups.sql) 표를 서버 비밀 키로 읽어 전체 통계 + 업체별 최신/Before/After로 정리합니다.
// - 비회원 익명 진단: guest_checkups(016_guest_checkups.sql) 표를 읽어 건수·평균·DNA 16유형·4분면·주력 채널·업종 분포로 정리합니다.
// - 010 을 아직 실행하지 않았으면 dbReady:false, 016 을 아직 실행하지 않았으면 guestDbReady:false 로 우아하게 답합니다(화면은 안내 문구).
// - 계정 이메일은 기존 /admin 처럼 일부를 가려서(앞 2글자 + 도메인) 내보냅니다.

const DB_TIMEOUT_MS = 9_000;
const ROW_LIMIT = 5_000;

// 표 자체가 없음 = 010·016 미실행
const TABLE_MISSING = new Set(["PGRST205", "42P01"]);
// 표는 있는데 열이 없음 = 예전 스키마 → 있는 열만 다시 읽기
const COLUMN_MISSING = new Set(["PGRST204", "42703"]);

const FULL_COLUMNS =
  "id, user_id, timing, total, areas, bottleneck_type, lowest, weekly_inquiries, memo, scores, profile, created_at";
const NO_PROFILE_COLUMNS =
  "id, user_id, timing, total, areas, bottleneck_type, lowest, weekly_inquiries, memo, scores, created_at";
const BASE_COLUMNS =
  "id, user_id, timing, total, areas, weekly_inquiries, memo, scores, created_at";
const GUEST_COLUMNS =
  "id, timing, scores, total_score, areas, bottleneck_type, lowest, industry, inflow_type, strength_type, dna_angle, dna_type, quadrant, main_channel, created_at";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** 아이디 앞 2글자와 도메인만. 예) daldaming@gmail.com → da***@gmail.com */
function maskEmail(v: string): string {
  const [id, domain] = v.split("@");
  if (!id || !domain) return "";
  return `${id.slice(0, 2)}***@${domain}`;
}

export async function GET(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") return json({ ok: false, reason: "login" }, 401);
  if (check === "forbidden") return json({ ok: false, reason: "forbidden" }, 403);

  const db = createServerSupabase();

  // 1) 회원 진단(checkups, 010) — 표가 없으면 dbReady:false, 열이 모자라면 있는 열만으로 재시도
  let rawRows: Record<string, unknown>[] = [];
  let dbReady = true;
  try {
    const read = (columns: string) =>
      db
        .from("checkups")
        .select(columns)
        .order("created_at", { ascending: false })
        .limit(ROW_LIMIT)
        .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));

    let { data, error } = await read(FULL_COLUMNS);
    if (error && COLUMN_MISSING.has(error.code ?? "")) {
      ({ data, error } = await read(NO_PROFILE_COLUMNS));
    }
    if (error && COLUMN_MISSING.has(error.code ?? "")) {
      ({ data, error } = await read(BASE_COLUMNS));
    }
    if (error) {
      if (TABLE_MISSING.has(error.code ?? "")) {
        console.log(
          `[admin/checkup-stats] checkups 표 없음(010 미실행) reason="${error.code ?? ""} ${error.message}"`,
        );
        dbReady = false;
      } else {
        throw new Error(`${error.code ?? ""} ${error.message}`.trim());
      }
    } else {
      rawRows = (data ?? []) as unknown as Record<string, unknown>[];
    }
  } catch (e) {
    console.log(
      `[admin/checkup-stats] checkups 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json(
      {
        ok: false,
        dbReady: true,
        stats: emptyCheckupStats(),
        users: [],
        guestDbReady: true,
        guest: emptyGuestStats(),
        message: "진단 통계를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.",
      } satisfies CheckupStatsPayload,
      500,
    );
  }

  // 2) 비회원 익명 진단(guest_checkups, 016) — 실패해도 회원 통계는 그대로 보여 줍니다.
  let guestDbReady = true;
  const guestRows: GuestCheckupRow[] = [];
  try {
    const { data, error } = await db
      .from("guest_checkups")
      .select(GUEST_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(ROW_LIMIT)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (error) {
      if (TABLE_MISSING.has(error.code ?? "")) {
        console.log(
          `[admin/checkup-stats] guest_checkups 표 없음(016 미실행) reason="${error.code ?? ""} ${error.message}"`,
        );
        guestDbReady = false;
      } else {
        throw new Error(`${error.code ?? ""} ${error.message}`.trim());
      }
    } else {
      for (const r of (data ?? []) as unknown as Record<string, unknown>[]) {
        const row = toGuestCheckupRow(r);
        if (row) guestRows.push(row);
      }
    }
  } catch (e) {
    console.log(
      `[admin/checkup-stats] guest_checkups 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
  }

  // 3) 회원 행 → 정리된 진단 기록. 깨진 행은 건너뜁니다.
  const rows: AdminCheckupRow[] = [];
  const brands = new Map<string, { name: string; industry: string }>();
  const emails = new Map<string, string>();

  if (rawRows.length > 0) {
    // 회원 이메일(가림 처리용) · 브랜드 이름(가게 이름이 비어 있을 때 대체)
    try {
      const { data, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (!error) {
        for (const u of data.users) if (u.email) emails.set(u.id, u.email);
      }
    } catch (e) {
      console.log(
        `[admin/checkup-stats] 사용자 목록 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
      );
    }

    try {
      const { data, error } = await db
        .from("brands")
        .select("user_id, name, industry, created_at")
        .order("created_at", { ascending: false })
        .limit(2000)
        .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
      if (!error) {
        for (const b of (data ?? []) as Record<string, unknown>[]) {
          const uid = String(b.user_id ?? "");
          if (uid && !brands.has(uid)) {
            brands.set(uid, {
              name: String(b.name ?? ""),
              industry: String(b.industry ?? ""),
            });
          }
        }
      }
    } catch (e) {
      console.log(
        `[admin/checkup-stats] brands 조회 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
      );
    }

    for (const r of rawRows) {
      const userId = String(r.user_id ?? "");
      if (!userId) continue;
      const brand = brands.get(userId);
      const row = toAdminCheckupRow({
        userId,
        id: `db-${String(r.id ?? "")}`,
        timing: String(r.timing ?? ""),
        scores: r.scores,
        weeklyInquiries: typeof r.weekly_inquiries === "number" ? r.weekly_inquiries : null,
        memo: typeof r.memo === "string" ? r.memo : "",
        createdAt: String(r.created_at ?? ""),
        profile: r.profile ?? null,
        fallbackStoreName: brand?.name ?? "",
        fallbackIndustry: brand?.industry ?? "",
      });
      if (row) rows.push(row);
    }
  }

  const identity = new Map<string, { emailMasked: string; storeName?: string; industry?: string }>();
  for (const uid of new Set(rows.map((r) => r.userId))) {
    const email = emails.get(uid) ?? "";
    const brand = brands.get(uid);
    identity.set(uid, {
      emailMasked: email ? maskEmail(email) || "회원" : "회원",
      storeName: brand?.name ?? "",
      industry: brand?.industry ?? "",
    });
  }

  const payload: CheckupStatsPayload = {
    ok: true,
    dbReady,
    stats: summarizeCheckups(rows),
    users: groupCheckupUsers(rows, identity),
    guestDbReady,
    guest: summarizeGuestCheckups(guestRows),
    generatedAt: new Date().toISOString(),
  };
  return json(payload);
}
