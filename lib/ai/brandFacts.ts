import type { StatementBrand } from "@/types";

// 리포트·글감 프롬프트에 넣는 가게 사실(입력한 그대로). 숫자는 채점 근거로만 씁니다.
export function brandFactLines(brand: StatementBrand): string[] {
  return [
    `가게 이름: ${brand.name}`,
    `업종: ${brand.industry}`,
    `지역: ${brand.area}`,
    `원하는 말투: ${brand.tone || "담백하고 따뜻하게"}`,
    `Q1 주력 상품·서비스와 운영 형태: ${brand.q1}`,
    `Q2 꼭 만나고 싶은 핵심 타겟 고객: ${brand.q2}`,
    `Q3 가게의 강점·포기 못 하는 원칙: ${brand.q3}`,
    `Q4 손님이 실제로 자주 하는 말·칭찬·질문: ${brand.q4 || "입력 없음"}`,
    `Q5 운영 채널·쓸 수 있는 시간·홍보 예산·막히는 순간: ${brand.q5}`,
    `Q6 지금 가장 급한 마케팅 목표: ${brand.q6}`,
  ];
}

export const FACT_RULES = `[사실 규칙]
- 위 [가게 정보]에 있는 사실만 씁니다. 없는 가격·영업시간·할인·행사·후기·수상·인증·수치는 절대 만들지 않습니다.
- 정보가 없어서 쓸 수 없는 부분은 지어내지 말고 그 내용을 빼고 씁니다.
- '최고','1위','완벽','무조건','100%','압도적' 같은 과장 표현과 경쟁 가게 비교는 쓰지 않습니다.`;
