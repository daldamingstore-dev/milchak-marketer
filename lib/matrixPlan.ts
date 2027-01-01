import { normalizeCompassAngle, sectorForAngle, COMPASS_SECTORS, type CompassSectorKey } from "@/lib/compass";
import type { KitChannelKey } from "@/types";

// 밀착 매트릭스 · 6대 채널 실행표 (순수 상수·함수)
// - 밀착 나침반(0°~359°)으로 방향을 잡은 뒤, 6대 채널(인스타그램·스레드·네이버 플레이스·네이버 블로그·당근 비즈프로필·구글 비즈니스 프로필)에
//   무엇을 채울지 짜 주는 실행 전략표입니다.
// - 4분면: 동네 상권형 ↔ 온라인 확장형 × 실력·검증형 ↔ 분위기·감성형

export const COMPASS_MATRIX_CONCEPT = {
  compass: {
    emoji: "🧭",
    name: "밀착 나침반",
    range: "0°~359° 방향 나침반",
    role: "지금 우리 가게가 어느 방향으로 가야 하는지 잡아 주는 100점 정밀 진단 · 비즈니스 DNA 방향 나침반",
    how: "100점 정밀 진단 10문항 + 비즈니스 DNA 16문항으로 내 위치 각도를 계산하고, 1순위 주력 채널과 맞춤 처방을 드려요.",
  },
  matrix: {
    emoji: "🗺️",
    name: "밀착 매트릭스",
    range: "6대 채널 실행표 · 4분면",
    role: "나침반으로 방향을 잡은 뒤 6대 채널(인스타그램·스레드·네이버 플레이스·네이버 블로그·당근·구글)에 무엇을 채울지 짜 주는 실행 전략표",
    how: "동네 상권형 ↔ 온라인 확장형 × 실력·검증형 ↔ 분위기·감성형 4분면 중 우리 가게가 선 칸의 채널별 실행 항목을 알려 드려요.",
  },
  flow: "나침반으로 방향을 잡고, 매트릭스로 매일 실행합니다.",
} as const;

export interface MatrixChannelPlan {
  key: KitChannelKey;
  emoji: string;
  label: string;
  /** 이 채널에 무엇을 채울지 (짧은 실행 항목 2~3개) */
  fills: string[];
}

export interface MatrixQuadrantPlan {
  key: CompassSectorKey;
  /** 4분면 이름 (동네 상권형 × 실력·검증형 등) */
  quadrantName: string;
  shortLabel: string;
  summary: string;
  /** 이 분면의 한 줄 실행 방향 */
  vibe: string;
  channels: MatrixChannelPlan[];
}

const CHANNEL_META: Record<KitChannelKey, { emoji: string; label: string }> = {
  instagram: { emoji: "📸", label: "인스타그램" },
  threads: { emoji: "🧵", label: "스레드" },
  place: { emoji: "📍", label: "네이버 플레이스" },
  blog: { emoji: "📝", label: "네이버 블로그" },
  daangn: { emoji: "🥕", label: "당근 비즈프로필" },
  google: { emoji: "🗺️", label: "구글 비즈니스 프로필" },
};

// 6대 채널 순서: 인스타그램 · 스레드 · 네이버 플레이스 · 네이버 블로그 · 당근 비즈프로필 · 구글 비즈니스 프로필
const ORDER: KitChannelKey[] = [
  "instagram",
  "threads",
  "place",
  "blog",
  "daangn",
  "google",
];

function withMeta(
  key: CompassSectorKey,
  fill: Record<KitChannelKey, string[]>,
): MatrixChannelPlan[] {
  return ORDER.map((c) => ({
    key: c,
    emoji: CHANNEL_META[c].emoji,
    label: CHANNEL_META[c].label,
    fills: fill[c],
  }));
}

export const MATRIX_QUADRANTS: Record<CompassSectorKey, MatrixQuadrantPlan> = {
  "local-proof": {
    key: "local-proof",
    quadrantName: "동네 상권형 × 실력·검증형",
    shortLabel: "동네 × 실력",
    summary: COMPASS_SECTORS["local-proof"].summary,
    vibe: "동네 검색에서 '믿고 가는 실력 있는 가게'로 먼저 보이게 채워요.",
    channels: withMeta("local-proof", {
      instagram: [
        "작업 과정·비포애프터 사진",
        "캡션에 후기 숫자와 지역 해시태그",
        "프로필 첫 줄에 지역+업종",
      ],
      threads: [
        "고정 첫 글: 동네에서 가장 자신 있는 한 가지",
        "주제 태그에 지역+업종, 질문형 스레드로 댓글",
      ],
      place: [
        "소개글 첫 문장: 지역+업종+연차·실적",
        "대표 키워드 5개: 지역명+상품",
        "소식글: 후기 사진 + 예약 안내",
      ],
      blog: [
        "블로그명·별명에 지역+가게 이름",
        "작업 과정·후기 글을 검색 키워드와 함께 주 1회",
      ],
      daangn: [
        "한 줄 소개: 동네 이름+가게 이름+전문 분야",
        "주 1회 소식: 단골 혜택·예약 방법",
      ],
      google: [
        "업체 설명: 경력·건수·후기 숫자",
        "영업시간·주차·예약 방법 빠짐없이",
      ],
    }),
  },
  "national-proof": {
    key: "national-proof",
    quadrantName: "온라인 확장형 × 실력·검증형",
    shortLabel: "온라인 × 실력",
    summary: COMPASS_SECTORS["national-proof"].summary,
    vibe: "검색·사례로 실력을 증명해 멀리서도 찾아오게 채워요.",
    channels: withMeta("national-proof", {
      instagram: [
        "프로필 첫 줄: 누구에게 무엇을 잘하는지",
        "고정 게시물: 실적·후기·사례 숫자",
      ],
      threads: [
        "실적·사례 숫자를 짧은 스레드로 연재",
        "고정 첫 글에 전문 분야와 대표 성과 고정",
      ],
      place: [
        "소개글: 전문 분야+대표 실적",
        "대표 키워드 5개: 업종·지역 검색어",
      ],
      blog: [
        "사례 글 제목에 지역+업종+숫자",
        "카테고리를 사례·후기·이용 안내로 정리",
      ],
      daangn: [
        "동네 재방문 안내용 소식만 가볍게",
        "단골 혜택·예약 방법 한 줄",
      ],
      google: [
        "업체 설명: 숫자로 된 실적·후기 근거",
        "새 소식 월 1~2회: 사례·결과",
      ],
    }),
  },
  "local-mood": {
    key: "local-mood",
    quadrantName: "동네 상권형 × 분위기·감성형",
    shortLabel: "동네 × 감성",
    summary: COMPASS_SECTORS["local-mood"].summary,
    vibe: "동네 이웃이 사진·분위기를 보고 들르게 채워요.",
    channels: withMeta("local-mood", {
      instagram: [
        "첫 장: 공간·분위기 사진",
        "캡션 첫 줄 공감 문장+동네 해시태그",
      ],
      threads: [
        "공간·상품 사진 한 장과 짧은 공감 문장",
        "이웃에게 묻는 질문 스레드로 대화 시작",
      ],
      place: [
        "사진: 외관·공간·대표 상품을 같은 톤으로",
        "소식: 계절·신메뉴 무드 사진",
      ],
      blog: [
        "블로그명·소개글을 같은 무드의 말투로",
        "방문 후기·공간 사진을 카테고리별로 정리",
      ],
      daangn: [
        "한 줄 소개: 동네 이름+가게 이름+한 줄 무드",
        "주 1회 소식: 사진+단골 혜택",
      ],
      google: [
        "사진·소개를 인스타와 같은 톤으로",
        "영업시간·주차·예약 안내",
      ],
    }),
  },
  "national-mood": {
    key: "national-mood",
    quadrantName: "온라인 확장형 × 분위기·감성형",
    shortLabel: "온라인 × 감성",
    summary: COMPASS_SECTORS["national-mood"].summary,
    vibe: "취향과 무드로 전국에 팬을 만들도록 채워요.",
    channels: withMeta("national-mood", {
      instagram: [
        "피드를 한 가지 무드로 통일",
        "주 2~3회 카드뉴스·릴스 · 해시태그 8~10개",
      ],
      threads: [
        "취향·무드 이야기로 공감 훅 스레드 발행",
        "고정 첫 글에 브랜드 세계관과 저장할 이유",
      ],
      place: [
        "매장·상품 사진을 인스타와 같은 무드로",
        "소식: 브랜드 이야기·시즌 한정",
      ],
      blog: [
        "블로그명·별명·카테고리를 브랜드 무드로 통일",
        "시즌 한정·브랜드 이야기 글을 해시태그와 함께",
      ],
      daangn: [
        "동네 손님용 소식에 같은 무드 사진 재활용",
        "예약 방법 한 줄",
      ],
      google: [
        "사진: 대표 비주얼·공간",
        "업체 설명 첫 문장: '누구를 위한 곳'",
      ],
    }),
  },
};

export interface MatrixPlan extends MatrixQuadrantPlan {
  angle: number;
  quadrant: CompassSectorKey;
}

/** 각도(0°~359°) → 밀착 매트릭스의 현재 4분면과 6대 채널 실행 항목 */
export function matrixPlanForAngle(angle: number): MatrixPlan {
  const a = normalizeCompassAngle(angle);
  const quadrant = sectorForAngle(a);
  return { ...MATRIX_QUADRANTS[quadrant], angle: a, quadrant };
}

/** 2×2 배치 순서 (위: 실력·검증 / 아래: 분위기·감성, 왼쪽: 동네 / 오른쪽: 온라인) */
export const MATRIX_GRID: { key: CompassSectorKey; scopeEmoji: string }[] = [
  { key: "local-proof", scopeEmoji: "🏘️" },
  { key: "national-proof", scopeEmoji: "🚀" },
  { key: "local-mood", scopeEmoji: "🏘️" },
  { key: "national-mood", scopeEmoji: "🚀" },
];
