// 서비스 이름·슬로건·가격은 이 파일에서만 바꿉니다.
export const BRAND = {
  name: "밀착마케터",
  slogan: "혼자 매출과 홍보가 막막한 사장님을 위한 5분 처방",
  description:
    "혼자 매출과 홍보가 막막한 사장님을 위한, 1:1 밀착 마케팅 파트너. 10가지 질문에 답하면 브랜드 한 문장 3안, 프로필, 이번 주 글감, GEO (AI 검색 노출 점검)를 정리해 드립니다.",
  price: {
    // 단위: 원. 유료 요금은 아직 정하지 않았습니다(null).
    diagnosis: 0,
    monthly: null as number | null,
    currency: "KRW",
  },
} as const;

export function formatPrice(won: number | null): string {
  if (won === null) return "준비 중";
  if (won === 0) return "무료";
  return `${won.toLocaleString("ko-KR")}원`;
}

// localStorage 키
export const STORAGE_KEYS = {
  // v2: 기본 정보 + Q1~Q6 형식 (예전 6문항 답변과 섞이지 않게 키를 바꿈)
  interviewDraft: "milchak:interview-draft-v2",
  interviewStep: "milchak:interview-step-v3",
  /** 마지막 3안 결과(같은 답변이면 다시 호출하지 않기 위해) */
  statementResult: "milchak:statement-result",
  /** 마지막으로 화면에 보여 준 진단(예시 칸 포함). /studio·/history 가 읽음 */
  lastResult: "milchak:last-result",
  /** 매일 성장 기록(날짜별) */
  tracker: "milchak:tracker-v1",
  /** 스튜디오에서 새로 받은 글감 */
  weekly: "milchak:weekly-v2",
  /** 인터뷰 10문항의 고른 답 */
  survey: "milchak:survey-v2",
  /** 오늘·이번 주 미션 체크 */
  missions: "milchak:missions-v1",
  /** 인터뷰에 첨부한 채널 캡처(최대 2장) */
  captures: "milchak:captures-v1",
  /** V2 · 100점 정밀 진단 기록 */
  checkups: "milchak:checkups-v1",
  /** V2 · 채널 최적화 마지막 결과(채널별) */
  channelKit: "milchak:channel-kit-v1",
  /** V2 · 가게 링크 30초 진단 마지막 결과 */
  quickLast: "milchak:quick-last-v1",
  /** V2 · 사진 1장 → 5대 채널 원고 마지막 결과 */
  photoLast: "milchak:photo-last-v1",
  /** V2 · 실행 보드(발행 체크·주간 숫자·후기) */
  board: "milchak:board-v1",
  /** V2 · 4방향 고객 나침반 최근 위치(추천 주력 채널 연결용) */
  compass: "milchak:compass-v1",
  /** /checkup 4단계 입력 중간 저장(이탈 방지) */
  checkupDraft: "milchak:checkup-draft-v1",
  /** /checkup Step 4 린 캔버스 · 고객 가치 설계 (채널킷·스튜디오·코치 연결용) */
  leanCanvas: "milchak:lean-canvas-v1",
  /** 기록 탭: 주간 문의·저장·방문 변화 10초 체크(다음 콘텐츠 추천 반영) */
  weeklyFeedback: "milchak:weekly-feedback-v1",
  /** 밀착 매트릭스 이번 주 실행 체크(완료 항목) */
  matrixChecks: "milchak:matrix-checks-v1",
  /** 주간 AI 성과 피드백 리포트 마지막 결과(다음 주 원고 프롬프트 반영) */
  weeklyAiFeedback: "milchak:weekly-ai-feedback-v1",
  /** 폰↔PC 서버 동기화 대상 4종 (lib/deepIntake.ts DEEP_INTAKE_KEY 와 같은 값) */
  deepIntake: "milchak:deep-intake-v1",
  /** lib/storeMemory.ts MEMORY_KEY 와 같은 값(기억 카드) */
  storeMemory: "milchak:store-memory-v1",
  /** lib/stores.ts STORES_KEY 와 같은 값(매장 목록·활성 매장) */
  stores: "milchak:stores-v1",
  /** lib/metrics.ts METRICS_KEY 와 같은 값(캡처 수치 누적) */
  metrics: "milchak:metrics-v1",
  /** lib/stateSync.ts STATE_SYNC_META_KEY 와 같은 값(마지막 동기화 기록) */
  stateSync: "milchak:state-sync-v1",
} as const;
