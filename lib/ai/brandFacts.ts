import type { StatementBrand } from "@/types";

// 리포트·글감 프롬프트에 넣는 가게 사실(입력한 그대로). 숫자는 채점 근거로만 씁니다.
export function brandFactLines(brand: StatementBrand): string[] {
  return [
    `가게 이름: ${brand.name}`,
    `업종: ${brand.industry}`,
    `지역: ${brand.area}`,
    `원하는 말투: ${brand.tone || "담백하고 따뜻하게"}`,
    `Q1 업종·주 고객·상품: ${brand.q1}`,
    `Q2 손님의 불편·걱정: ${brand.q2}`,
    `Q3 대표의 계기와 기준: ${brand.q3}`,
    `Q4 손님이 고르는 기준·재방문 주기: ${brand.q4}`,
    `Q5 유입 방식·업로드·콘텐츠 상태: ${brand.q5}`,
    `Q6 이번 달 목표·홍보 고민: ${brand.q6}`,
  ];
}

export const FACT_RULES = `[사실 규칙]
- 위 [가게 정보]에 있는 사실만 씁니다. 없는 가격·영업시간·할인·행사·후기·수상·인증·수치는 절대 만들지 않습니다.
- 정보가 없어서 쓸 수 없는 부분은 지어내지 말고 그 내용을 빼고 씁니다.
- '최고','1위','완벽','무조건','100%','압도적' 같은 과장 표현과 경쟁 가게 비교는 쓰지 않습니다.`;
