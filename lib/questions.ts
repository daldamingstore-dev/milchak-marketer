import type { Brand, BrandField } from "@/types";

export interface Field {
  key: BrandField;
  label: string;
  placeholder: string;
  optional?: boolean;
}

/** 첫 화면: 가게 기본 정보 */
export const BASIC_FIELDS: Field[] = [
  { key: "name", label: "가게 이름", placeholder: "예) 모퉁이 커피" },
  { key: "industry", label: "업종", placeholder: "예) 카페" },
  { key: "area", label: "지역", placeholder: "예) 구미 신평동" },
  {
    key: "tone",
    label: "원하는 말투",
    placeholder: "예) 담백하고 따뜻하게",
    optional: true,
  },
];

/** 마지막 단계: 실제 마케팅 숫자 3칸(0 이상 정수) */
export const METRIC_FIELDS: {
  key: BrandField;
  label: string;
  unit: string;
  placeholder: string;
}[] = [
  {
    key: "uploads_week",
    label: "최근 1주 업로드 횟수",
    unit: "회",
    placeholder: "예) 2",
  },
  {
    key: "views_30d",
    label: "최근 30일 방문·조회수",
    unit: "회",
    placeholder: "예) 350",
  },
  {
    key: "inquiries_30d",
    label: "최근 30일 DM·전화·예약 문의 수",
    unit: "건",
    placeholder: "예) 8",
  },
];

export const PROFILE_TEXT_MAX = 1500;

export const EMPTY_BRAND: Brand = {
  name: "",
  industry: "",
  area: "",
  tone: "",
  q1: "",
  q2: "",
  q3: "",
  q4: "",
  q5: "",
  q6: "",
  uploads_week: "",
  views_30d: "",
  inquiries_30d: "",
  profile_text: "",
};

/** 저장된 값에서 아는 필드만 문자열로 꺼냅니다(예전 형식의 값은 버림). */
export function normalizeBrand(raw: unknown): Brand {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const out = { ...EMPTY_BRAND };
  for (const key of Object.keys(EMPTY_BRAND) as BrandField[]) {
    const v = src[key];
    if (typeof v === "string") out[key] = v;
  }
  return out;
}

export function hasAnyAnswer(b: Brand): boolean {
  return Object.values(b).some((v) => v.trim().length > 0);
}
