import type { ChannelMatrix, StatementBrand, WeekAction } from "@/types";

// 이번 주 실행 방법 3가지: AI 응답 읽기 + AI가 실패했을 때의 기본 처방(규칙).

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** 세 칸이 다 있는 항목만, 최대 3개 */
export function readActions(raw: unknown): WeekAction[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v: Record<string, unknown> | null) => ({
      what: str(v?.what),
      where: str(v?.where),
      how: str(v?.how),
    }))
    .filter((a) => a.what && a.where && a.how)
    .slice(0, 3);
}

/** 가게 사실을 새로 만들지 않는 기본 처방. 1순위 채널과 '주 1시간 미만' 여부만 반영합니다. */
export function ruleActions(
  brand: StatementBrand,
  matrix: ChannelMatrix,
): WeekAction[] {
  const main = matrix.channels[0]?.channel || "주로 쓰는 채널";
  const busy = brand.q5.includes("주 1시간 미만");
  return [
    {
      what: "소개글을 한 번 고치기",
      where: `${main} 프로필·소개`,
      how: "업종·지역·대표 상품이 한 문장에 보이게 바꾸고, 주문·예약 방법을 마지막 줄에 적어요. 아래 소개글 초안을 쓰면 10분이면 돼요.",
    },
    {
      what: busy ? "사진 1장 소식 1번 올리기" : "사진 소식 2번 올리기",
      where: main,
      how: "대표 상품 사진 1장에 한 줄 설명과 찾아오거나 주문하는 방법을 적어 올려요. 사진은 영업 중에 한 번에 찍어 두세요.",
    },
    {
      what: "손님이 자주 묻는 것 1개에 답해 두기",
      where: `${main} 게시글·고정 글`,
      how: "이번 주에 실제로 받은 질문 1개와 답을 2~3문장으로 올려요. 같은 문의에 다시 쓰면 시간이 줄어요.",
    },
  ];
}
