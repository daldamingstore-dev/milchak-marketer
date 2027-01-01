"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { secondaryButton } from "@/components/BottomBar";
import { PLAN_CARDS, isPaidPlan, type PlanKey } from "@/lib/plans";
import {
  normalizeReferralCode,
  REFERRAL_REF_STORAGE_KEY,
} from "@/lib/referralShared";
import { STORAGE_KEYS } from "@/lib/brand";
import { trackFunnel } from "@/lib/funnel";
import { hasAnyAnswer, normalizeBrand } from "@/lib/questions";
import {
  AGE_GROUPS,
  checkProfile,
  EMPTY_PROFILE,
  MIN_PASSWORD,
  PROFILE_LIMITS,
  type SignupProfile,
} from "@/lib/signup";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";

// 로그인 뒤 돌아갈 곳. 앱 안 경로만 허용합니다. 기본은 새 홈(/home)이고,
// ?start=coupon 이면 홈에서 쿠폰 입력 모달이 바로 열립니다(?openCoupon=1). ?plan=pro 면 /pricing?plan=pro 로.
// ?coupon=INSTA-E5XYCJ 처럼 쿠폰 코드를 들고 오면 홈에서 그 코드가 미리 입력된 모달이 열립니다(2027-01-01).
function nextPath(): string {
  const params = new URLSearchParams(window.location.search);
  const next = params.get("next") ?? "";
  if (next.startsWith("/") && !next.startsWith("//")) return next;
  const coupon = (params.get("coupon") ?? "").trim();
  if (params.get("start") === "coupon" || coupon) {
    // ?start=coupon (코드 없음) 도 쿠폰 모달을 무조건 바로 엽니다(2027-01-01 E2E 버그 수정).
    const code =
      coupon && coupon !== "1" ? `&coupon=${encodeURIComponent(coupon)}` : "";
    return `/home?openCoupon=1${code}`;
  }
  const plan = params.get("plan");
  if (isPaidPlan(plan)) return `/pricing?plan=${plan}`;
  return "/home";
}

// Supabase 오류를 그대로 보여 주지 않습니다(이메일·내부 메시지 노출 방지).
function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "이메일 또는 비밀번호가 맞지 않아요.";
  if (m.includes("email not confirmed"))
    return "메일 확인 링크를 먼저 눌러 주세요.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "요청이 많아요. 잠시 뒤 다시 시도해 주세요.";
  if (m.includes("security purposes") || m.includes("once every"))
    return "같은 메일은 잠깐 간격을 두고 보낼 수 있어요. 잠시 뒤 다시 시도해 주세요.";
  if (m.includes("password"))
    return `비밀번호는 ${MIN_PASSWORD}자 이상으로 적어 주세요.`;
  if (m.includes("email")) return "이메일 주소를 다시 확인해 주세요.";
  return "지금은 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
}

type Notice = { kind: "error" | "info"; text: string } | null;
type Mode = "login" | "signup";

/** 가입할 때 적은 업체명·업종을 인터뷰 첫 칸에 미리 채웁니다(이미 적은 답이 있으면 그대로 둠). */
function seedInterview(p: SignupProfile) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    const draft = normalizeBrand(raw ? JSON.parse(raw) : {});
    if (hasAnyAnswer(draft)) return;
    localStorage.setItem(
      STORAGE_KEYS.interviewDraft,
      JSON.stringify({
        ...draft,
        name: p.business_name.trim(),
        industry: p.industry.trim(),
      }),
    );
  } catch {
    // 저장 공간이 없어도 가입은 그대로
  }
}

const submitButton =
  "flex h-14 items-center justify-center rounded-2xl bg-mint px-5 text-[18px] font-bold text-navy hover:brightness-95 active:opacity-80 disabled:bg-ink/10 disabled:text-ink/40";

const inputClass =
  "h-14 rounded-2xl border border-ink/15 bg-white px-4 text-[17px] outline-none focus:border-point";

export default function LoginForm() {
  const router = useRouter();
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [mode, setMode] = useState<Mode>("login");
  const [profile, setProfile] = useState<SignupProfile>(EMPTY_PROFILE);
  // 막 가입한 사람은 가게 인터뷰부터 시작합니다.
  const justSignedUp = useRef(false);
  const [startCoupon, setStartCoupon] = useState(false);
  // 쿠폰 코드를 들고 들어오면 로그인·가입 직후 쿠폰 입력칸에 자동으로 채웁니다.
  const [couponParam, setCouponParam] = useState("");
  // ?plan=pro (랜딩·요금제의 [구독하기] 후) · ?ref=MING-XXXX (친구 초대 링크)
  const [planParam, setPlanParam] = useState<PlanKey | null>(null);
  const [referralCode, setReferralCode] = useState("");
  // 비밀번호 재설정 링크로 들어온 상태(새 비밀번호 설정 화면)
  const [recovery, setRecovery] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  // 회원가입 필수 동의(이용약관 · 개인정보처리방침 · 환불 규정): 체크해야만 가입 요청을 보냅니다(2027-01-01 P0)
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [consentHint, setConsentHint] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const coupon = (params.get("coupon") ?? "").trim();
      if (coupon && coupon !== "1") {
        setCouponParam(coupon.toUpperCase());
        setStartCoupon(true);
      } else {
        setStartCoupon(params.get("start") === "coupon" || coupon === "1");
      }
      const plan = params.get("plan");
      if (isPaidPlan(plan)) setPlanParam(plan);
      const ref = normalizeReferralCode(params.get("ref") ?? "");
      if (ref.length >= 3) {
        setReferralCode(ref);
        setMode("signup");
        try {
          localStorage.setItem(REFERRAL_REF_STORAGE_KEY, ref);
        } catch {
          // 저장 공간이 없어도 가입은 그대로
        }
      } else {
        const saved = normalizeReferralCode(
          localStorage.getItem(REFERRAL_REF_STORAGE_KEY) ?? "",
        );
        if (saved.length >= 3) setReferralCode(saved);
      }
      if (params.get("mode") === "signup") setMode("signup");
      // 초대 쿠폰(?start=coupon · ?coupon=)이나 요금제(?plan=) 링크로 온 신규 고객은
      // '간편 회원가입' 모드로 바로 엽니다(2027-01-01 E2E).
      if (
        params.get("mode") !== "login" &&
        (params.get("start") === "coupon" || coupon || isPaidPlan(plan))
      )
        setMode("signup");
    } catch {
      // ignore
    }
  }, []);

  // 비밀번호 재설정 메일의 링크로 돌아오면(?reset=1 · type=recovery) 새 비밀번호 설정 화면을 엽니다.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("reset") === "1" || window.location.hash.includes("type=recovery"))
        setRecovery(true);
    } catch {
      // ignore
    }
    const supabase = createBrowserSupabase();
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // 이미 로그인했거나, 메일 확인 링크로 막 돌아온 경우 바로 이동 (비밀번호 재설정 중에는 그대로 둡니다)
  useEffect(() => {
    if (auth.status === "in" && !recovery)
      router.replace(
        // 초대 쿠폰 흐름이면 코드가 없어도(/start=coupon) /interview 대신 쿠폰 모달이 열리는 홈으로 갑니다.
        justSignedUp.current && !planParam && !couponParam && !startCoupon
          ? "/interview"
          : nextPath(),
      );
  }, [auth.status, router, recovery, planParam, couponParam, startCoupon]);

  const passwordShort = password.length > 0 && password.length < MIN_PASSWORD;
  const basicsOk = email.trim().length > 0 && password.length >= MIN_PASSWORD;
  const canSubmit =
    !busy && basicsOk && (mode === "login" || checkProfile(profile) === null);
  const setField = (k: keyof SignupProfile, v: string) =>
    setProfile((p) => ({ ...p, [k]: v }));

  function switchMode(next: Mode) {
    setMode(next);
    setNotice(null);
  }

  async function submit() {
    // 6자 미만은 서버에 보내지 않습니다.
    if (password.length < MIN_PASSWORD) {
      setNotice({
        kind: "error",
        text: `비밀번호는 ${MIN_PASSWORD}자 이상으로 적어 주세요.`,
      });
      return;
    }
    // 회원가입은 약관 동의가 있어야만 진행합니다(미체크 시 제출 차단 + 안내).
    if (mode === "signup" && !termsAccepted) {
      setConsentHint(true);
      setNotice({
        kind: "error",
        text: "이용약관, 개인정보처리방침 및 환불 규정에 동의해 주세요.",
      });
      return;
    }
    const supabase = createBrowserSupabase();
    if (!supabase) {
      setNotice({
        kind: "error",
        text: "지금은 로그인을 쓸 수 없어요. 관리자에게 알려 주세요.",
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error)
          setNotice({ kind: "error", text: friendlyError(error.message) });
        // 성공하면 useAuth가 'in'으로 바뀌어 위 effect가 이동시킵니다.
      } else {
        const problem = checkProfile(profile);
        if (problem) {
          setNotice({ kind: "error", text: problem });
          return;
        }
        // 1) 서버가 '메일 확인 완료' 상태로 계정을 만듭니다(추가 정보는 user_metadata).
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            password,
            ...profile,
            termsAccepted: true,
            ...(referralCode.trim()
              ? { referral_code: referralCode.trim() }
              : {}),
          }),
        });
        const d = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          message?: string;
          referral?: { applied?: boolean; message?: string };
        };
        if (!d.ok) {
          setNotice({
            kind: "error",
            text:
              d.message ||
              "지금은 가입하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
          });
          if (res.status === 409) setMode("login");
          return;
        }
        // 2) 바로 로그인 → useAuth 가 'in' 이 되면 위 effect 가 /interview 로 이동시킵니다.
        // 간편 회원가입 성공 직후를 전환 퍼널에 남깁니다(개인정보 0건).
        trackFunnel("signup_complete", { path: "/login" });
        justSignedUp.current = true;
        seedInterview(profile);
        try {
          localStorage.removeItem(REFERRAL_REF_STORAGE_KEY);
        } catch {
          // ignore
        }
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          justSignedUp.current = false;
          setMode("login");
          setNotice({
            kind: "info",
            text: "가입했어요. 로그인 버튼을 눌러 주세요.",
          });
        }
      }
    } catch {
      setNotice({
        kind: "error",
        text: "지금은 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function sendReset() {
    const addr = email.trim();
    if (!addr) {
      setNotice({ kind: "error", text: "가입한 이메일을 먼저 적어 주세요." });
      return;
    }
    const supabase = createBrowserSupabase();
    if (!supabase) {
      setNotice({
        kind: "error",
        text: "지금은 로그인을 쓸 수 없어요. 관리자에게 알려 주세요.",
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      // 비밀번호 재설정 메일로 돌아온 뒤에도 초대 쿠폰 흐름이 이어지도록 쿠폰 파라미터를 함께 보냅니다.
      const here = new URLSearchParams(window.location.search);
      const keep = new URLSearchParams({ reset: "1" });
      const keepCoupon = (here.get("coupon") ?? "").trim();
      if (keepCoupon) keep.set("coupon", keepCoupon);
      else if (here.get("start") === "coupon") keep.set("start", "coupon");
      const redirectTo = `${window.location.origin}/login?${keep.toString()}`;
      const { error } = await supabase.auth.resetPasswordForEmail(addr, { redirectTo });
      if (error) {
        setNotice({ kind: "error", text: friendlyError(error.message) });
      } else {
        setNotice({
          kind: "info",
          text: "재설정 메일을 보냈어요. 메일함에서 링크를 누르면 새 비밀번호를 정할 수 있어요. (가입된 이메일이 맞다면 몇 분 안에 도착해요)",
        });
      }
    } catch {
      setNotice({
        kind: "error",
        text: "지금은 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function updatePassword() {
    if (newPassword.length < MIN_PASSWORD) {
      setNotice({
        kind: "error",
        text: `비밀번호는 ${MIN_PASSWORD}자 이상으로 적어 주세요.`,
      });
      return;
    }
    const supabase = createBrowserSupabase();
    if (!supabase) {
      setNotice({
        kind: "error",
        text: "지금은 로그인을 쓸 수 없어요. 관리자에게 알려 주세요.",
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setNotice({ kind: "error", text: friendlyError(error.message) });
      } else {
        setNewPassword("");
        setRecovery(false);
        setNotice({ kind: "info", text: "비밀번호를 새로 정했어요. 내 홈으로 이동할게요." });
      }
    } catch {
      setNotice({
        kind: "error",
        text: "지금은 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function cancelRecovery() {
    try {
      const supabase = createBrowserSupabase();
      await supabase?.auth.signOut();
    } catch {
      // ignore
    }
    setRecovery(false);
    setNewPassword("");
    setNotice(null);
    try {
      window.history.replaceState(null, "", window.location.pathname);
    } catch {
      // ignore
    }
  }

  if (recovery) {
    return (
      <div>
        <h2 className="text-[24px] leading-snug font-bold">새 비밀번호 설정</h2>
        <p className="mt-2 text-[15px] text-ink/60">
          재설정 링크로 들어왔어요. 새로 쓸 비밀번호를 적어 주세요.
        </p>
        <form
          className="mt-8 flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void updatePassword();
          }}
        >
          <label className="flex flex-col gap-2">
            <span className="text-[16px] font-semibold">새 비밀번호</span>
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={inputClass}
            />
            <span className="text-[14px] text-ink/50">{MIN_PASSWORD}자 이상</span>
          </label>
          {notice && (
            <p
              role={notice.kind === "error" ? "alert" : "status"}
              className={`rounded-xl px-4 py-3 text-[16px] leading-relaxed ${
                notice.kind === "error"
                  ? "bg-red-50 text-red-800"
                  : "bg-point-soft text-ink/80"
              }`}
            >
              {notice.text}
            </p>
          )}
          <div className="mt-2 flex flex-col gap-3">
            <button
              type="submit"
              disabled={busy || newPassword.length < MIN_PASSWORD}
              className={submitButton}
            >
              {busy ? "바꾸는 중…" : "비밀번호 바꾸기"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void cancelRecovery()}
              className={`${secondaryButton} disabled:opacity-40`}
            >
              로그인 화면으로 돌아가기
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-[24px] leading-snug font-bold">
        {mode === "login" ? "로그인" : "간편 회원가입"}
      </h2>
      <p className="mt-2 text-[15px] text-ink/60">
        {mode === "login"
          ? "로그인하면 내 마케팅 나침반 홈으로 이동해요."
          : "메일 확인 없이 바로 시작해요. 네 칸만 더 적어 주세요."}
      </p>
      {startCoupon && (
        <p className="mt-3 rounded-xl border border-mint/40 bg-mint-soft px-4 py-3 text-[13px] leading-relaxed text-mint-strong">
          <b>초대 쿠폰으로 7일 무료 체험</b>을 시작하시나요?{" "}
          {couponParam ? (
            <>
              {mode === "signup" ? "가입하면" : "로그인하면"} 쿠폰 번호{" "}
              <b className="font-mono tracking-wide">{couponParam}</b>가 미리 입력된 창이 바로
              열려요.
            </>
          ) : (
            <>
              {mode === "signup" ? "가입하면" : "로그인하면"} 쿠폰 번호를 넣는 창이 바로
              열려요.
            </>
          )}{" "}
          (계정당 1회 · 카드 등록·자동 결제 0원)
        </p>
      )}
      {planParam && (
        <p className="mt-3 rounded-xl border border-mint/40 bg-mint-soft px-4 py-3 text-[13px] leading-relaxed text-mint-strong">
          <b>
            {PLAN_CARDS[planParam].label} {PLAN_CARDS[planParam].price} 구독
          </b>
          으로 이어집니다. 로그인하거나 간편 회원가입한 뒤 선택한 요금제로 결제 신청
          화면이 열려요. (카드 등록·자동 결제 없음)
        </p>
      )}
      {referralCode && (
        <p className="mt-3 rounded-xl border border-[#E8B89A]/50 bg-gold-soft px-4 py-3 text-[13px] leading-relaxed text-ink/80">
          🎁 초대 코드 <b className="font-mono tracking-wide text-mint-strong">{referralCode}</b>
          이 입력돼 있어요. 간편 회원가입으로 시작하면 첫 AI +10회 보너스가 들어가요.
        </p>
      )}

      <form
        className="mt-8 flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className="flex flex-col gap-2">
          <span className="text-[16px] font-semibold">이메일</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-[16px] font-semibold">비밀번호</span>
          <input
            type="password"
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
          <span
            className={`text-[14px] ${passwordShort ? "font-semibold text-red-700" : "text-ink/50"}`}
          >
            {passwordShort
              ? `${MIN_PASSWORD}자 이상 적어 주세요 (${password.length}자)`
              : `${MIN_PASSWORD}자 이상`}
          </span>
        </label>

        {mode === "signup" && (
          <fieldset className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-4 shadow-sm">
            <legend className="px-1 text-[14px] font-semibold text-ink/60">
              사장님 정보
            </legend>
            {(
              [
                ["owner_name", "대표자 이름", "예) 김민지", "name"],
                [
                  "business_name",
                  "업체/브랜드명",
                  "예) 모퉁이 커피",
                  "organization",
                ],
                ["industry", "업종", "예) 카페", "off"],
              ] as const
            ).map(([key, label, placeholder, ac]) => (
              <label key={key} className="flex flex-col gap-2">
                <span className="text-[16px] font-semibold">{label}</span>
                <input
                  value={profile[key]}
                  onChange={(e) => setField(key, e.target.value)}
                  placeholder={placeholder}
                  autoComplete={ac}
                  maxLength={PROFILE_LIMITS[key]}
                  className={inputClass}
                />
              </label>
            ))}
            <div className="flex flex-col gap-2">
              <span id="age-label" className="text-[16px] font-semibold">
                연령대
              </span>
              <div
                role="radiogroup"
                aria-labelledby="age-label"
                className="grid grid-cols-3 gap-2"
              >
                {AGE_GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={profile.age_group === g}
                    onClick={() => setField("age_group", g)}
                    className={`h-12 rounded-xl border text-[15px] font-semibold ${
                      profile.age_group === g
                        ? "border-navy bg-navy text-white"
                        : "border-ink/15 bg-white text-ink/70 hover:border-navy"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </fieldset>
        )}

        {mode === "signup" && (
          <label className="flex flex-col gap-2">
            <span className="text-[16px] font-semibold">
              추천인 코드 <span className="text-[14px] font-normal text-ink/45">(선택)</span>
            </span>
            <input
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              placeholder="예) MING-7K2P"
              autoComplete="off"
              maxLength={24}
              className={`${inputClass} font-mono tracking-wide uppercase`}
            />
            <span className="text-[13.5px] leading-relaxed text-ink/50">
              친구 초대 코드를 넣으면 가입 후 첫 AI +10회 보너스가 자동으로 들어가요.
            </span>
          </label>
        )}

        {mode === "signup" && (
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <label htmlFor="signup-consent" className="flex items-start gap-2.5">
              <input
                id="signup-consent"
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => {
                  setTermsAccepted(e.target.checked);
                  if (e.target.checked) setConsentHint(false);
                }}
                aria-describedby={consentHint && !termsAccepted ? "signup-consent-hint" : undefined}
                data-signup-consent
                className="mt-[3px] h-[18px] w-[18px] shrink-0 accent-[#241236]"
              />
              <span className="text-[14.5px] leading-[1.6] text-ink/85 break-keep">
                <b className="font-extrabold text-ink">[필수]</b>{" "}
                <Link
                  href="/terms"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-mint-strong underline underline-offset-2"
                >
                  이용약관
                </Link>
                ,{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-mint-strong underline underline-offset-2"
                >
                  개인정보처리방침
                </Link>{" "}
                및{" "}
                <Link
                  href="/refund"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-mint-strong underline underline-offset-2"
                >
                  환불 규정
                </Link>
                에 동의합니다.
              </span>
            </label>
            {consentHint && !termsAccepted && (
              <p
                id="signup-consent-hint"
                role="alert"
                className="mt-2 text-[13px] leading-relaxed font-semibold text-red-700"
              >
                가입하려면 위 약관에 동의해 주세요.
              </p>
            )}
          </div>
        )}

        {notice && (
          <p
            role={notice.kind === "error" ? "alert" : "status"}
            className={`rounded-xl px-4 py-3 text-[16px] leading-relaxed ${
              notice.kind === "error"
                ? "bg-red-50 text-red-800"
                : "bg-point-soft text-ink/80"
            }`}
          >
            {notice.text}
          </p>
        )}

        <div className="mt-2 flex flex-col gap-3">
          <button type="submit" disabled={!canSubmit} className={submitButton}>
            {busy
              ? "처리하는 중…"
              : mode === "login"
                ? "로그인"
                : "가입하고 바로 시작하기"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => switchMode(mode === "login" ? "signup" : "login")}
            className={`${secondaryButton} disabled:opacity-40`}
          >
            {mode === "login" ? "간편 회원가입" : "이미 계정이 있어요 · 로그인"}
          </button>
          {mode === "login" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendReset()}
              className="self-center py-1 text-[14px] font-semibold text-ink/55 underline underline-offset-4 hover:text-ink disabled:opacity-40"
            >
              비밀번호를 잊으셨나요? (이메일로 재설정)
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
