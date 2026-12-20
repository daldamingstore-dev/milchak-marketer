import { BANNED_WORDS } from "@/lib/ai/schema";
import { AREA_LABELS } from "@/lib/bottleneck";
import { matrixText } from "@/lib/matrix";
import type { BottleneckReport, ChannelMatrix, StatementBrand } from "@/types";

// 내 AI 비서(피클·챗GPT·클로드·뮤즈 등)에 그대로 붙여 넣는 '우리 가게 맞춤 지시서'.
// 진단 결과(병목 처방·말투 규칙·한 문장)와 인터뷰 답으로 조립합니다. 빈 칸 없이 항상 한 통이 나옵니다.

export function buildBrief(input: {
  brand: StatementBrand;
  statement: string;
  bottleneck: BottleneckReport;
  toneRules: string[];
  /** AI가 판정한 채널 매트릭스(예시면 넣지 않음) */
  matrix?: ChannelMatrix | null;
  /** /checkup 비즈니스 캔버스 · 가게 정보 · 비즈니스 DNA 한 줄들 */
  extra?: string[];
}): string {
  const { brand, statement, bottleneck, toneRules, matrix, extra } = input;
  const top = bottleneck.areas[bottleneck.top];
  const facts: [string, string][] = [
    ["손님·상품", brand.q1],
    ["손님의 불편·걱정", brand.q2],
    ["대표의 계기와 기준", brand.q3],
    ["손님이 자주 하는 말", brand.q4],
    ["채널·시간·예산·막히는 점", brand.q5],
    ["가장 급한 목표", brand.q6],
  ];
  const where = [brand.area, brand.industry].filter(Boolean).join(" ");

  return [
    `# 우리 가게 맞춤 지시서 — ${brand.name || "우리 가게"}`,
    "",
    `너는 ${where ? `${where} ` : ""}'${brand.name || "우리 가게"}'의 SNS·홍보 담당 비서야. 아래 규칙을 지켜서 글을 써 줘.`,
    "",
    "## 가게 정보 (이 밖의 사실은 만들지 마)",
    ...facts.filter(([, v]) => v.trim()).map(([k, v]) => `- ${k}: ${v.trim()}`),
    statement ? `- 브랜드 한 문장: ${statement}` : "",
    "",
    `## 지금 1순위 병목: ${AREA_LABELS[bottleneck.top]} (${top.score}/5점, 총 ${bottleneck.total}/15점)`,
    `- 근거: ${top.evidence}`,
    `- 처방: ${bottleneck.prescription}`,
    "- 모든 글이 이 처방을 돕도록 써 줘.",
    "",
    ...(matrix
      ? [
          "## 채널 우선순위 (이 순서로 힘을 나눠)",
          ...matrixText(matrix)
            .split("\n")
            .map((l) => "- " + l),
          "",
        ]
      : []),
    ...(extra && extra.length
      ? [
          "## 비즈니스 캔버스 · 고객 가치 설계",
          ...extra.map((l) => `- ${l}`),
          "",
        ]
      : []),
    "## 말투",
    `- ${brand.tone?.trim() || "담백하고 따뜻하게"}`,
    ...toneRules.map((r) => `- ${r}`),
    "",
    "## 금지",
    `- 금지어: ${BANNED_WORDS.join(", ")}`,
    "- 입력에 없는 가격·영업시간·할인·행사·후기·수상·인증·수치를 만들지 마.",
    "- 경쟁 가게와 비교하거나 손님을 불안하게 만드는 문장을 쓰지 마.",
    "",
    "## 글을 쓸 때마다",
    "- 마지막 줄에 다음 행동(예약·문의·주문 방법) 한 가지를 안내해. 방법은 내가 알려 준 것만 써.",
    "- 다 쓴 뒤 금지어와 지어낸 사실이 없는지 스스로 점검하고 결과만 보여 줘.",
  ]
    .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
    .join("\n")
    .trim();
}
