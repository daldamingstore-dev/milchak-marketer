import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";

// 쿠폰 7일 체험 → /home 동선처럼 /interview 를 거치지 않은 회원도
// AI 코치(/api/chat)·주간 글감(/api/weekly)·진단 저장(diagnoses)이 막히지 않도록
// brands 행이 없으면 기본 행을 하나 만들어 줍니다.
// - 이미 있는 brands 행은 절대 건드리지 않습니다(읽기만).
// - 이름·업종은 ①가입 추가 정보(user_metadata: business_name·industry) → ②심층 질문지(deep_intake)
//   → ③내 가게 기억 카드(store_memory) 순서로 찾습니다.
// - 만들 최소값(이름·업종)이 없으면 억지로 만들지 않고 null 을 돌려줍니다.

export interface BrandHints {
  name?: string;
  industry?: string;
  area?: string;
  q1?: string;
}

const DB_TIMEOUT_MS = 5_000;
const ETC_VALUES = new Set(["기타:", "기타(직접 입력)"]);
// 기본 매장 이름('1호점', '2호점' ...)은 가게 이름이 아니므로 brands.name 으로 쓰지 않습니다.
const DEFAULT_STORE_NAME = /^\d+호점$/;

function text(v: unknown, max: number): string {
  return typeof v === "string" ? Array.from(v.trim()).slice(0, max).join("") : "";
}

/** 객관식에서 '기타'를 고른 경우 직접 적은 값을 씁니다. */
function choice(v: unknown, etc: unknown, max: number): string {
  const s = text(v, max);
  if (ETC_VALUES.has(s)) return text(etc, max);
  return s;
}

function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

export async function ensureBrandForUser(
  userId: string,
  hints?: BrandHints,
): Promise<string | null> {
  try {
    const db = createServerSupabase();

    // 1) 이미 있으면 그대로 씁니다.
    const existing = await db
      .from("brands")
      .select("id")
      .eq("user_id", userId)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .maybeSingle();
    if (existing.error) throw new Error(`${existing.error.code ?? ""} ${existing.error.message}`.trim());
    if (existing.data?.id) return String(existing.data.id);

    // 2) 가입 추가 정보(user_metadata)
    let metaName = "";
    let metaIndustry = "";
    try {
      const account = await db.auth.admin.getUserById(userId);
      const meta = obj(account.data?.user?.user_metadata) ?? {};
      metaName = text(meta.business_name, 50);
      metaIndustry = text(meta.industry, 30);
    } catch {
      // 가입 정보를 못 읽어도 아래 질문지 값으로 이어 갑니다.
    }

    // 3) 심층 질문지 · 기억 카드 · 매장 목록 (017 전이면 비어 있음)
    let qBrand = "";
    let qIndustry = "";
    let qArea = "";
    let qProducts = "";
    let memIndustry = "";
    let memArea = "";
    let memProducts = "";
    let storeName = "";
    try {
      const { data } = await db
        .from("member_client_state")
        .select("deep_intake, store_memory, stores")
        .eq("user_id", userId)
        .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
        .maybeSingle();
      const row = obj(data);
      if (row) {
        const storesState = obj(row.stores);
        const activeId =
          typeof storesState?.activeStoreId === "string" ? storesState.activeStoreId : "";
        const storeList = Array.isArray(storesState?.stores) ? storesState.stores : [];
        for (const s of storeList) {
          const st = obj(s);
          if (!st) continue;
          const nm = text(st.name, 20);
          if (nm && !DEFAULT_STORE_NAME.test(nm)) {
            storeName = nm;
            break;
          }
        }

        const intakeMap = obj(row.deep_intake);
        const intake = activeId ? obj(intakeMap?.[activeId]) : null;
        const intakeAny = intake ?? obj(Object.values(intakeMap ?? {})[0]);
        if (intakeAny) {
          qBrand = text(intakeAny.q01Brand, 50);
          qIndustry = choice(intakeAny.q02Industry, intakeAny.q02IndustryEtc, 30);
          qArea = text(intakeAny.q02Area, 50);
          qProducts = text(intakeAny.q03Products, 500);
        }

        const memMap = obj(row.store_memory);
        const mem = activeId ? obj(memMap?.[activeId]) : null;
        const memAny = mem ?? obj(Object.values(memMap ?? {})[0]);
        if (memAny) {
          memIndustry = text(memAny.industry, 30);
          memArea = text(memAny.area, 50);
          memProducts = text(memAny.products, 500);
        }
      }
    } catch {
      // 017 전이거나 조회 실패 → 가입 정보만으로 시도합니다.
    }

    const name = hints?.name?.trim() ? text(hints.name, 50) : metaName || qBrand || storeName;
    const industry = hints?.industry?.trim()
      ? text(hints.industry, 30)
      : metaIndustry || qIndustry || memIndustry;
    if (!name || !industry) return null;

    const area = hints?.area?.trim() ? text(hints.area, 50) : qArea || memArea;
    const products = text(hints?.q1 ?? "", 500) || qProducts || memProducts;
    const q1 = products || `${name} (${industry})`;

    const inserted = await db
      .from("brands")
      .insert({ user_id: userId, name, industry, area: area || null, q1 })
      .select("id")
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));

    if (inserted.error) {
      // 다른 요청이 먼저 만들었으면(unique) 그 행을 다시 읽어 돌려줍니다.
      if ((inserted.error.code ?? "") === "23505") {
        const again = await db
          .from("brands")
          .select("id")
          .eq("user_id", userId)
          .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
          .maybeSingle();
        return again.data?.id ? String(again.data.id) : null;
      }
      throw new Error(`${inserted.error.code ?? ""} ${inserted.error.message}`.trim());
    }
    const id = inserted.data?.[0]?.id ? String(inserted.data[0].id) : null;
    if (id) console.log(`[brand] 기본 가게 생성 ok name=${name ? "y" : "n"}`);
    return id;
  } catch (e) {
    console.log(
      `[brand] 기본 가게 확인 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return null;
  }
}
