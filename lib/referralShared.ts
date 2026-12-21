// 추천인 코드 · 'AI 10회 즉시 리셋권' 공용 상수·문구 (브라우저·서버 모두에서 읽는 순수 함수 모음).
// - 추천 1명 성공할 때마다 추천인에게 'AI 10회 즉시 리셋권' 1장 누적
// - 추천인 코드를 입력해 가입한 신규 친구에게는 첫 AI +10회 보너스

export const REFERRAL_RESET_AMOUNT = 10;
export const REFERRAL_CODE_PREFIX = "MING-";
export const REFERRAL_CACHE_KEY = "milchak:referral-cache-v1";
export const REFERRAL_REF_STORAGE_KEY = "milchak:ref-code-v1";

/** 추천인 코드 정리: 대문자 · 공백 제거 · 영문/숫자/하이픈만 */
export function normalizeReferralCode(v: unknown): string {
  if (typeof v !== "string") return "";
  return v
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/[^0-9A-Z-]/g, "")
    .slice(0, 24);
}

/** 예: MING-7K2P (헷갈리는 0·O·1·I 제외 4자리) */
export function generateReferralCode(rand: () => number = Math.random): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let out = "";
  for (let i = 0; i < 4; i += 1) {
    const idx = Math.min(chars.length - 1, Math.floor(rand() * chars.length));
    out += chars[idx];
  }
  return `${REFERRAL_CODE_PREFIX}${out}`;
}

/** 초대 링크: 로그인·간편 회원가입 화면으로 들어가며 추천인 코드가 미리 채워집니다. */
export function referralInviteUrl(
  code: string,
  origin = "https://milchak-marketer.vercel.app",
): string {
  const base = origin.replace(/\/+$/, "");
  return `${base}/login?ref=${encodeURIComponent(code)}&mode=signup`;
}

/** [카톡·링크 복사] 원클릭 초대장 문구 */
export function buildInviteMessage(
  code: string,
  origin = "https://milchak-marketer.vercel.app",
): string {
  return [
    "사장님 가게 마케팅, 어디서부터 손대야 할지 막막하시죠? 🧭",
    "밀착마케터가 100점 정밀 진단으로 내 가게 방향(0°~359°)과 4대 채널 실행표를 짚어 드려요.",
    `초대 코드 ${code}를 넣고 가입하면 첫 AI 10회 보너스가 바로 들어가요.`,
    referralInviteUrl(code, origin),
  ].join("\n");
}

export interface ReferralSummary {
  ok: boolean;
  dbReady: boolean;
  code: string | null;
  /** 사용 가능한 'AI 10회 즉시 리셋권' 장수 */
  tokenAvailable: number;
  /** 지금까지 사용한 리셋권 장수 */
  tokenUsed: number;
  /** 지금까지 누적 지급된 리셋권 장수 */
  tokenTotal: number;
  /** 내가 초대한 친구 수 */
  referredCount: number;
  /** 최근 초대 성공 시각(ISO) 목록 — 이메일 등 개인정보는 담지 않습니다 */
  referrals: { createdAt: string }[];
  /** 내가 추천인 코드를 입력했는지(신규 가입 보너스 수령) */
  applied: boolean;
  appliedAt: string | null;
  /** 이번 기간에 적용된 보너스 횟수 합계 */
  bonusApplied: number;
  /** 이용권을 열면 붙을 대기 중 보너스(신규 가입 첫 +10회) */
  bonusPending: number;
  periodKey: string | null;
  remaining: number | null;
  limit: number | null;
  bonus: number;
  scope: "trial" | "month" | "unlimited" | "locked" | null;
  message?: string;
}

export const EMPTY_REFERRAL_SUMMARY: ReferralSummary = {
  ok: false,
  dbReady: true,
  code: null,
  tokenAvailable: 0,
  tokenUsed: 0,
  tokenTotal: 0,
  referredCount: 0,
  referrals: [],
  applied: false,
  appliedAt: null,
  bonusApplied: 0,
  bonusPending: 0,
  periodKey: null,
  remaining: null,
  limit: null,
  bonus: 0,
  scope: null,
};
