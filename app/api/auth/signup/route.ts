import { checkProfile, MIN_PASSWORD, type SignupProfile } from "@/lib/signup";
import { applyReferralCode } from "@/lib/referral";
import { normalizeReferralCode } from "@/lib/referralShared";
import { createServerSupabase } from "@/lib/supabase/server";

// 회원가입: 메일 확인 없이 '확인 완료' 상태로 계정을 만듭니다(서버 비밀 키, 서버에서만).
// 추가 정보(대표자 이름·업체명·업종·연령대)는 user_metadata 에 저장합니다.
// 필수 동의(termsAccepted === true): 이용약관 · 개인정보처리방침 · 환불 규정 동의 없이는 가입을 받지 않으며,
// 동의 시각(terms_accepted_at)을 user_metadata 에 남깁니다(2027-01-01 P0).
// 로그인은 브라우저가 이어서 signInWithPassword 로 합니다(세션은 여기서 만들지 않음).
// → { ok, message }   로그에는 이메일·비밀번호를 남기지 않습니다.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL = 254;
const MAX_PASSWORD = 72;

// 같은 곳에서 짧은 시간에 계정을 많이 만들지 못하게(서버 1대 기준, 메모리)
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;
const recent = new Map<string, number[]>();

function tooMany(ip: string): boolean {
  const now = Date.now();
  const list = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) {
    recent.set(ip, list);
    return true;
  }
  list.push(now);
  recent.set(ip, list);
  return false;
}

const json = (
  body: { ok: boolean; message: string; referral?: { applied: boolean; message: string } },
  status = 200,
) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function POST(request: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래에서 400
  }
  const email = str(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  const profile: SignupProfile = {
    owner_name: str(body.owner_name),
    business_name: str(body.business_name),
    industry: str(body.industry),
    age_group: str(body.age_group) as SignupProfile["age_group"],
  };

  const referralCode = normalizeReferralCode(body.referral_code ?? body.ref ?? "");

  // 필수 동의 체크(클라이언트는 항상 termsAccepted: true 를 보냅니다). 동의 없이는 가입을 받지 않습니다.
  if (body.termsAccepted !== true) {
    return json(
      { ok: false, message: "이용약관, 개인정보처리방침 및 환불 규정에 동의해 주세요." },
      400,
    );
  }

  if (!EMAIL_RE.test(email) || email.length > MAX_EMAIL) {
    return json(
      { ok: false, message: "이메일 주소를 다시 확인해 주세요." },
      400,
    );
  }
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
    return json(
      {
        ok: false,
        message: `비밀번호는 ${MIN_PASSWORD}자 이상으로 적어 주세요.`,
      },
      400,
    );
  }
  const problem = checkProfile(profile);
  if (problem) return json({ ok: false, message: problem }, 400);

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (tooMany(ip)) {
    console.log(`[signup] 거절 reason="rate_limit"`);
    return json(
      { ok: false, message: "요청이 많아요. 잠시 뒤 다시 시도해 주세요." },
      429,
    );
  }

  try {
    const { data: created, error } = await createServerSupabase().auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { ...profile, terms_accepted_at: new Date().toISOString() },
    });
    if (error) {
      const m = `${error.code ?? ""} ${error.message}`.toLowerCase();
      if (
        m.includes("email_exists") ||
        m.includes("already") ||
        m.includes("registered")
      ) {
        return json(
          { ok: false, message: "이미 가입된 이메일이에요. 로그인해 주세요." },
          409,
        );
      }
      if (m.includes("weak_password") || m.includes("password")) {
        return json(
          { ok: false, message: "더 안전한 비밀번호로 다시 적어 주세요." },
          400,
        );
      }
      throw new Error(error.code ?? error.message);
    }

    // 추천인 코드(선택)가 있으면 가입 직후 바로 등록:
    // 추천인에게 'AI 10회 즉시 리셋권' 1장 누적 + 이 신규 친구에게 첫 AI +10회 보너스.
    // 실패해도 가입은 그대로 성공시키고, 안내 문구만 돌려줍니다(가입 직후 /referral 에서 다시 입력 가능).
    let referral: { applied: boolean; message: string } | undefined;
    const newUserId = created?.user?.id;
    if (referralCode && newUserId) {
      try {
        const r = await applyReferralCode(newUserId, referralCode);
        referral = { applied: r.ok, message: r.message };
      } catch (e) {
        console.log(
          `[signup] 추천인 코드 처리 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
        );
        referral = {
          applied: false,
          message: "추천인 코드를 확인하지 못했어요. 가입 후 추천인 화면에서 다시 입력해 주세요.",
        };
      }
    }

    console.log(`[signup] ok age_group=${profile.age_group} referral=${referral?.applied ? "yes" : "no"}`);
    return json({
      ok: true,
      message: "가입했어요.",
      ...(referral ? { referral } : {}),
    });
  } catch (e) {
    console.log(
      `[signup] 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json(
      {
        ok: false,
        message: "지금은 가입하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      },
      500,
    );
  }
}
