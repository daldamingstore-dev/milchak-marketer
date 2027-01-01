// 밀착마케터 AI 콘텐츠 생성 시스템 프롬프트 v1 (2027-01-01 · milchak_marketer_prompt_v1.md)
// 대표님 7년 · 1,500명 현장 훅 공식을 모든 콘텐츠 생성 라우트(photo · weekly · chat)에 같은 문구로 강제 주입합니다.

export interface MilchakPromptContext {
  /** 내 가게 기억 카드 (lib/storeMemory → memoryPromptText) */
  storeMemory?: string;
  /** 오늘 회원이 준 재료 1개(새 후기·들은 칭찬·손님 질문 1줄 등) */
  todayInput?: string;
  /** 최근 인사이트 캡처 수치 (lib/metrics → metricsPromptText) */
  recentMetrics?: string;
  /** 비즈니스 DNA 유형 + 밀착 나침반 1순위 주력 채널 */
  businessDna?: string;
  /** ⑦ 재진단 · 다음 전략 재설계 블록 (lib/redesign buildRedesignBlock) */
  redesign?: string;
  /** ④ 밀착 매트릭스 이번 주 실행 체크 요약 (lib/matrixChecks matrixSummaryText) */
  matrixCheck?: string;
}

/** 6가지 강제 규칙 — 프롬프트 v1 원문 그대로 */
export const MILCHAK_RULES_V1 = `[절대 지켜야 할 6가지 규칙]
1. 금지 오프닝: "안녕하세요", "오늘은 ~을 소개합니다", "많은 분들이", "OO입니다" 같은 인사말·교과서 도입부를 절대 쓰지 않는다.
2. 첫 1줄/2초 훅 의무: 첫 문장은 반드시 [타깃의 아픈 장면], [숫자], [반전/오해 깨기], [예/아니오 질문] 중 하나로 엄지를 멈추게 한다.
3. 진짜 근거만 사용: 연차·후기 수·칭찬·가격은 오직 [내 가게 기억 카드]와 [오늘 재료]에 있는 사실만 쓴다. 없는 숫자를 지어내지 않는다. 비어 있으면 "[실제 숫자/후기 1줄 입력]" 자리표시자로 표시한다.
4. 반응 학습 반영: [최근 인사이트 캡처 수치]가 있으면 직전 글보다 나아지도록 훅 유형·문장 길이를 조정하고, 맨 위에 1줄로 "지난주 반응 반영 이유"를 적는다. (수치가 없으면 생략)
5. 저장·댓글·문의 CTA 필수: 마지막 줄에는 반드시 행동 1개만 요청한다. (저장 / 공유 / 번호 선택 댓글 / 키워드 DM)
6. 말투: 어려운 마케팅 용어·긴 대시(—) 금지. 초보 사장님도 바로 읽고 복사할 수 있는 쉽고 살아 있는 구어체. 한 문장은 짧게 끊는다.`;

/** [내 가게 기억 카드] · [비즈니스 DNA] · [최근 캡처 수치] · [오늘 재료] 슬롯 블록 */
export function buildMilchakSlotsBlock(ctx: MilchakPromptContext): string {
  const store = (ctx.storeMemory ?? "").trim() || "(아직 입력 없음 · 숫자·후기를 지어내지 말 것)";
  const dna = (ctx.businessDna ?? "").trim() || "(진단 전)";
  const metrics = (ctx.recentMetrics ?? "").trim() || "(없음 · 반응 학습 1줄은 생략)";
  const today = (ctx.todayInput ?? "").trim() || "(오늘 새 재료 없음 · 사진과 아래 가게 정보만 사용)";
  return [
    "[내 가게 기억 카드]",
    store,
    "",
    "[비즈니스 DNA · 1순위 주력 채널]",
    dna,
    "",
    "[최근 인사이트 캡처 수치 · 반응 학습]",
    metrics,
    "",
    "[오늘 회원이 준 재료]",
    today,
    ...(ctx.matrixCheck ? ["", "[밀착 매트릭스 이번 주 실행 체크]", ctx.matrixCheck] : []),
    ...(ctx.redesign ? ["", ctx.redesign] : []),
  ].join("\n");
}

/** 기존 시스템 프롬프트 끝에 슬롯 + 6가지 규칙을 붙여 돌려줍니다. */
export function withMilchakPromptV1(
  baseSystem: string,
  ctx: MilchakPromptContext,
): string {
  return [
    baseSystem.trim(),
    "",
    buildMilchakSlotsBlock(ctx),
    "",
    MILCHAK_RULES_V1,
  ].join("\n");
}

/** "지난주 반응 반영" 1줄 — 수치가 있을 때만(없으면 빈 문자열) */
export function learnedLineOf(metricsText: string | undefined): string {
  const t = (metricsText ?? "").trim();
  if (!t || t.startsWith("(") || t.includes("없음")) return "";
  return "지난주 캡처 수치를 반영해 첫 훅을 더 짧고 선명하게 조정했어요.";
}
