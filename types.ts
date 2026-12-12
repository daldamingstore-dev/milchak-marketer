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
