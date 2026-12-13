import type { Brand, BrandField } from "@/types";

export interface Field {
  key: BrandField;
  label: string;
  placeholder: string;
  optional?: boolean;
}

export interface Question {
  key: BrandField;
  title: string;
  hint: string;
  placeholder: string;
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

/** 이어지는 6문항 (/api/statement 의 Q1~Q6) */
export const QUESTIONS: Question[] = [
  {
    key: "q1",
    title: "누구에게 무엇을 파나요?",
    hint: "업종, 주로 오는 손님, 대표 상품을 함께 적어 주세요.",
    placeholder: "예) 출근길 직장인에게 테이크아웃 커피와 샌드위치",
  },
  {
    key: "q2",
    title: "손님은 어떤 점을 불편해하거나 걱정하나요?",
    hint: "우리 가게에 오기 전, 손님이 겪는 문제를 떠올려 보세요.",
    placeholder: "예) 아침에 줄이 길어서 지각할까 봐 걱정해요",
  },
  {
    key: "q3",
    title: "가게를 시작한 계기와 꼭 지키는 기준은요?",
    hint: "대표님만의 원칙이 있다면 그대로 적어 주세요.",
    placeholder:
      "예) 회사 다닐 때 아침 커피가 늘 급했어요. 원두는 매일 직접 맛보고 내려요",
  },
  {
    key: "q4",
    title: "손님이 다시 오는 이유는 무엇일까요?",
    hint: "손님이 실제로 한 말이 있다면 그대로 적어 주세요.",
    placeholder: '예) "주문하면 바로 나와서 좋아요"라는 말을 자주 들어요',
  },
  {
    key: "q5",
    title: "지금 홍보 채널은 어떤 상태인가요?",
    hint: "쓰는 채널과 올리는 횟수를 적어 주세요. 없으면 '없음'도 괜찮아요.",
    placeholder: "예) 인스타그램 주 1회, 네이버 플레이스는 사진만 있음",
  },
  {
    key: "q6",
    title: "이번 달 목표는 무엇인가요?",
    hint: "알리고 싶은 것이나 늘리고 싶은 것을 적어 주세요.",
    placeholder: "예) 픽업 예약 손님 늘리기",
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
