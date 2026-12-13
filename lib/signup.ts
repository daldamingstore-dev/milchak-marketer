// 회원가입 추가 정보(브라우저·서버 공용). user_metadata 에 이 키 이름 그대로 저장합니다.

export const AGE_GROUPS = [
  "20대",
  "30대",
  "40대",
  "50대",
  "60대 이상",
] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export interface SignupProfile {
  owner_name: string;
  business_name: string;
  industry: string;
  age_group: AgeGroup | "";
}

export const EMPTY_PROFILE: SignupProfile = {
  owner_name: "",
  business_name: "",
  industry: "",
  age_group: "",
};

export const PROFILE_LIMITS = {
  owner_name: 30,
  business_name: 50,
  industry: 30,
} as const;

export const MIN_PASSWORD = 6;

/** 빈 칸·길이·연령대를 확인합니다. 문제가 없으면 null, 있으면 안내 문구. */
export function checkProfile(p: SignupProfile): string | null {
  const len = (s: string) => Array.from(s.trim()).length;
  if (!len(p.owner_name)) return "대표자 이름을 적어 주세요.";
  if (!len(p.business_name)) return "업체/브랜드명을 적어 주세요.";
  if (!len(p.industry)) return "업종을 적어 주세요.";
  if (!AGE_GROUPS.includes(p.age_group as AgeGroup))
    return "연령대를 골라 주세요.";
  for (const k of Object.keys(
    PROFILE_LIMITS,
  ) as (keyof typeof PROFILE_LIMITS)[]) {
    if (len(p[k]) > PROFILE_LIMITS[k])
      return `${PROFILE_LIMITS[k]}자 이하로 적어 주세요.`;
  }
  return null;
}
