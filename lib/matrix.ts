import type { ChannelMatrix, MatrixScope, MatrixStyle } from "@/types";

// 밀착 채널 매트릭스: 상권(동네/전국) × 고객이 고르는 기준(실력검증/분위기감성) 2×2.
// 사분면 판정과 근거·처방 문장은 AI가 하고, 채널 순위는 이 표로 고정합니다.

export const SCOPE_LABELS: Record<MatrixScope, string> = {
  local: "동네",
  national: "전국",
};
export const STYLE_LABELS: Record<MatrixStyle, string> = {
  proof: "실력검증형",
  mood: "분위기감성형",
};

export const QUADRANTS: Record<
  `${MatrixScope}-${MatrixStyle}`,
  { label: string; summary: string; channels: [string, string, string] }
> = {
  "local-proof": {
    label: "동네 + 실력검증형",
    summary: "근처 손님이 후기·전문성을 보고 고르는 가게",
    channels: ["네이버 블로그", "네이버 플레이스", "당근"],
  },
  "local-mood": {
    label: "동네 + 분위기감성형",
    summary: "근처 손님이 사진·분위기를 보고 들르는 가게",
    channels: ["네이버 플레이스", "당근", "인스타그램"],
  },
  "national-proof": {
    label: "전국 + 실력검증형",
    summary: "멀리서도 실력·결과를 확인하고 찾아오는 업",
    channels: ["네이버 블로그", "유튜브·릴스", "인스타·스레드"],
  },
  "national-mood": {
    label: "전국 + 분위기감성형",
    summary: "취향과 감성으로 전국에서 찾는 브랜드",
    channels: ["인스타그램", "스레드", "블로그·숏폼광고"],
  },
};

/** 화면 배치: 위 = 실력검증, 아래 = 분위기감성 / 왼쪽 = 동네, 오른쪽 = 전국 */
export const GRID: { scope: MatrixScope; style: MatrixStyle }[] = [
  { scope: "local", style: "proof" },
  { scope: "national", style: "proof" },
  { scope: "local", style: "mood" },
  { scope: "national", style: "mood" },
];

export function quadrantOf(scope: MatrixScope, style: MatrixStyle) {
  return QUADRANTS[`${scope}-${style}`];
}

/** 프롬프트에 넣는 사분면 표 */
export function quadrantTable(): string {
  return GRID.map(({ scope, style }) => {
    const q = quadrantOf(scope, style);
    return `- scope=${scope}, style=${style} (${q.label}): 1순위 ${q.channels[0]} · 2순위 ${q.channels[1]} · 3순위 ${q.channels[2]}`;
  }).join("\n");
}

export function buildMatrix(
  scope: MatrixScope,
  style: MatrixStyle,
  reason: string,
  tips: string[],
): ChannelMatrix {
  const q = quadrantOf(scope, style);
  return {
    scope,
    style,
    label: q.label,
    reason,
    channels: q.channels.map((channel, i) => ({
      rank: i + 1,
      channel,
      tip: tips[i] ?? "",
    })),
  };
}

/** 저장된 값(JSON)을 안전하게 읽습니다. 모양이 다르면 null. */
export function readMatrix(v: unknown): ChannelMatrix | null {
  const m = v as Partial<ChannelMatrix> | null;
  if (
    !m ||
    (m.scope !== "local" && m.scope !== "national") ||
    (m.style !== "proof" && m.style !== "mood")
  )
    return null;
  const tips = Array.isArray(m.channels)
    ? m.channels.map((c) => (typeof c?.tip === "string" ? c.tip : ""))
    : [];
  return buildMatrix(
    m.scope,
    m.style,
    typeof m.reason === "string" ? m.reason : "",
    tips,
  );
}

/** 밀착코치·지시서에 넣는 한 덩어리 글 */
export function matrixText(m: ChannelMatrix): string {
  return [
    `4방향 고객 나침반: ${m.label}${m.reason ? ` (근거: ${m.reason})` : ""}`,
    ...m.channels.map((c) => `${c.rank}순위 ${c.channel}: ${c.tip}`),
  ].join("\n");
}
