// 의견(feedback) 공통 값. 화면과 서버가 같이 씁니다(비밀 값 없음).

export const FEEDBACK_SOURCES = ["simulator", "dashboard"] as const;
export const FEEDBACK_STATUSES = ["new", "reviewed"] as const;
export const FEEDBACK_MAX_LENGTH = 500;

export type FeedbackSource = (typeof FEEDBACK_SOURCES)[number];
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export interface FeedbackItem {
  id: number;
  content: string;
  source: FeedbackSource;
  status: FeedbackStatus;
  created_at: string;
  /** 로그인 사용자의 의견인지(누구인지는 보여 주지 않음) */
  member: boolean;
}

export const SOURCE_LABELS: Record<FeedbackSource, string> = {
  simulator: "체험 페이지",
  dashboard: "대시보드",
};

export const STATUS_LABELS: Record<FeedbackStatus, string> = {
  new: "새 의견",
  reviewed: "확인함",
};
