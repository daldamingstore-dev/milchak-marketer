// 인터뷰(기본 정보 + 6문항)로 채워지는 가게 정보. /api/statement 요청의 brand와 같은 모양입니다.
export interface Brand {
  /** 가게 이름 */
  name: string;
  /** 업종 */
  industry: string;
  /** 지역(동네) */
  area: string;
  /** 원하는 말투 (선택) */
  tone: string;
  /** Q1 업종·주 고객·상품 */
  q1: string;
  /** Q2 손님의 불편·걱정 */
  q2: string;
  /** Q3 대표의 계기와 기준 */
  q3: string;
  /** Q4 재방문 이유와 손님이 실제로 쓰는 말 */
  q4: string;
  /** Q5 채널 상태 */
  q5: string;
  /** Q6 이번 달 목표 */
  q6: string;
  /** 최근 1주 업로드 횟수(숫자 문자열, 비우면 모름) — DB 열 없이 요청·진단 기록에만 담깁니다 */
  uploads_week: string;
  /** 최근 30일 방문/조회수 */
  views_30d: string;
  /** 최근 30일 DM·전화·예약 문의 수 */
  inquiries_30d: string;
  /** 지금 쓰는 인스타/지도 프로필 문구 또는 최근 글 1개 */
  profile_text: string;
}

/** 인터뷰 문항의 키 = Brand의 필드 */
export type BrandField = keyof Brand;

/** 이번 주 글감 한 건 */
export interface Content {
  id: string;
  /** 올릴 곳 */
  channel: "instagram" | "naver_blog" | "naver_place" | "kakao_channel" | "etc";
  title: string;
  /** 글 초안 */
  body: string;
  /** 추천 게시 요일 (예: "화") */
  suggestedDay?: string;
  hashtags?: string[];
}

/** AEO(답변 엔진 최적화) 점검 항목 */
export interface AeoCheckItem {
  id: string;
  label: string;
  done: boolean;
  /** 고치는 방법 한 줄 */
  tip?: string;
}

/** GET /api/dashboard 응답. 화면은 이 모양에만 의존합니다. */
export interface DashboardData {
  brandName: string;
  totalDiagnoses: number;
  lastScore: number;
  nextPlanned: number;
  recent: DashboardRecentItem[];
  source: "mock" | "db";
}

export interface DashboardRecentItem {
  id: number;
  title: string;
  /** YYYY-MM-DD */
  at: string;
}

/** POST /api/statement 요청의 brand (인터뷰 6문항 + 기본 정보) */
export type StatementBrand = Brand;

export type StatementType = "A" | "B" | "C";

export interface Statement {
  type: StatementType;
  /** 28자 이하 */
  text: string;
  use_when: string;
  /** 0~20 */
  score: number;
}

export interface StatementRubric {
  specific: number;
  voice: number;
  unique: number;
  actionable: number;
}

/** POST /api/statement 응답. 성공·실패 모두 이 모양입니다. */
export interface StatementResponse {
  statements: Statement[];
  recommended: StatementType;
  rubric: StatementRubric;
  fallback: boolean;
  usage: { input: number; output: number };
  /** 오늘 한도를 다 써서 AI를 부르지 않았음 */
  limitReached?: boolean;
  /** 오늘 남은 AI 호출 횟수 */
  remaining?: number;
  /** 한도·로그인 안내 문구 */
  message?: string;
  /** 한 번 진단의 나머지 결과(병목·프로필·글감·AEO·지시서). 예전 응답에는 없을 수 있음 */
  report?: DiagnosisReport;
}

/** 진단 결과 한 건 */
export interface Diagnosis {
  id: string;
  /** ISO 날짜 문자열 */
  createdAt: string;
  brand: Brand;
  /** 브랜드 한 문장 3안 */
  oneLiners: [string, string, string];
  /** SNS·지도 프로필 소개글 */
  profile: string;
  /** 이번 주 글감 */
  weeklyContents: Content[];
  /** AEO 점검표 */
  aeoChecklist: AeoCheckItem[];
}

/** 브랜드 코치 출처 카드 한 장 (AI가 실제로 인용한 글만) */
export interface ChatSource {
  title: string;
  /** 0~1, 소수 둘째 자리 */
  similarity: number;
  type: "content" | "case";
}

/** POST /api/chat 응답. 답변·거부·실패 모두 같은 모양 */
export interface ChatResponse {
  answer: string;
  sources: ChatSource[];
  /** true = 호출 오류로 답을 만들지 못함 (근거 없음 거부와 구분) */
  fallback: boolean;
  ms: { embed: number; search: number; generate: number };
  tokens: { input: number; output: number };
  /** 오늘 한도를 다 써서 AI를 부르지 않았음 */
  limitReached?: boolean;
  /** 30일 무료 쿠폰·구독 전이라 잠겨 있음 */
  locked?: boolean;
  /** 오늘 남은 AI 호출 횟수 */
  remaining?: number;
}

// ── 진단 리포트 (/api/statement 의 report) ─────────────────────────────

export type FunnelArea = "inflow" | "trust" | "conversion";

export interface AreaScore {
  label: string;
  score: number;
  max: 5;
  /** 점수의 객관적 근거 1줄 */
  evidence: string;
}

export interface ChecklistItem {
  key: "target" | "problem" | "cta" | "banned" | "voice";
  label: string;
  pass: boolean;
  reason: string;
}

export interface BottleneckReport {
  areas: Record<FunnelArea, AreaScore>;
  total: number;
  max: 15;
  /** 지금 1순위 병목 */
  top: FunnelArea;
  /** 지금 1순위 병목 처방 1문장 */
  prescription: string;
  checklist: ChecklistItem[];
  metrics: {
    uploadsWeek: number | null;
    views30: number | null;
    inquiries30: number | null;
    /** 문의 ÷ 조회 (0~1), 조회가 없으면 null */
    conversionRate: number | null;
  };
  /** AI 판정이 빠져 규칙만으로 채점했는지 */
  partial: boolean;
}

export interface ProfileCopy {
  /** 인스타그램 소개글(150자 이내) */
  instagram: string;
  /** 네이버 플레이스 소개글 */
  naverPlace: string;
}

export type PostChannel = "instagram" | "blog" | "threads" | "place" | "daangn" | "google";

/** 원고에 딸린 추가 묶음(예: 리뷰 답글 예시, 세팅 체크, 쿠폰 문구) */
export interface PostExtra {
  label: string;
  items: string[];
}

export interface ChannelPost {
  /** 인스타그램은 해시태그 5~10개, 나머지는 추천 키워드 5개 */
  keywords: string[];
  /** 블로그만 제목이 있음 */
  title?: string;
  text: string;
  extras?: PostExtra[];
}

/** 카드뉴스 한 장(표지 → 핵심 포인트 → 마지막 행동 유도) */
export interface CardSlide {
  title: string;
  body: string;
}

export interface WeeklyTopic {
  title: string;
  /** 이번 주에 이 글감인 이유 1줄 */
  why: string;
  /** 예전 결과에는 인스타·블로그·스레드만 있을 수 있습니다 */
  posts: Partial<Record<PostChannel, ChannelPost>>;
  /** 카드뉴스 5장 문구(예전 결과에는 없을 수 있음) */
  cards?: CardSlide[];
  /** AI가 실패해 예시로 채운 글감 */
  example?: boolean;
}

/** 밀착 채널 매트릭스: 상권 × 고객이 고르는 기준 */
export type MatrixScope = "local" | "national";
export type MatrixStyle = "proof" | "mood";
export interface ChannelPlanItem {
  rank: number;
  channel: string;
  /** 이 채널 관리 처방 1줄 */
  tip: string;
}
export interface ChannelMatrix {
  scope: MatrixScope;
  style: MatrixStyle;
  /** 예: "동네 + 실력검증형" */
  label: string;
  /** 판단 근거 1줄 */
  reason: string;
  channels: ChannelPlanItem[];
}

/** 이번 주 실행 방법 1가지: 무엇을 · 어디에 · 어떻게 */
export interface WeekAction {
  what: string;
  where: string;
  how: string;
}

/** 첨부 캡처에서 읽은 지금 계정 상태 */
export interface AccountReview {
  summary: string;
  problems: string[];
}

export interface DiagnosisReport {
  bottleneck: BottleneckReport;
  /** 예전 결과에는 없을 수 있습니다 */
  matrix?: ChannelMatrix;
  /** 시간·예산에 맞춘 이번 주 실행 방법 3가지. 예전 결과에는 없을 수 있습니다 */
  actions?: WeekAction[];
  /** 캡처를 첨부했을 때만 있습니다 */
  account?: AccountReview;
  /** 결과 전체(문장·소개글·글감·AEO 팁)에서 찾은 금지어 */
  banned: { count: number; found: string[] };
  profile: ProfileCopy;
  weekly: WeeklyTopic[];
  aeo: AeoCheckItem[];
  /** 내 AI 비서에 붙여 넣는 우리 가게 맞춤 지시서 */
  brief: string;
  /** AI가 실패해 예시로 채운 칸 */
  examples: {
    statements: boolean;
    profile: boolean;
    weekly: boolean;
    aeo: boolean;
    matrix?: boolean;
    actions?: boolean;
  };
}

/** GET /api/diagnosis/latest → { ok, diagnosis: LatestDiagnosis | null } (DB에 저장된 가장 최근 진단) */
export interface LatestDiagnosis {
  at: string;
  statements: Statement[];
  recommended: StatementType;
  rubric: StatementResponse["rubric"] | null;
  bottleneck: BottleneckReport | null;
  matrix: ChannelMatrix | null;
  actions: WeekAction[];
  profile: ProfileCopy | null;
  weekly: WeeklyTopic[];
  aeo: AeoCheckItem[];
  brief: string;
}

// ── V2: 100점 정밀 진단 (/checkup) ──────────────────────────────────
export type CheckupArea = "inflow" | "trust" | "conversion";
export type CheckupTiming = "before" | "after";
export type CheckupQuestionId =
  | "q1"
  | "q2"
  | "q3"
  | "q4"
  | "q5"
  | "q6"
  | "q7"
  | "q8"
  | "q9"
  | "q10";
export type BottleneckType = "inflow" | "leak" | "conversion" | "restart";
export type CheckupScores = Record<CheckupQuestionId, number>;

export interface CheckupRecord {
  id: string;
  timing: CheckupTiming;
  scores: CheckupScores;
  weeklyInquiries: number | null;
  memo: string;
  createdAt: string;
  /** 0~100 */
  total: number;
  areas: Record<CheckupArea, number>;
  type: BottleneckType;
  lowest: CheckupQuestionId;
  /** 4방향 고객 나침반 위치를 찾는 기본 응답(업종·유입 방식·강점) — 예전 기록에는 없을 수 있음 */
  profile?: CheckupProfileAnswers | null;
}

export type CheckupDnaKey =
  | "d1"
  | "d2"
  | "d3"
  | "d4"
  | "d5"
  | "d6"
  | "d7"
  | "d8"
  | "d9"
  | "d10"
  | "d11"
  | "d12"
  | "d13"
  | "d14"
  | "d15"
  | "d16";

/** 비즈니스 DNA 정밀 나침반 16문항 — 각 1~5점 (가로 d1~d6·d13·d14: 동네↔온라인, 세로 d7~d12·d15·d16: 실력↔감성) */
export type CheckupDnaAnswers = Record<CheckupDnaKey, number>;

// ── /checkup Step 4: 업종별 린 캔버스 · 고객 가치 설계 ─────────────────
export type CheckupLeanCanvasKey = "pain" | "outcome" | "edge" | "retention";

/** 항목마다 객관식 칩(choice)과 기타 직접 입력(custom)을 함께 저장합니다. */
export interface CheckupLeanCanvasAnswer {
  choice: string;
  custom: string;
}

export type CheckupLeanCanvas = Record<CheckupLeanCanvasKey, CheckupLeanCanvasAnswer>;

/** 진단 Step 1 — 가게 기본 정보 (1주차 설문과 동일 항목) */
export interface CheckupStoreInfo {
  /** 상호명(가게 이름) */
  name: string;
  /** 업종 선택값 (예: 외식·카페 … 기타(직접 입력)) */
  industryKey: string;
  /** 업종이 기타일 때 직접 입력한 값 */
  industryCustom: string;
  /** 지역/상권 (예: 구미 신평동) */
  area: string;
  /** 운영 기간 (1년 미만 … 10년 이상) */
  tenure: string;
  /** 종사자 수 (1명 / 2명 / 3~5명 / 6~10명 / 11명 이상) */
  staff: string;
  /** 월 온라인/마케팅 투자 비용 (0원 … 100만 원 이상) */
  marketingBudget: string;
}

export interface CheckupProfileAnswers {
  /** 업종 (예: 외식업·카페) */
  industry: string;
  /** 유입 방식 key (visit · reserve · online · expand) */
  inflowType: string;
  /** 강점 표시 방식 key (proof · mood · unsure) */
  strengthType: string;
  /** 비즈니스 DNA 16문항 응답(1~5점). 예전 기록에는 없을 수 있음 */
  dna?: CheckupDnaAnswers | null;
  /** 가게 기본 정보 (Step 1). 예전 기록에는 없을 수 있음 */
  store?: CheckupStoreInfo | null;
  /** 린 캔버스 · 고객 가치 설계 (Step 4). 예전 기록에는 없을 수 있음 */
  leanCanvas?: CheckupLeanCanvas | null;
}

// ── 4방향 고객 나침반 (밀착 채널 매트릭스) ─────────────────────────
export type CompassScope = "local" | "national";
export type CompassStyle = "proof" | "mood";

export interface CompassPoint {
  scope: CompassScope;
  style: CompassStyle;
  /** 방위 각도: 315 동네×실력 · 45 온라인×실력 · 225 동네×감성 · 135 온라인×감성 */
  angle: number;
  /** 예: 315° 동네×실력 */
  bearing: string;
  /** 예: 동네 + 실력검증형 */
  label: string;
  /** 예: 동네×실력 */
  shortLabel: string;
  summary: string;
  /** 추천 주력 채널 1·2순위 (쉬운 이름) */
  channels: [string, string];
  /** 채널 최적화 도구(6대 채널)에서 먼저 추천할 채널 */
  kitChannels: [KitChannelKey, KitChannelKey];
  /** 콘텐츠 스튜디오에서 먼저 보여 줄 채널 */
  studioChannels: [PostChannel, PostChannel];
  /** 1순위 주력 채널 key (6대 채널) · 동적 각도 처방 */
  primaryKey?: KitChannelKey;
  /** 1순위 주력 채널 이름 (예: 네이버 플레이스) */
  primaryChannel?: string;
  /** 이 각도에 맞는 맞춤 마케팅 처방 */
  prescription?: string;
  /** 사분면 키 (local-proof · national-proof · local-mood · national-mood) */
  sector?: string;
  /** 8구역 정밀 키 (예: local-proof-style · national-mood-scope) */
  zone?: string;
  /** 8구역 정밀 이름 (예: 실력·검증 중심 · 동네 상권 밀착) */
  zoneLabel?: string;
  /** 가로(동네↔온라인) · 세로(실력↔감성) 축 비중(합 100) */
  axisShare?: { scope: number; style: number };
  /** 이 각도에 맞는 핵심 실행 액션 2~3줄(짧은 불릿) */
  actions?: string[];
}

export interface SavedCompass extends CompassPoint {
  source: "checkup" | "matrix";
  savedAt: string;
}

export interface CheckupComparison {
  before: CheckupRecord;
  after: CheckupRecord;
  totalDiff: number;
  areas: {
    area: CheckupArea;
    label: string;
    max: number;
    before: number;
    after: number;
    diff: number;
  }[];
  inquiries: { before: number | null; after: number | null; diff: number | null };
}

// ── V2: 6대 채널 3초 최적화 (/channel-kit) ─────────────────────────
// 인스타그램 · 스레드 · 네이버 플레이스 · 네이버 블로그 · 당근 비즈프로필 · 구글 비즈니스 프로필
export type KitChannelKey =
  | "instagram"
  | "threads"
  | "place"
  | "blog"
  | "daangn"
  | "google";
export interface ChannelKitInput {
  channel: KitChannelKey;
  who: string;
  pain: string;
  proof: string;
  brandName: string;
  area: string;
  /** /checkup Step 4 린 캔버스(있으면 프롬프트에 반영) */
  leanCanvas?: CheckupLeanCanvas | null;
}
export interface ChannelKitResult {
  /** 소개글 (스레드는 프로필 소개글, 블로그는 블로그 소개글) */
  intro: string;
  /** 대표 키워드 · 해시태그 · 대화 주제 태그 */
  keywords: string[];
  /** 소식글 · 고정 첫 글 (블로그처럼 소식글 칸이 없는 채널은 빈 문자열) */
  news: string;
  /** 예약 안내 문구 · 첫 댓글 CTA · 하단 공통 서명 */
  booking: string;
  /** 채널별 추가 입력 칸 (스레드 표시 이름, 블로그 블로그명·별명·카테고리 등). 예전 4종 저장 데이터에는 없을 수 있음 */
  extras?: Record<string, string | string[]>;
}
export interface ChannelKitResponse {
  ok: boolean;
  result?: ChannelKitResult;
  fallback?: boolean;
  remaining?: number;
  limitReached?: boolean;
  message?: string;
}

// ── V2: 가게 링크 30초 진단 (/quick) ────────────────────────────────
export type QuickChannelKey = "place" | "instagram" | "google" | "other";
export interface QuickAreaReview {
  /** 0~10 */
  score: number;
  max: 10;
  good: string;
  fix: string;
}
export interface QuickDiagnosisResult {
  summary: string;
  inflow: QuickAreaReview;
  trust: QuickAreaReview;
  conversion: QuickAreaReview;
  /** 이번 주 바로 고칠 3가지 */
  priority: string[];
  notices: string[];
}
export interface QuickResponse {
  ok: boolean;
  result?: QuickDiagnosisResult;
  fallback?: boolean;
  needText?: boolean;
  channel?: QuickChannelKey;
  channelLabel?: string;
  notice?: string;
  remaining?: number;
  limitReached?: boolean;
  message?: string;
}

// ── V2: 사진 1장 → 4채널 원고 + 카드 이미지 (/photo) ────────────────
export interface PhotoChannelCopy {
  /** 인스타그램 캡션(해시태그 제외) */
  instagram: string;
  hashtags: string[];
  blogTitle: string;
  /** 블로그 본문 1,200자 이상 */
  blog: string;
  /** 네이버 플레이스 소식 */
  place: string;
  /** 당근 비즈 소식글 */
  daangn: string;
  /** 스레드 — 2~4줄 짧은 구어체 + 가벼운 질문 (2027-01-01 v1) */
  threads?: string;
  /** 구글 비즈니스 프로필 — 담백·명확한 3~4줄 + 예약/전화 CTA */
  google?: string;
  /** 릴스 촬영 큐시트 — 0~2초 훅 · 3~8초 공감 · 9~15초 근거 · 마지막 2초 CTA + 캡션 + 고정 댓글 */
  reels?: string;
  /** 카드뉴스 7장 구조(1장 표지 ~ 7장 CTA) */
  cardNews?: { title: string; body: string }[];
  /** 지난주 캡처 수치 반영 1줄(수치 있을 때만) */
  learned?: string;
}
export interface PhotoCardCopy {
  /** 왼쪽 위 작은 라벨 */
  label: string;
  /** 표지 메인 제목 */
  title: string;
  /** 본문 요약 */
  summary: string;
  /** 핵심 포인트 3줄 */
  points: string[];
  /** 하단 CTA */
  cta: string;
  /** 계정명·가게명 */
  account: string;
}
export interface PhotoCopyResponse {
  ok: boolean;
  copy?: PhotoChannelCopy;
  cards?: PhotoCardCopy;
  /** ChatGPT 등에서 다른 컷을 만들 때 쓰는 보조 이미지 프롬프트 1줄 */
  imagePrompt?: string;
  fallback?: boolean;
  notices?: string[];
  remaining?: number;
  limitReached?: boolean;
  message?: string;
}

// ── V2: 실행 보드 (/board) ───────────────────────────────────────────
export type BoardChannelKey =
  | "instagram"
  | "reels"
  | "threads"
  | "blog"
  | "place"
  | "daangn";
export interface BoardWeekNumbers {
  inquiries: number | null;
  sales: number | null;
  memo: string;
}
export interface BoardReview {
  id: string;
  customer: string;
  service: string;
  /** 1~5, 없으면 null */
  rating: number | null;
  text: string;
  createdAt: string;
}
export interface BoardState {
  /** 날짜(YYYY-MM-DD) → 올린 채널 목록 */
  checks: Record<string, BoardChannelKey[]>;
  /** 그 주 월요일(YYYY-MM-DD) → 주간 문의·매출 */
  weeks: Record<string, BoardWeekNumbers>;
  reviews: BoardReview[];
  updatedAt: string;
}

// ── 기록 탭: 이번 주 문의·저장·방문 변화 10초 체크 (성과 피드백 루프) ──
export type WeeklyTrend = "up" | "same" | "down";
export interface WeeklyFeedback {
  /** 그 주 월요일(YYYY-MM-DD) */
  weekOf: string;
  /** 문의·저장·방문 변화: 증가 / 유지 / 감소 */
  trend: WeeklyTrend;
  /** 잘된 글감 1줄 */
  bestTopic: string;
  savedAt: string;
}
