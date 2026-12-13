import type { Brand } from "@/types";

// 밀착 진단 10문항(객관식 7 + 주관식 3). 고른 답은 기존 q1~q6 칸에 문장으로 모아 넣습니다.
// (서버·DB·프롬프트가 q1~q6 를 그대로 쓰므로 표를 바꾸지 않습니다.)

/** 모든 객관식 문항 맨 아래 선택지. 고르면 직접 적는 칸이 열립니다. */
export const OTHER = "기타 (직접 입력)";

export type SurveyId =
  | "type"
  | "target"
  | "goal"
  | "channels"
  | "blockers"
  | "time"
  | "budget"
  | "product"
  | "strength"
  | "words";

export interface SurveyQuestion {
  id: SurveyId;
  type: "text" | "single" | "multi";
  title: string;
  hint: string;
  placeholder?: string;
  options?: string[];
  optional?: boolean;
}

const choice = (
  id: SurveyId,
  type: "single" | "multi",
  title: string,
  options: string[],
): SurveyQuestion => ({
  id,
  type,
  title,
  hint: type === "single" ? "하나만 골라 주세요." : "여러 개 고를 수 있어요.",
  options: [...options, OTHER],
});

export const SURVEY: SurveyQuestion[] = [
  choice("type", "single", "업종 및 운영 형태를 알려 주세요", [
    "1인 사업자·프리랜서",
    "동네 오프라인 매장(음식·카페·뷰티·공방 등)",
    "2~4인 소규모 팀",
  ]),
  choice("target", "single", "꼭 만나고 싶은 핵심 타겟 고객은 누구인가요?", [
    "동네 주민·가족",
    "2030 직장인·학생",
    "1인 사업자·소상공인",
    "온라인 구매 고객",
  ]),
  choice("goal", "single", "지금 가장 급한 마케팅 목표 1가지는?", [
    "신규 손님·조회수 늘리기",
    "실제 문의·DM·방문 늘리기",
    "한 번 온 손님 재방문·단골화",
    "객단가·고단가 상품 판매",
  ]),
  choice("channels", "multi", "주로 운영하는 채널은 무엇인가요?", [
    "인스타그램",
    "네이버 블로그",
    "네이버 플레이스",
    "당근",
    "유튜브·쇼츠",
    "거의 안 함",
  ]),
  choice("blockers", "multi", "제일 막히거나 오래 걸리는 순간은 언제인가요?", [
    "시간·손이 부족함",
    "올렸는데 실제 문의·방문으로 안 이어짐",
    "요즘 AI 검색·트렌드에 맞추는 법을 모름",
    "무슨 말을 써야 할지 막막함",
    "사진·영상 찍기가 어려움",
  ]),
  choice("time", "single", "일주일에 홍보·SNS에 쓸 수 있는 시간은?", [
    "주 1시간 미만",
    "주 1~3시간",
    "주 3~5시간",
    "매일 30분 이상",
  ]),
  choice("budget", "single", "한 달에 쓸 수 있는 홍보·마케팅 금액은?", [
    "0원",
    "월 5만 원 미만",
    "월 5~20만 원",
    "월 20만 원 이상",
  ]),
  {
    id: "product",
    type: "text",
    title: "우리 가게 주력 상품·서비스를 한 줄로 설명해 주세요",
    hint: "무엇을 얼마쯤에 파는지 적으면 더 정확해요.",
    placeholder: "예) 3~5천 원대 테이크아웃 커피와 샌드위치",
  },
  {
    id: "strength",
    type: "text",
    title: "우리 가게만의 강점이나 절대 포기 못 하는 원칙은요?",
    hint: "대표님이 꼭 지키는 것을 그대로 적어 주세요.",
    placeholder: "예) 원두는 매일 직접 맛보고 내려요",
  },
  {
    id: "words",
    type: "text",
    optional: true,
    title: "손님이 실제로 자주 하는 말이나 칭찬·질문이 있나요?",
    hint: "선택 문항이에요. 들은 말 그대로 적어 주세요.",
    placeholder: '예) "주문하면 바로 나와서 좋아요"',
  },
];

export interface SurveyAnswer {
  picks: string[];
  text: string;
}
export type Survey = Partial<Record<SurveyId, SurveyAnswer>>;

export const answerOf = (s: Survey, id: SurveyId): SurveyAnswer =>
  s[id] ?? { picks: [], text: "" };

/** 답 한 칸을 문장으로(기타는 직접 적은 말로) */
function say(s: Survey, id: SurveyId): string {
  const a = answerOf(s, id);
  const q = SURVEY.find((x) => x.id === id)!;
  if (!q.options) return a.text.trim();
  return [
    ...a.picks.filter((p) => p !== OTHER),
    a.picks.includes(OTHER) ? a.text.trim() : "",
  ]
    .filter(Boolean)
    .join(", ");
}

const join = (parts: [string, string][]) =>
  parts
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join(" / ");

/** 고른 답을 q1~q6 로. 빈 칸은 기존 값을 지키되, 선택 문항(q4)은 비우면 비워집니다. */
export function composeBrand(brand: Brand, s: Survey): Brand {
  const next = {
    q1: join([
      ["주력 상품·서비스", say(s, "product")],
      ["운영 형태", say(s, "type")],
    ]),
    q2: say(s, "target"),
    q3: say(s, "strength"),
    q5: join([
      ["운영 채널", say(s, "channels")],
      ["쓸 수 있는 시간", say(s, "time")],
      ["홍보 예산", say(s, "budget")],
      ["막히는 순간", say(s, "blockers")],
    ]),
    q6: say(s, "goal"),
  };
  const out = { ...brand };
  for (const k of Object.keys(next) as (keyof typeof next)[]) {
    if (next[k]) out[k] = next[k].slice(0, 500);
  }
  out.q4 = say(s, "words").slice(0, 500);
  return out;
}

/** 저장된 고른 답이 없을 때, 예전 답 중 뜻이 같은 것만 옮깁니다. */
export function seedSurvey(raw: unknown, brand: Brand): Survey {
  const out: Survey = {};
  if (raw && typeof raw === "object") {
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
  if (brand.q3) out.strength = { picks: [], text: brand.q3 };
  return out;
}

export function isAnswered(s: Survey, id: SurveyId): boolean {
  const q = SURVEY.find((x) => x.id === id)!;
  const a = answerOf(s, id);
  if (q.optional) return true;
  // '기타'를 골랐으면 적을 때까지 다음으로 가지 않습니다.
  if (q.options && a.picks.includes(OTHER) && !a.text.trim()) return false;
  return say(s, id).length > 0;
}
