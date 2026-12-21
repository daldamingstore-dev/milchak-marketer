import type { CheckupDnaAnswers, CheckupDnaKey } from "@/types";

// 비즈니스 DNA 정밀 나침반 16문항 (각 1~5점 객관식)
// - 가로축 d1~d6·d13·d14 (8문항): 1점 = 동네 상권, 5점 = 온라인 확장
// - 세로축 d7~d12·d15·d16 (8문항): 1점 = 실력·검증, 5점 = 분위기·감성
// 16문항 점수를 X/Y 좌표로 바꿔 Math.atan2 로 0°~359° 연속 각도를 계산하고,
// 22.5° 간격 16방위로 16가지 '비즈니스 DNA 유형' 이름표를 붙입니다.
// (기존 12문항 기록의 d1~d12 는 같은 문항·같은 의미를 유지하고 새 4문항은 d13~d16 로 붙였습니다.)

export interface DnaQuestion {
  id: CheckupDnaKey;
  /** scope = 가로축(동네↔온라인) · style = 세로축(실력↔감성) */
  axis: "scope" | "style";
  title: string;
  hint: string;
  /** 1점 쪽 극 */
  lowLabel: string;
  /** 5점 쪽 극 */
  highLabel: string;
}

export const CHECKUP_DNA_QUESTIONS: DnaQuestion[] = [
  // ── 가로축: 동네 상권(1) ↔ 온라인 확장(5) — 6문항
  {
    id: "d1",
    axis: "scope",
    title: "실제 매출 중 가게 반경 3km 안 동네 손님 비중",
    hint: "지난 1~3개월 매출 기준으로 체감해 보세요",
    lowLabel: "거의 다 동네 손님(80%+)",
    highLabel: "거의 다 온라인·전국 손님",
  },
  {
    id: "d2",
    axis: "scope",
    title: "첫 유입 경로",
    hint: "손님이 우리 가게를 처음 알게 되는 길",
    lowLabel: "지나가다·지도 검색",
    highLabel: "인스타·블로그·전국 검색",
  },
  {
    id: "d3",
    axis: "scope",
    title: "상품·서비스 제공 방식",
    hint: "손님이 우리 가게를 이용하는 방식",
    lowLabel: "매장 방문 필수",
    highLabel: "택배·온라인·원격 가능",
  },
  {
    id: "d4",
    axis: "scope",
    title: "재방문 단골을 잡는 힘",
    hint: "단골이 다시 오게 만드는 가장 큰 이유",
    lowLabel: "동네 접근성·케어",
    highLabel: "콘텐츠·팬덤",
  },
  {
    id: "d5",
    axis: "scope",
    title: "고객 객단가·결정 속도",
    hint: "손님이 얼마를, 얼마나 고민하고 결제하는지",
    lowLabel: "가볍게 바로 들르는 소액·일상 소비",
    highLabel: "비교·상담 후 결정하는 고단가",
  },
  {
    id: "d6",
    axis: "scope",
    title: "확장 목표",
    hint: "앞으로 1년, 가게를 어디까지 키우고 싶은지",
    lowLabel: "지금 매장 만석·단골 밀도",
    highLabel: "타지역 유입·택배·온라인 판매 확장",
  },
  // ── 세로축: 실력·검증(1) ↔ 분위기·감성(5) — 6문항
  {
    id: "d7",
    axis: "style",
    title: "손님이 지갑을 여는 이유",
    hint: "결제를 결심하게 만드는 결정적 한 가지",
    lowLabel: "결과·전문성·스펙",
    highLabel: "공간·무드·비주얼",
  },
  {
    id: "d8",
    axis: "style",
    title: "가게 최고 자랑 1가지",
    hint: "소개할 때 가장 먼저 꺼내는 자랑",
    lowLabel: "경력·자격·수치 후기",
    highLabel: "감성 사진·취향",
  },
  {
    id: "d9",
    axis: "style",
    title: "높은 단가를 설득하는 포인트",
    hint: "비싸도 납득하게 만드는 근거",
    lowLabel: "실력·성분·효과",
    highLabel: "브랜드 감성·경험",
  },
  {
    id: "d10",
    axis: "style",
    title: "실제 손님 후기 말투",
    hint: "손님이 리뷰·후기에 남기는 말에 가까운 쪽",
    lowLabel: "\u201c꼼꼼하고 실력 있어요\u201d",
    highLabel: "\u201c예쁘고 감성적이에요\u201d",
  },
  {
    id: "d11",
    axis: "style",
    title: "콘텐츠 주력 소재",
    hint: "올릴 사진·영상을 고를 때 먼저 손이 가는 것",
    lowLabel: "작업 과정·비포애프터·정보 설명",
    highLabel: "공간·일상 무드·스토리텔링",
  },
  {
    id: "d12",
    axis: "style",
    title: "대표님 강점 캐릭터",
    hint: "손님이 기억하는 대표님의 한 줄 이미지",
    lowLabel: "친절한 해결사·전문가",
    highLabel: "취향·감각 큐레이터",
  },
  // ── 가로축 추가 2문항 (d13·d14) — 동네 상권(1) ↔ 온라인 확장(5)
  {
    id: "d13",
    axis: "scope",
    title: "주 고객이 사는 거리",
    hint: "가장 자주 오는 단골은 어디에서 오나요?",
    lowLabel: "반경 3km 이내 동네 이웃",
    highLabel: "전국 각지·해외",
  },
  {
    id: "d14",
    axis: "scope",
    title: "새 소식을 알리는 통로",
    hint: "새 메뉴·행사를 알릴 때 가장 효과가 큰 방법",
    lowLabel: "매장 앞 배너·현수막·방문 안내",
    highLabel: "온라인 검색·릴스·블로그 콘텐츠",
  },
  // ── 세로축 추가 2문항 (d15·d16) — 실력·검증(1) ↔ 분위기·감성(5)
  {
    id: "d15",
    axis: "style",
    title: "사진·글의 주인공",
    hint: "콘텐츠에서 가장 크게 보여 주고 싶은 것",
    lowLabel: "결과물·솔루션·데이터",
    highLabel: "공간·사람·분위기",
  },
  {
    id: "d16",
    axis: "style",
    title: "손님이 친구에게 추천할 때 하는 말",
    hint: "단골이 소개하는 한 문장에 가까운 쪽",
    lowLabel: "\u201c여기 실력 장난 아니야, 확실해\u201d",
    highLabel: "\u201c여기 분위기 미쳤어, 사진 찍어\u201d",
  },
];

export const DNA_SCOPE_KEYS: CheckupDnaKey[] = [
  "d1",
  "d2",
  "d3",
  "d4",
  "d5",
  "d6",
  "d13",
  "d14",
];
export const DNA_STYLE_KEYS: CheckupDnaKey[] = [
  "d7",
  "d8",
  "d9",
  "d10",
  "d11",
  "d12",
  "d15",
  "d16",
];
export const DNA_KEYS: CheckupDnaKey[] = [
  "d1",
  "d2",
  "d3",
  "d4",
  "d5",
  "d6",
  "d7",
  "d8",
  "d9",
  "d10",
  "d11",
  "d12",
  "d13",
  "d14",
  "d15",
  "d16",
];

/** 아직 답하지 않은 기본값 = 3점(가운데) */
export const DEFAULT_DNA_ANSWERS: CheckupDnaAnswers = {
  d1: 3,
  d2: 3,
  d3: 3,
  d4: 3,
  d5: 3,
  d6: 3,
  d7: 3,
  d8: 3,
  d9: 3,
  d10: 3,
  d11: 3,
  d12: 3,
  d13: 3,
  d14: 3,
  d15: 3,
  d16: 3,
};

const clampDna = (v: unknown, fallback = 3): number => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(5, Math.max(1, Math.round(n)));
};

/** 저장·입력값을 1~5 정수 16칸으로 안전하게 정리합니다. 객체가 아니면 null. */
export function normalizeDnaAnswers(raw: unknown): CheckupDnaAnswers | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  const out = {} as CheckupDnaAnswers;
  for (const k of DNA_KEYS) out[k] = clampDna(src[k]);
  return out;
}

/** DNA 응답이 실제로 답해졌는지(전부 3점은 미응답과 같음) */
export function hasDnaSignal(dna: CheckupDnaAnswers | null | undefined): boolean {
  if (!dna) return false;
  const { x, y } = dnaXy(dna);
  return Math.hypot(x, y) >= 0.06;
}

/**
 * 16문항 점수 → X/Y 좌표.
 * X: -1(동네 상권) ~ +1(온라인 확장), Y: -1(분위기·감성) ~ +1(실력·검증)
 */
export function dnaXy(dna: CheckupDnaAnswers): { x: number; y: number } {
  const avg = (keys: CheckupDnaKey[], fn: (score: number) => number) =>
    keys.reduce((sum, k) => sum + fn(clampDna(dna[k])), 0) / keys.length;
  // 가로: 1점 = -1(동네), 3점 = 0, 5점 = +1(온라인)
  const x = avg(DNA_SCOPE_KEYS, (s) => (s - 3) / 2);
  // 세로: 1점 = +1(실력·검증), 3점 = 0, 5점 = -1(분위기·감성)
  const y = avg(DNA_STYLE_KEYS, (s) => (3 - s) / 2);
  return { x, y };
}

const normalizeDeg = (deg: number): number => ((Math.round(deg) % 360) + 360) % 360;

/**
 * 비즈니스 DNA 16문항으로 0°~359° 연속 각도를 계산합니다.
 * - 0° = 위(실력·검증), 시계 방향. 90° = 온라인 확장, 180° = 분위기·감성, 270° = 동네 상권.
 * - 16문항이 모두 3점(가운데)이면 null → 호출한 쪽에서 기존 점수·응답 기준으로 대체합니다.
 */
export function dnaAngle(
  dna: CheckupDnaAnswers | null | undefined,
): number | null {
  if (!dna) return null;
  const { x, y } = dnaXy(dna);
  if (Math.hypot(x, y) < 0.06) return null;
  const deg = (Math.atan2(x, y) * 180) / Math.PI;
  return normalizeDeg(deg);
}

// ── 16가지 비즈니스 DNA 유형 (22.5° 간격 16방위) ─────────────────────────

export interface DnaType {
  id: string;
  /** 이 유형이 놓인 방위 각도(0°=실력·검증 정점, 90°=온라인 확장, 180°=분위기·감성, 270°=동네 상권) */
  center: number;
  emoji: string;
  name: string;
  /** 한 줄 특징 */
  tagline: string;
  /** 1순위 채널 전략 */
  strategy: string;
  /** 이 유형의 강점 2가지 */
  strengths: string[];
  /** 이 유형이 놓치기 쉬운 주의점 2가지 */
  cautions: string[];
  /** 추천 채널 2곳 (4대 채널) */
  channels: string[];
  /** 핵심 액션 3가지 */
  actions: string[];
}

export const DNA_TYPES: DnaType[] = [
  {
    id: "master-artisan",
    center: 0,
    emoji: "🛠️",
    name: "정통 장인 마스터",
    tagline: "한 우물 판 실력으로 승부하는 전문가",
    strategy: "구글·플레이스에 경력·자격·실적 숫자를 근거형으로 정리하세요.",
    strengths: [
      "한 우물을 깊게 판 경력·자격·노하우가 분명해요",
      "작업 과정과 결과물이 곧 신뢰의 증거가 돼요",
    ],
    cautions: [
      "소개글이 짧으면 처음 보는 손님은 실력 차이를 알 수 없어요",
      "온라인에 남겨 두지 않으면 단골 밖으로 새 손님이 들어올 길이 막혀요",
    ],
    channels: ["네이버 플레이스", "구글 비즈니스 프로필"],
    actions: [
      "플레이스 첫 문장에 지역·업종·연차를 함께 넣기",
      "구글 업체 설명에 경력·자격·후기 숫자 정리하기",
      "비포·애프터 작업 사진을 주 1회 소식글로 올리기",
    ],
  },
  {
    id: "proof-mentor",
    center: 22.5,
    emoji: "🎓",
    name: "실력파 권위 멘토",
    tagline: "실력으로 사람을 모으는 온라인 스승",
    strategy: "블로그 사례·구글 설명으로 검색 권위를 쌓고 문의를 받으세요.",
    strengths: [
      "쌓아 온 실력과 경험이 있어 말보다 결과가 먼저 설득해요",
      "가르치고 설명하는 콘텐츠가 검색에서 오래 살아남아요",
    ],
    cautions: [
      "설명이 길어지면 첫 문장에서 무엇을 해 주는지 흐려져요",
      "프로필 첫 줄이 비면 실력이 있어도 문의로 이어지기 어려워요",
    ],
    channels: ["인스타그램", "구글 비즈니스 프로필"],
    actions: [
      "프로필 첫 줄에 '누구에게 무엇을 잘하는지' 쓰기",
      "질문·답 형식의 사례 글을 주 1회 발행하기",
      "구글 업체 설명에 실적·후기 숫자 넣기",
    ],
  },
  {
    id: "authority-builder",
    center: 45,
    emoji: "🏛️",
    name: "온라인 권위 빌더",
    tagline: "전문성과 실적으로 온라인 신뢰를 쌓는 빌더",
    strategy: "구글 비즈니스 프로필·블로그 사례 글로 검색 권위를 구축하세요.",
    strengths: [
      "숫자와 결과로 신뢰를 쌓아 검색에서 먼저 선택받아요",
      "지역을 넘어 찾아오는 손님을 문의로 바꾸는 힘이 있어요",
    ],
    cautions: [
      "사례에 숫자가 없이 감상만 있으면 설득이 약해져요",
      "온라인 채널 갱신이 멈추면 다시 검색 뒤로 밀려요",
    ],
    channels: ["구글 비즈니스 프로필", "네이버 플레이스"],
    actions: [
      "구글 업체 설명에 대표 실적 3가지를 숫자로 적기",
      "플레이스 키워드 5개를 지역+업종 조합으로 채우기",
      "후기·사례 글을 검색 키워드와 함께 주 1회 발행하기",
    ],
  },
  {
    id: "knowledge-pro",
    center: 67.5,
    emoji: "📚",
    name: "지식형 콘텐츠 프로",
    tagline: "아는 것을 쉽게 풀어 도달을 넓히는 전문가",
    strategy: "인스타 릴스·카드뉴스로 도달을 넓히고 구글·블로그로 신뢰를 마감하세요.",
    strengths: [
      "아는 것을 쉽게 풀어 쓰는 설명력이 무기예요",
      "릴스·카드뉴스로 새 손님에게 넓게 닿을 수 있어요",
    ],
    cautions: [
      "재미만 있고 다음 행동(예약·문의) 안내가 빠지기 쉬워요",
      "채널마다 말투가 달라지면 브랜드 신뢰가 흩어져요",
    ],
    channels: ["인스타그램", "구글 비즈니스 프로필"],
    actions: [
      "릴스 첫 3초에 '누구의 어떤 고민'을 던지기",
      "카드뉴스로 핵심 팁 1가지를 4장에 정리하기",
      "프로필 링크에는 예약·문의 한 곳만 걸기",
    ],
  },
  {
    id: "growth-engine",
    center: 90,
    emoji: "🚀",
    name: "온라인 성장 엔진",
    tagline: "플랫폼 감각으로 빠르게 확장하는 성장형",
    strategy: "인스타·구글·블로그에 채널별 톤을 나눠 주 3회 발행하세요.",
    strengths: [
      "플랫폼 흐름을 읽고 빠르게 시도하는 실행력이 있어요",
      "온라인 채널을 넓게 써서 도달이 빠르게 커져요",
    ],
    cautions: [
      "채널을 넓히느라 핵심 메시지가 흐려질 수 있어요",
      "숫자·실적 근거가 비면 반짝 도달 뒤 전환이 약해요",
    ],
    channels: ["인스타그램", "구글 비즈니스 프로필"],
    actions: [
      "채널별 역할 정하기: 인스타는 도달, 구글은 신뢰",
      "주 3회 발행 리듬을 고정하기",
      "프로필 고정 게시물에 실적·후기 숫자 두기",
    ],
  },
  {
    id: "trend-crew",
    center: 112.5,
    emoji: "🎬",
    name: "트렌드 콘텐츠 크루",
    tagline: "요즘 감각으로 시선을 모으는 크리에이터형",
    strategy: "인스타 릴스 중심으로 도달을 넓히고 구글 사진·소개도 함께 최적화하세요.",
    strengths: [
      "요즘 감각과 속도로 시선을 모으는 힘이 있어요",
      "릴스·숏폼을 잘 활용해 도달이 빠르게 퍼져요",
    ],
    cautions: [
      "유행만 따라가면 '무엇을 파는 곳인지'가 남지 않아요",
      "예약·문의 동선이 없으면 도달이 매출로 이어지지 않아요",
    ],
    channels: ["인스타그램", "구글 비즈니스 프로필"],
    actions: [
      "프로필에 업종·지역·예약 방법을 한 줄로 정리하기",
      "릴스를 주 2~3회 같은 무드로 올리기",
      "인기 릴스 첫 장면을 카드뉴스로 재활용하기",
    ],
  },
  {
    id: "mood-designer",
    center: 135,
    emoji: "🎨",
    name: "감성 팬덤 디자이너",
    tagline: "취향과 무드로 전국 팬을 만드는 디자이너",
    strategy: "인스타 피드 무드를 통일하고 해시태그·릴스로 팬덤을 넓히세요.",
    strengths: [
      "취향과 무드가 분명해 사진만으로 구별돼요",
      "저장·공유가 잘 일어나 팬덤이 쌓이는 타입이에요",
    ],
    cautions: [
      "감성만 앞서면 가격·신뢰 근거가 부족해 보여요",
      "피드 톤이 섞이면 브랜드 인상이 약해져요",
    ],
    channels: ["인스타그램", "구글 비즈니스 프로필"],
    actions: [
      "피드 무드를 한 가지 색감으로 통일하기",
      "첫 장은 분위기 사진, 첫 줄은 공감 문장으로 시작하기",
      "해시태그 8~10개로 지역·업종·타깃을 섞기",
    ],
  },
  {
    id: "mood-storyteller",
    center: 157.5,
    emoji: "📖",
    name: "무드 스토리텔러",
    tagline: "일상의 장면을 이야기로 파는 감성 작가",
    strategy: "인스타 스토리·블로그 장문으로 감성 스토리를 차곡차곡 쌓으세요.",
    strengths: [
      "일상의 장면을 이야기로 풀어 공감을 사요",
      "긴 글로 깊은 팬을 만드는 힘이 있어요",
    ],
    cautions: [
      "이야기가 길어지면 무엇을 팔고 어디서 예약하는지 잊혀요",
      "포스팅 간격이 벌어지면 팬덤의 온기가 식어요",
    ],
    channels: ["인스타그램", "구글 비즈니스 프로필"],
    actions: [
      "이야기 끝에 예약·위치 안내 두 줄 넣기",
      "인스타 스토리로 일상 장면을 매일 1개 올리기",
      "블로그 장문에 검색 키워드 자연스럽게 섞기",
    ],
  },
  {
    id: "brand-artist",
    center: 180,
    emoji: "🌙",
    name: "감성 브랜드 아티스트",
    tagline: "보는 순간 끌리는 분위기를 만드는 아티스트",
    strategy: "인스타·플레이스 사진을 한 가지 무드로 통일해 브랜드 세계관을 만드세요.",
    strengths: [
      "보는 순간 끌리는 세계관이 있어요",
      "브랜드 사진·공간의 완성도가 높아 저장이 잘 나요",
    ],
    cautions: [
      "비주얼에 치우치면 '왜 여기여야 하는지' 근거가 약해요",
      "온라인에서 오프라인으로 이어지는 예약·방문 안내가 필요해요",
    ],
    channels: ["인스타그램", "구글 비즈니스 프로필"],
    actions: [
      "인스타 사진을 한 가지 무드로 통일하기",
      "프로필에 '공간·상품·예약' 세 단어로 요약하기",
      "월 1회 브랜드 세계관 카드뉴스 발행하기",
    ],
  },
  {
    id: "golmok-mood-creator",
    center: 202.5,
    emoji: "🏮",
    name: "골목 무드 크리에이터",
    tagline: "동네 골목의 분위기를 사진으로 파는 감성 대표",
    strategy: "인스타 분위기 사진과 당근 소식으로 동네 단골을 확보하세요.",
    strengths: [
      "동네 골목의 분위기를 사진으로 잘 살려요",
      "동네 사람 눈에 '들러 보고 싶은 곳'으로 남아요",
    ],
    cautions: [
      "동네 밖 손님에게는 알려지지 않아 매출이 좁아질 수 있어요",
      "소식글이 뜸하면 골목 단골도 잊어요",
    ],
    channels: ["인스타그램", "네이버 플레이스"],
    actions: [
      "당근 소식 주 1회, 같은 사진과 단골 혜택 올리기",
      "인스타 해시태그에 동네 이름 꼭 섞기",
      "플레이스 사진에 가게 외관·공간 추가하기",
    ],
  },
  {
    id: "local-mood-studio",
    center: 225,
    emoji: "☕",
    name: "동네 감성 스튜디오",
    tagline: "동네에서 사진 찍고 싶게 만드는 감성 공간",
    strategy: "인스타·당근에 같은 무드 사진을 올리고 동네 해시태그로 검색되게 하세요.",
    strengths: [
      "동네에서 사진 찍고 싶게 만드는 공간이에요",
      "분위기만으로 단골이 먼저 말을 거는 타입이에요",
    ],
    cautions: [
      "감성에 비해 가격·메뉴 정보가 눈에 잘 안 들어올 수 있어요",
      "동네 검색 키워드가 비면 지도에서 놓쳐요",
    ],
    channels: ["인스타그램", "네이버 플레이스"],
    actions: [
      "당근 한 줄 소개에 동네+가게 이름 넣기",
      "인스타 첫 장은 공간, 둘째 장은 메뉴 사진으로",
      "플레이스 대표 키워드 5개 채우기",
    ],
  },
  {
    id: "taste-collector",
    center: 247.5,
    emoji: "🧺",
    name: "동네 취향 수집가",
    tagline: "이웃의 취향을 아는 동네 큐레이터",
    strategy: "당근 소식·플레이스 사진으로 단골의 취향을 저격하세요.",
    strengths: [
      "이웃의 취향을 잘 읽어 '딱 내 스타일'이라는 반응을 얻어요",
      "큐레이션·추천 콘텐츠가 자연스러워요",
    ],
    cautions: [
      "취향이 넓어지면 '대표 상품' 하나가 흐려져요",
      "단골 위주라 새 손님 유입구가 좁아요",
    ],
    channels: ["네이버 플레이스", "인스타그램"],
    actions: [
      "대표 상품 1개를 정해 소개글 첫 줄에 두기",
      "당근 소식에 '이번 주 추천' 코너 만들기",
      "플레이스 사진·키워드에 취향 단어 넣기",
    ],
  },
  {
    id: "local-guardian",
    center: 270,
    emoji: "🏘️",
    name: "골목 상권 지킴이",
    tagline: "우리 동네를 누구보다 잘 아는 생활 밀착형",
    strategy: "당근 비즈프로필·플레이스 키워드로 반경 3km를 선점하세요.",
    strengths: [
      "우리 동네를 누구보다 잘 알아 손님의 말을 잘 들어요",
      "반경 3km 단골 밀도가 높아 재방문이 꾸준해요",
    ],
    cautions: [
      "동네 밖 손님을 만날 통로가 없어 성장이 멈출 수 있어요",
      "후기·숫자 근거가 없으면 새 손님이 망설여요",
    ],
    channels: ["네이버 플레이스", "구글 비즈니스 프로필"],
    actions: [
      "플레이스 키워드 5개를 지역명+상품으로 채우기",
      "당근 한 줄 소개에 동네 이름+가게 이름 넣기",
      "단골 후기·사진을 소식글로 주 1회 올리기",
    ],
  },
  {
    id: "local-artisan",
    center: 292.5,
    emoji: "⚒️",
    name: "동네 장인 터줏대감",
    tagline: "동네 손님이 후기로 인정하는 고집 있는 실력자",
    strategy: "플레이스 후기·실적 숫자와 당근 단골 소식으로 신뢰를 쌓으세요.",
    strengths: [
      "동네 손님이 후기로 인정한 고집 있는 실력이 있어요",
      "한 번 온 손님이 다시 찾는 재방문 힘이 커요",
    ],
    cautions: [
      "이 실력이 동네 밖에 알려지지 않아 아까워요",
      "소개글이 늘 같은 말이면 새 손님에게 신선함이 떨어져요",
    ],
    channels: ["네이버 플레이스", "구글 비즈니스 프로필"],
    actions: [
      "플레이스 소식에 후기·실적 숫자와 사진 올리기",
      "당근 소식으로 단골 재방문 혜택 알리기",
      "작업 과정·비포애프터를 주 1회 올리기",
    ],
  },
  {
    id: "trust-builder",
    center: 315,
    emoji: "🤝",
    name: "동네 신뢰 구축가",
    tagline: "한 번 온 손님이 다시 찾게 만드는 신뢰형",
    strategy: "플레이스 소개글·구글 리뷰에 경력·후기 숫자를 집중하세요.",
    strengths: [
      "한 번 온 손님이 다시 찾게 만드는 신뢰가 있어요",
      "동네 검색에서 꾸준히 문의를 받는 안정감이 있어요",
    ],
    cautions: [
      "충성 단골에만 기대다 새 손님 유입이 줄 수 있어요",
      "오래된 소개글 첫 문장은 낡아 보일 수 있어요",
    ],
    channels: ["네이버 플레이스", "구글 비즈니스 프로필"],
    actions: [
      "플레이스 첫 문장을 '지역+업종+대표 상품'으로 새로 쓰기",
      "대표 키워드 5개와 예약 안내를 같은 말로 맞추기",
      "단골 후기를 사진과 함께 소식글로 올리기",
    ],
  },
  {
    id: "proof-crafter",
    center: 337.5,
    emoji: "🧰",
    name: "실력파 장인 크래프터",
    tagline: "경력과 결과물로 조용히 증명하는 장인",
    strategy: "플레이스·블로그 사례 글에 전문성과 숫자 근거를 축적하세요.",
    strengths: [
      "경력과 결과물로 조용히 증명하는 힘이 있어요",
      "한 번 맡으면 다시 찾는 고객 신뢰가 두터워요",
    ],
    cautions: [
      "조용히 일하는 스타일이라 온라인에서는 잘 안 보여요",
      "프로필에 실적이 없으면 가격 비교로만 소비돼요",
    ],
    channels: ["네이버 플레이스", "구글 비즈니스 프로필"],
    actions: [
      "플레이스·블로그 사례 글에 전문성과 숫자 쌓기",
      "구글 리뷰·업체 설명에 연차·건수 적기",
      "대표 작업 사진 5장을 고정 게시물로 두기",
    ],
  },
];

/** 0°~359° 각도 → 22.5° 간격 16방위 중 가장 가까운 비즈니스 DNA 유형 */
export function dnaTypeForAngle(angle: number): DnaType {
  const a = Number.isFinite(angle) ? angle : 315;
  const idx = Math.floor(((((a % 360) + 360) % 360) + 11.25) / 22.5) % 16;
  return DNA_TYPES[idx] ?? DNA_TYPES[0];
}

/** 이 유형이 차지하는 각도 구간(예: 304°~326°) */
export function dnaTypeRangeLabel(t: Pick<DnaType, "center">): string {
  const start = (((t.center - 11.25) % 360) + 360) % 360;
  const end = (((t.center + 11.25) % 360) + 360) % 360;
  return `${Math.round(start)}°~${Math.round(end)}°`;
}

/** 유형 id로 찾기 (없으면 null) */
export function dnaTypeById(id: string): DnaType | null {
  return DNA_TYPES.find((t) => t.id === id) ?? null;
}
