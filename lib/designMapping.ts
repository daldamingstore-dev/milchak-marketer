import { dnaTypeForAngle } from "@/lib/dna";
import type { CardIndustryKey } from "@/lib/cardNewsEngine";

// ② 업종·DNA → 디자인 3안 자동 매핑 (순수 함수, 서버·브라우저 공용)
// - CardSetMaker(200종 템플릿): 내 가게 기억 카드의 업종 글에서 업종 필터 기본값을 고릅니다.
// - CardNewsStudio(업종별 맞춤 디자인 3안): 저장된 나침반 각도(비즈니스 DNA 유형)로 추천 무드 1개를 고릅니다.
// 두 함수 모두 추천일 뿐이라 화면에서 언제든 수동으로 바꿀 수 있습니다.

export type DesignMood = "minimal" | "warm" | "impact";

const INDUSTRY_RULES: { key: CardIndustryKey; words: string[] }[] = [
  {
    key: "beauty",
    words: [
      "뷰티",
      "네일",
      "헤어",
      "미용",
      "피부",
      "에스테틱",
      "화장품",
      "왁싱",
      "속눈썹",
      "메이크업",
      "마사지",
      "스파",
      "살롱",
      "스타일링",
      "반영구",
      "문신",
    ],
  },
  {
    key: "expert",
    words: [
      "강사",
      "교육",
      "컨설팅",
      "클래스",
      "학원",
      "과외",
      "코칭",
      "세무",
      "회계",
      "법무",
      "노무",
      "마케팅",
      "전문가",
      "작가",
      "아카데미",
      "레슨",
      "헬스",
      "필라테스",
      "요가",
      "트레이너",
      "재활",
      "운동",
      "상담",
      "심리",
      "병원",
      "의원",
      "치과",
      "한의원",
    ],
  },
  {
    key: "shop",
    words: [
      "쇼핑몰",
      "스토어",
      "판매",
      "굿즈",
      "공방",
      "수공예",
      "핸드메이드",
      "의류",
      "패션",
      "잡화",
      "액세서리",
      "리빙",
      "인테리어",
      "소품",
      "도자기",
      "가죽",
      "꽃",
      "플라워",
      "반려동물",
      "펫",
    ],
  },
  {
    key: "food",
    words: [
      "카페",
      "커피",
      "음식",
      "외식",
      "식당",
      "베이커리",
      "빵",
      "디저트",
      "제과",
      "주점",
      "술집",
      "레스토랑",
      "분식",
      "치킨",
      "고기",
      "국밥",
      "초밥",
      "김밥",
      "떡",
      "브런치",
      "푸드",
      "케이터링",
      "반찬",
      "정육",
      "수산",
      "과일",
      "마트",
    ],
  },
];

/** 업종 글 → 카드뉴스 200종 업종 필터 key. 맞는 단어가 없으면 null */
export function recommendCardIndustry(
  industryText: string | null | undefined,
): { key: CardIndustryKey; from: string } | null {
  const text = (industryText ?? "").trim();
  if (!text) return null;
  for (const rule of INDUSTRY_RULES) {
    const hit = rule.words.find((w) => text.includes(w));
    if (hit) return { key: rule.key, from: hit };
  }
  return null;
}

/** 나침반 각도 → 추천 표지 무드 1개 (비즈니스 DNA 유형 기반) */
export function recommendMoodForAngle(angle: number): {
  mood: DesignMood;
  dnaId: string;
  dnaName: string;
  reason: string;
} {
  const a = Number.isFinite(angle) ? (((angle % 360) + 360) % 360) : 315;
  const dna = dnaTypeForAngle(a);
  // 0°=위(실력·검증) 시계 방향 · 90°=온라인 확장 · 180°=분위기·감성 · 270°=동네 상권
  const x = Math.sin((a * Math.PI) / 180);
  const y = Math.cos((a * Math.PI) / 180);
  const proof = y >= 0;
  const online = x >= 0.35;
  if (proof) {
    return {
      mood: "minimal",
      dnaId: dna.id,
      dnaName: dna.name,
      reason: "실력·검증·숫자로 신뢰를 보여 주는 유형이라 여백이 넓고 또렷한 깔끔 미니멀 무드를 추천해요.",
    };
  }
  if (!online) {
    return {
      mood: "warm",
      dnaId: dna.id,
      dnaName: dna.name,
      reason: "동네 손님에게 사진·분위기로 다가가는 유형이라 크림빛 종이와 부드러운 온기의 웜 감성 무드를 추천해요.",
    };
  }
  return {
    mood: "impact",
    dnaId: dna.id,
    dnaName: dna.name,
    reason: "온라인에서 취향과 존재감으로 스크롤을 멈추게 하는 유형이라 딥 플럼과 핑크 포인트의 강한 임팩트 무드를 추천해요.",
  };
}
