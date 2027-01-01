// 화면 상단 아카이브 알약 탭 구성 (예전 '실행 도구' 분리 메뉴를 통합)
export interface NavPill {
  href: string;
  label: string;
  matchPrefix?: string[];
}

export const DIAGNOSE_TABS: NavPill[] = [
  { href: "/checkup", label: "100점 정밀 진단" },
  { href: "/quick", label: "링크 30초 진단" },
  { href: "/result", label: "AI 진단 리포트" },
];

export const CREATE_TABS: NavPill[] = [
  { href: "/channel-kit", label: "5대 채널 최적화 세팅" },
  { href: "/photo", label: "사진→5대 채널 원고·카드" },
  { href: "/studio", label: "주간 글감" },
];

export const RECORD_TABS: NavPill[] = [
  { href: "/history", label: "전체 기록", matchPrefix: ["/history"] },
  { href: "/board", label: "실행 보드" },
  { href: "/tracker", label: "매일 성장 기록" },
];
