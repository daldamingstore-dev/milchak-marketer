// 인터뷰 6문항으로 채워지는 가게 정보
export interface Brand {
  /** 가게 이름 */
  name: string;
  /** 업종과 대표 메뉴·서비스 */
  category: string;
  /** 위치(동네) */
  location: string;
  /** 주로 오는 손님 */
  customer: string;
  /** 손님이 다시 오는 이유(강점) */
  strength: string;
  /** 이번 달 알리고 싶은 것 */
  focus: string;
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
export interface StatementBrand {
  name: string;
  industry: string;
  area: string;
  tone: string;
  /** 업종·주 고객·상품 */
  q1: string;
  /** 손님의 불편·걱정 */
  q2: string;
  /** 대표의 계기와 기준 */
  q3: string;
  /** 재방문 이유와 손님이 실제로 쓰는 말 */
  q4: string;
  /** 채널 상태 */
  q5: string;
  /** 이번 달 목표 */
  q6: string;
}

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
