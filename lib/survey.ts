import type { Brand } from "@/types";

// 인터뷰 10문항(주관식 + 객관식). 고른 답은 기존 q1~q6 칸에 문장으로 모아 넣습니다.
// (서버·DB·프롬프트가 q1~q6 를 그대로 쓰므로 표를 바꾸지 않습니다.)

export type SurveyId =
  "a1" | "a2" | "a3" | "a4" | "a5" | "a6" | "a7" | "a8" | "a9" | "a10";

export interface SurveyQuestion {
  id: SurveyId;
  type: "text" | "line" | "single" | "multi";
  title: string;
  hint: string;
  placeholder?: string;
  options?: string[];
  /** 객관식에서 직접 적는 칸 */
  custom?: boolean;
}

export const SURVEY: SurveyQuestion[] = [
  {
    id: "a1",
    type: "text",
    title: "주력 상품(가격대)과 주요 고객은 누구인가요?",
    hint: "가격대까지 적으면 더 정확해요.",
    placeholder: "예) 3~5천 원대 테이크아웃 커피, 출근길 직장인",
  },
  {
    id: "a2",
    type: "multi",
    custom: true,
    title: "고객이 우리를 찾기 전 가장 불편해하거나 망설이는 점은?",
    hint: "여러 개 고를 수 있고, 직접 적어도 돼요.",
    options: [
      "무엇이 좋은지 비교 어려움",
      "믿고 맡겨도 될지 신뢰 고민",
      "가격 대비 가치 고민",
      "이용·예약 번거로움",
    ],
  },
  {
    id: "a3",
    type: "single",
    title: "손님은 주로 어디서 오시나요?",
    hint: "하나만 골라 주세요.",
    options: ["동네 상권 방문형", "전국 온라인 구매·문의형", "둘 다 해당"],
  },
  {
    id: "a4",
    type: "single",
    title: "손님이 우리를 선택할 때 무엇을 더 중요하게 보나요?",
    hint: "하나만 골라 주세요.",
    options: ["실력·후기·전문성", "분위기·감성·비주얼"],
  },
  {
    id: "a5",
    type: "text",
    title: "다른 곳과 다른 우리 브랜드만의 원칙이나 강점은요?",
    hint: "대표님이 꼭 지키는 것을 그대로 적어 주세요.",
    placeholder: "예) 원두는 매일 직접 맛보고 내려요",
  },
  {
    id: "a6",
    type: "single",
    title: "지금 가장 막막한 홍보 고민은?",
    hint: "하나만 골라 주세요.",
    options: [
      "글감·소재 부족",
      "조회는 나오는데 문의 전환 안 됨",
      "어디 채널부터 해야 할지 모름",
      "시간·손 부족",
    ],
  },
  {
    id: "a7",
    type: "single",
    title: "고객의 재방문·구매 주기는 어떤가요?",
    hint: "하나만 골라 주세요.",
    options: ["1회성·고단가", "가끔 재방문", "자주 찾는 단골형"],
  },
  {
    id: "a8",
    type: "single",
    title: "현재 주간 콘텐츠 업로드 횟수는?",
    hint: "하나만 골라 주세요.",
    options: ["거의 못 올림", "주 1~2회", "주 3회 이상", "매일"],
  },
  {
    id: "a9",
    type: "multi",
    title: "가장 편하거나 해 보고 싶은 콘텐츠 방식은?",
    hint: "여러 개 고를 수 있어요.",
    options: ["사진·카드뉴스", "짧은 영상·릴스", "긴 글·후기", "아직 없음"],
  },
  {
    id: "a10",
    type: "line",
    title: "이번 달 꼭 이루고 싶은 숫자 목표는요?",
    hint: "한 줄로 적어 주세요.",
    placeholder: "예) 신규 문의 월 10건",
  },
];

export interface SurveyAnswer {
  picks: string[];
  text: string;
}
export type Survey = Partial<Record<SurveyId, SurveyAnswer>>;

export const answerOf = (s: Survey, id: SurveyId): SurveyAnswer =>
  s[id] ?? { picks: [], text: "" };

/** 답 한 칸을 문장으로(고른 것 + 직접 적은 것) */
function say(s: Survey, id: SurveyId): string {
  const a = answerOf(s, id);
  return [...a.picks, a.text.trim()].filter(Boolean).join(", ");
}

const join = (parts: [string, string][]) =>
  parts
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join(" / ");

/** 고른 답을 q1~q6 로. 빈 칸은 기존 값을 지킵니다. */
export function composeBrand(brand: Brand, s: Survey): Brand {
  const next = {
    q1: say(s, "a1"),
    q2: say(s, "a2"),
    q3: say(s, "a5"),
    q4: join([
      ["손님이 고르는 기준", say(s, "a4")],
      ["재방문·구매 주기", say(s, "a7")],
    ]),
    q5: join([
      ["손님 유입", say(s, "a3")],
      ["주간 업로드", say(s, "a8")],
      ["편한 콘텐츠 방식", say(s, "a9")],
    ]),
    q6: join([
      ["이번 달 목표", say(s, "a10")],
      ["가장 막막한 홍보 고민", say(s, "a6")],
    ]),
  };
  const out = { ...brand };
  for (const k of Object.keys(next) as (keyof typeof next)[]) {
    if (next[k]) out[k] = next[k].slice(0, 500);
  }
  return out;
}

/** 저장된 고른 답이 없을 때, 예전 주관식 답을 첫 값으로 옮깁니다. */
export function seedSurvey(raw: unknown, brand: Brand): Survey {
  if (raw && typeof raw === "object") {
    const out: Survey = {};
    for (const q of SURVEY) {
      const v = (raw as Record<string, unknown>)[q.id] as
        Partial<SurveyAnswer> | undefined;
      if (!v) continue;
      out[q.id] = {
        picks: Array.isArray(v.picks)
          ? v.picks.filter((p) => q.options?.includes(p))
          : [],
        text: typeof v.text === "string" ? v.text : "",
      };
    }
    return out;
  }
  const out: Survey = {};
  if (brand.q1) out.a1 = { picks: [], text: brand.q1 };
  if (brand.q2) out.a2 = { picks: [], text: brand.q2 };
  if (brand.q3) out.a5 = { picks: [], text: brand.q3 };
  return out;
}

export function isAnswered(s: Survey, id: SurveyId): boolean {
  return say(s, id).length > 0;
}
