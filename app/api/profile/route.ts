import { connection } from "next/server";
import {
  CHANNEL_ERRORS,
  CHANNEL_FIELDS,
  normalizeChannel,
  readChannels,
  type ChannelAccounts,
} from "@/lib/channels";
import { getUserFromRequest } from "@/lib/supabase/auth";
import { createServerSupabase } from "@/lib/supabase/server";

// 내 정보·채널 계정(/history 카드).
// GET   → { ok, brand: { name, industry, area } | null, channels }
// PATCH { brand: {name, industry, area}, channels } → { ok, message, channels }
// - 가게 이름·업종·지역: brands 표의 내 행만 고칩니다(인터뷰 답 Q1~Q6 는 그대로).
// - 채널 계정: DB 표를 바꾸지 않도록 로그인 계정의 user_metadata.channels 에 저장합니다.

const DB_TIMEOUT_MS = 5_000;
const LIMITS = { name: 50, industry: 30, area: 50 } as const;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function GET(request: Request) {
  await connection();
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, brand: null, channels: null }, 401);
  const db = createServerSupabase();
  try {
    const [brand, account] = await Promise.all([
      db
        .from("brands")
        .select("name, industry, area")
        .eq("user_id", user.id)
        .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
        .maybeSingle(),
      db.auth.admin.getUserById(user.id),
    ]);
    if (brand.error)
      throw new Error(
        `brands: ${brand.error.code ?? ""} ${brand.error.message}`.trim(),
      );
    if (account.error)
      throw new Error(`user: ${account.error.code ?? ""}`.trim());
    return json({
      ok: true,
      brand: brand.data ?? null,
      channels: readChannels(account.data.user?.user_metadata?.channels),
    });
  } catch (e) {
    console.log(
      `[profile] 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, brand: null, channels: null });
  }
}

export async function PATCH(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, message: "로그인이 필요해요." }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래에서 400
  }
  const b = (body.brand ?? {}) as Record<string, unknown>;
  const brand = {
    name: str(b.name),
    industry: str(b.industry),
    area: str(b.area),
  };
  if (!brand.name || !brand.industry) {
    return json(
      { ok: false, message: "가게/브랜드명과 업종은 꼭 적어 주세요." },
      400,
    );
  }
  for (const k of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    if (Array.from(brand[k]).length > LIMITS[k]) {
      return json(
        { ok: false, message: `${LIMITS[k]}자 이하로 적어 주세요.` },
        400,
      );
    }
  }

  const rawChannels = (body.channels ?? {}) as Record<string, unknown>;
  const channels = {} as ChannelAccounts;
  for (const { key } of CHANNEL_FIELDS) {
    const v = normalizeChannel(key, str(rawChannels[key]));
    if (v === null)
      return json({ ok: false, message: CHANNEL_ERRORS[key] }, 400);
    channels[key] = v;
  }

  const db = createServerSupabase();
  try {
    // 1) 가게 정보: 내 가게 행이 있을 때만 고칩니다(없으면 인터뷰에서 만듦).
    const updated = await db
      .from("brands")
      .update(brand)
      .eq("user_id", user.id)
      .select("id")
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (updated.error)
      throw new Error(
        `brands: ${updated.error.code ?? ""} ${updated.error.message}`.trim(),
      );
    const hasBrand = (updated.data ?? []).length > 0;

    // 2) 채널 계정: 다른 metadata(가입 정보)는 그대로 두고 channels 만 바꿉니다.
    const current = await db.auth.admin.getUserById(user.id);
    if (current.error)
      throw new Error(`user: ${current.error.code ?? ""}`.trim());
    const meta = current.data.user?.user_metadata ?? {};
    const saved = await db.auth.admin.updateUserById(user.id, {
      user_metadata: { ...meta, channels },
    });
    if (saved.error) throw new Error(`user: ${saved.error.code ?? ""}`.trim());

    console.log(
      `[profile] 저장 ok brand=${hasBrand ? "y" : "n"} channels=${Object.values(channels).filter(Boolean).length}`,
    );
    return json({
      ok: true,
      message: hasBrand
        ? "저장했어요."
        : "채널 계정을 저장했어요. 가게 정보는 인터뷰를 마치면 저장돼요.",
      channels,
    });
  } catch (e) {
    console.log(
      `[profile] 저장 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({
      ok: false,
      message: "지금은 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
    });
  }
}
