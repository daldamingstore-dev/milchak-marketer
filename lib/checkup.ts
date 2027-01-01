import { normalizeDnaAnswers } from "@/lib/dna";
import { normalizeLeanCanvas } from "@/lib/leanCanvas";
import { normalizeStoreInfo, storeIndustry } from "@/lib/storeInfo";
import type {
  BottleneckType,
  CheckupArea,
  CheckupComparison,
  CheckupProfileAnswers,
  CheckupQuestionId,
  CheckupRecord,
  CheckupScores,
  CheckupTiming,
} from "@/types";

// 100점 정밀 진단 키트: 유입(30) + 신뢰(40) + 전환(30) = 100점.
// 문항마다 0~10점(1점 단위), 0·3·5·8·10 5단계 기준선을 함께 보여 줍니다.
// 점수·병목 유형·전후 비교는 모두 규칙으로 계산합니다(AI 호출 없음, 같은 답이면 같은 결과).

export interface CheckupSection {
  area: CheckupArea;
  label: string;
  /** 영역 만점(유입 30 · 신뢰 40 · 전환 30) */
  max: number;
  desc: string;
  emoji: string;
}

export const CHECKUP_SECTIONS: CheckupSection[] = [
  { area: "inflow", label: "유입", max: 30, desc: "손님이 나를 발견하는 힘", emoji: "📣" },
  { area: "trust", label: "신뢰", max: 40, desc: "들어온 손님이 믿는 힘", emoji: "🤝" },
  { area: "conversion", label: "전환", max: 30, desc: "문의·예약으로 이어지는 힘", emoji: "💬" },
];

export const AREA_MAX: Record<CheckupArea, number> = {
  inflow: 30,
  trust: 40,
  conversion: 30,
};

export const AREA_LABEL: Record<CheckupArea, string> = {
  inflow: "유입",
  trust: "신뢰",
  conversion: "전환",
};

export interface CheckupQuestion {
  id: CheckupQuestionId;
  area: CheckupArea;
  title: string;
  /** 질문을 풀어 쓴 한 줄 설명 */
  hint: string;
  guide0: string;
  /** 5단계 세분화(2027-01-01): 0 · 3 · 5 · 8 · 10점 */
  guide3: string;
  guide5: string;
  guide8: string;
  guide10: string;
  /** 점수가 낮을 때 이번 주에 할 보완 한 가지 */
  improve: string;
}

export const CHECKUP_QUESTIONS: CheckupQuestion[] = [
  // ① 유입 진단 (30점)
  {
    id: "q1",
    area: "inflow",
    title: "Q1. 업로드 일관성",
    hint: "최근 2주간 주력 채널에 새 글·영상을 꾸준히 올리고 있는 정도",
    guide0: "1개월 0건",
    guide3: "월 1~2회",
    guide5: "주 1회",
    guide8: "주 2회",
    guide10: "주 3회 이상 꾸준히 발행",
    improve: "이번 주부터 같은 요일·시간에 주 2회 올리기로 정해 보세요. 사진 1장 + 한 줄 설명이면 충분해요.",
  },
  {
    id: "q2",
    area: "inflow",
    title: "Q2. 검색·발견 노출",
    hint: "고객이 업종+지역을 검색했을 때 우리 가게가 눈에 띄는 정도",
    guide0: "지역+업종 검색 안 나옴",
    guide3: "가게 이름 검색만 됨",
    guide5: "2~3페이지 노출",
    guide8: "1페이지 중하위",
    guide10: "상위 노출·추천 유입",
    improve: "가게 이름·업종·지역·대표 상품을 한 문장에 넣어 프로필과 플레이스 소개글 첫 줄을 고쳐 보세요.",
  },
  {
    id: "q3",
    area: "inflow",
    title: "Q3. 첫 3초 흡입력",
    hint: "게시물·영상 첫 화면만 보고 손님이 스크롤을 멈출 만한 매력",
    guide0: "단순 공지·풍경컷",
    guide3: "사진만 깔끔",
    guide5: "깔끔하나 평범함",
    guide8: "첫 줄에 궁금증",
    guide10: "타깃 고민을 3초 안에 찌름",
    improve: "첫 장·첫 줄을 '누구의 어떤 고민'으로 시작해 보세요. 예: \"출근길 3분이 아까운 분께\"",
  },
  // ② 신뢰 진단 (40점)
  {
    id: "q4",
    area: "trust",
    title: "Q4. 3초 소개글 명확성",
    hint: "프로필·플레이스 첫 줄만 보고 '뭘 잘하는 곳인지' 바로 이해되는 정도",
    guide0: "인사말만 있음",
    guide3: "가게 이름·위치만",
    guide5: "업종만 보임",
    guide8: "누구에게 뭘 잘하는지 보임",
    guide10: "누구에게 뭘 잘하는지 3초 만에 이해",
    improve: "'누구를 위한 + 무엇을 잘하는 + 어떻게 예약'까지 세 줄로 소개글을 다시 적어 보세요.",
  },
  {
    id: "q5",
    area: "trust",
    title: "Q5. 후기·증거 축적",
    hint: "최근 3개월 내 실제 손님 후기·결과물 사진이 충분히 쌓여 있는 정도",
    guide0: "0~2건·오래됨",
    guide3: "3~5건 오래됨",
    guide5: "월 3~5건",
    guide8: "월 6건 이상 최신",
    guide10: "최신 후기·사례 매주 쌓임",
    improve: "이번 주 받은 후기 1건을 사진과 함께 올리고, 손님 동의를 받은 한 줄 후기를 모아 두세요.",
  },
  {
    id: "q6",
    area: "trust",
    title: "Q6. 나만의 차별 기준",
    hint: "경쟁 가게 대신 우리 가게를 선택해야 할 이유(기준·숫자)가 드러나는 정도",
    guide0: "남들과 똑같음",
    guide3: "장점은 있는데 막연함",
    guide5: "장점 있으나 근거 약함",
    guide8: "숫자·사례 1개 있음",
    guide10: "숫자·스토리로 명확히 입증",
    improve: "우리 가게만의 숫자 하나(년수·건수·비율·재료·시간)를 찾아 소개글과 소식글에 넣어 보세요.",
  },
  {
    id: "q7",
    area: "trust",
    title: "Q7. 모바일 명함·소개서 구비",
    hint: "카톡으로 한 번에 보낼 수 있는 깔끔한 모바일 명함·1장 소개서가 준비된 정도",
    guide0: "없음",
    guide3: "카톡 소개 문구만",
    guide5: "구형 이미지·텍스트",
    guide8: "깔끔한 1장 소개서 있음",
    guide10: "예약까지 연결된 웹명함 완비",
    improve: "가게 소개 1장과 예약 링크를 묶어 카톡으로 보낼 수 있는 모바일 명함을 만들어 두세요.",
  },
  // ③ 전환 진단 (30점)
  {
    id: "q8",
    area: "conversion",
    title: "Q8. 1클릭 문의 동선",
    hint: "손님이 링크를 눌렀을 때 헤매지 않고 바로 예약·카톡으로 연결되는 정도",
    guide0: "링크 없음",
    guide3: "링크 있으나 연결 안 됨",
    guide5: "있으나 단계 복잡",
    guide8: "2단계 안에 연결",
    guide10: "어디서든 1번에 카톡·예약 연결",
    improve: "프로필 링크를 예약·카톡 1개로 줄이고, 모든 글 마지막에 같은 안내 문구를 붙여 보세요.",
  },
  {
    id: "q9",
    area: "conversion",
    title: "Q9. 가격·상품 투명성",
    hint: "물어보기 전에 메뉴·가격·이용 방법이 한눈에 정리돼 있는 정도",
    guide0: "무조건 문의 필수",
    guide3: "대표 메뉴만 보임",
    guide5: "일부만 공개",
    guide8: "메뉴·가격 대부분 공개",
    guide10: "대표 메뉴·가격·절차 한눈에 보임",
    improve: "대표 메뉴 3개와 가격, 이용 순서를 플레이스·소개글에 먼저 적어 보세요.",
  },
  {
    id: "q10",
    area: "conversion",
    title: "Q10. 실제 온라인 문의 성과",
    hint: "최근 1주일간 온라인 채널을 통해 실제 문의·예약이 들어온 체감 수준",
    guide0: "최근 2주 0건",
    guide3: "월 1~2건",
    guide5: "주 1~2건",
    guide8: "주 3~4건",
    guide10: "주 5건 이상 꾸준한 전환",
    improve: "글 마지막에 '예약·문의는 DM/전화'를 한 줄 분명히 적고, 들어온 문의를 매주 숫자로 기록해 보세요.",
  },
];

/** 5단계 선택지(0·3·5·8·10점) — 기존 저장값(0~10 정수)과 100% 호환 */
export const CHECKUP_SCORE_STEPS = [0, 3, 5, 8, 10] as const;

export const CHECKUP_QUESTION_MAP: Record<CheckupQuestionId, CheckupQuestion> =
  Object.fromEntries(CHECKUP_QUESTIONS.map((q) => [q.id, q])) as Record<
    CheckupQuestionId,
    CheckupQuestion
  >;

/** 처음 값은 모두 5점(보통) — 그대로 두면 5점으로 채점됩니다. */
export const DEFAULT_CHECKUP_SCORES: CheckupScores = {
  q1: 5,
  q2: 5,
  q3: 5,
  q4: 5,
  q5: 5,
  q6: 5,
  q7: 5,
  q8: 5,
  q9: 5,
  q10: 5,
};

export interface BottleneckTypeInfo {
  label: string;
  emoji: string;
  tagline: string;
  summary: string;
  prescription: string;
  /** 화면용 색 (배경·테두리·글자) */
  color: string;
  soft: string;
  border: string;
}

export const BOTTLENECK_TYPES: Record<BottleneckType, BottleneckTypeInfo> = {
  inflow: {
    label: "유입 부족형",
    emoji: "🚪",
    tagline: "손님이 우리 가게를 아직 발견하지 못했어요",
    summary:
      "검색 노출과 첫 3초가 약해 가게로 들어오는 입구가 좁아요. 올리는 횟수와 대표 키워드부터 채우면 가장 빨리 반응이 와요.",
    prescription:
      "이번 주는 주 2회 이상 올리기 + 대표 키워드를 플레이스·인스타 소개글에 넣기부터 해 보세요.",
    color: "#1d4ed8",
    soft: "#eff6ff",
    border: "#bfdbfe",
  },
  leak: {
    label: "밑 빠진 독형",
    emoji: "🕳️",
    tagline: "손님은 들어오는데, 믿을 이유를 못 보고 나가요",
    summary:
      "유입보다 신뢰(소개글·후기·차별 기준·모바일 명함)가 약해, 들어온 손님이 그대로 새고 있어요.",
    prescription:
      "프로필 첫 줄에 '누구에게 뭘 잘하는지' 3초 소개글을 넣고, 최신 후기와 숫자 근거를 한곳에 모아 보여 주세요.",
    color: "#b45309",
    soft: "#fffbeb",
    border: "#fde68a",
  },
  conversion: {
    label: "전환 막힘형",
    emoji: "🧱",
    tagline: "관심은 있는데 문의·예약까지 이어지지 않아요",
    summary:
      "보고 머무는 손님은 있지만, 가격·동선·문의 안내가 막혀 다음 행동으로 넘어가지 못해요.",
    prescription:
      "모든 글과 프로필 마지막에 예약·문의 1클릭 동선과 대표 메뉴·가격을 분명하게 적어 주세요.",
    color: "#7c3aed",
    soft: "#f5f3ff",
    border: "#ddd6fe",
  },
  restart: {
    label: "출발 재정비형",
    emoji: "🌱",
    tagline: "기초 세팅이 아직 없어, 순서대로 세우면 빠르게 올라요",
    summary:
      "세 영역이 모두 낮은 단계예요. 욕심내지 말고 채널 1곳과 소개글부터 순서대로 세우는 게 가장 빨라요.",
    prescription:
      "1주차는 채널 1곳(플레이스 또는 인스타) 프로필 한 줄과 사진 3장 세팅부터 시작하세요.",
    color: "#047857",
    soft: "#ecfdf5",
    border: "#a7f3d0",
  },
};

const clampScore = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(10, Math.max(0, Math.round(n)));
};

export function normalizeScores(raw: unknown): CheckupScores {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = {} as CheckupScores;
  for (const q of CHECKUP_QUESTIONS) out[q.id] = clampScore(src[q.id]);
  return out;
}

export function areaScores(scores: CheckupScores): Record<CheckupArea, number> {
  const out: Record<CheckupArea, number> = { inflow: 0, trust: 0, conversion: 0 };
  for (const q of CHECKUP_QUESTIONS) out[q.area] += scores[q.id];
  return out;
}

/** 세 영역 중 만점 대비 가장 낮은 영역 (병목 판독·'가장 약해요' 표시와 같은 기준) */
export function weakestAreaOf(areas: Record<CheckupArea, number>): CheckupArea {
  const order: CheckupArea[] = ["inflow", "trust", "conversion"];
  return order.reduce(
    (a, b) => (areas[b] / AREA_MAX[b] < areas[a] / AREA_MAX[a] - 1e-9 ? b : a),
    order[0],
  );
}

/** 4대 병목 유형 판독 */
export function judgeBottleneck(areas: Record<CheckupArea, number>): BottleneckType {
  const total = areas.inflow + areas.trust + areas.conversion;
  const pct = (a: CheckupArea) => areas[a] / AREA_MAX[a];
  // 세 영역이 모두 낮거나 총점이 40점 이하면 '출발 재정비형'
  if (
    total <= 40 ||
    Math.max(pct("inflow"), pct("trust"), pct("conversion")) < 0.4
  ) {
    return "restart";
  }
  const order: CheckupArea[] = ["inflow", "trust", "conversion"];
  const low = order.reduce((a, b) => (pct(b) < pct(a) - 1e-9 ? b : a), order[0]);
  if (low === "inflow") return "inflow";
  if (low === "trust") return "leak";
  return "conversion";
}

export function lowestQuestion(scores: CheckupScores): CheckupQuestionId {
  return CHECKUP_QUESTIONS.reduce(
    (low, q) => (scores[q.id] < scores[low] ? q.id : low),
    CHECKUP_QUESTIONS[0].id,
  );
}

/** 업종·유입 방식·강점·DNA·가게 정보·린 캔버스를 안전하게 정리합니다(전부 비었으면 null). */
export function normalizeCheckupProfile(raw: unknown): CheckupProfileAnswers | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 40) : "");
  const dna = normalizeDnaAnswers(o.dna);
  const store = normalizeStoreInfo(o.store);
  const leanCanvas = normalizeLeanCanvas(o.leanCanvas);
  const industry = str(o.industry) || storeIndustry(store);
  const profile: CheckupProfileAnswers = {
    industry,
    inflowType: str(o.inflowType),
    strengthType: str(o.strengthType),
    ...(dna ? { dna } : {}),
    ...(store ? { store } : {}),
    ...(leanCanvas ? { leanCanvas } : {}),
  };
  return profile.industry ||
    profile.inflowType ||
    profile.strengthType ||
    dna ||
    store ||
    leanCanvas
    ? profile
    : null;
}

/** 점수 → 기록 한 건 (id·시각은 호출한 쪽에서 채웁니다) */
export function buildCheckup(input: {
  timing: CheckupTiming;
  scores: CheckupScores;
  weeklyInquiries: number | null;
  memo: string;
  createdAt?: string;
  id?: string;
  profile?: CheckupProfileAnswers | null;
}): CheckupRecord {
  const scores = normalizeScores(input.scores);
  const areas = areaScores(scores);
  const total = areas.inflow + areas.trust + areas.conversion;
  return {
    id: input.id ?? `local-${input.createdAt ?? new Date().toISOString()}`,
    timing: input.timing === "after" ? "after" : "before",
    scores,
    weeklyInquiries:
      input.weeklyInquiries === null || !Number.isFinite(input.weeklyInquiries)
        ? null
        : Math.max(0, Math.round(input.weeklyInquiries)),
    memo: (input.memo ?? "").slice(0, 300),
    createdAt: input.createdAt ?? new Date().toISOString(),
    total,
    areas,
    type: judgeBottleneck(areas),
    lowest: lowestQuestion(scores),
    profile: normalizeCheckupProfile(input.profile),
  };
}

/** 저장된 값(JSON) 한 건을 안전하게 읽습니다. 모양이 다르면 null. */
export function readCheckupRecord(v: unknown): CheckupRecord | null {
  const o = v as Partial<CheckupRecord> | null;
  if (!o || typeof o !== "object") return null;
  if (o.timing !== "before" && o.timing !== "after") return null;
  if (typeof o.createdAt !== "string" || Number.isNaN(Date.parse(o.createdAt)))
    return null;
  if (!o.scores || typeof o.scores !== "object") return null;
  const raw = o.scores as Record<string, unknown>;
  if (CHECKUP_QUESTIONS.some((q) => typeof raw[q.id] !== "number")) return null;
  return buildCheckup({
    id: typeof o.id === "string" && o.id ? o.id : undefined,
    timing: o.timing,
    scores: normalizeScores(o.scores),
    weeklyInquiries:
      typeof o.weeklyInquiries === "number" ? o.weeklyInquiries : null,
    memo: typeof o.memo === "string" ? o.memo : "",
    createdAt: o.createdAt,
    profile: normalizeCheckupProfile(o.profile),
  });
}

export function sortCheckups(records: CheckupRecord[]): CheckupRecord[] {
  return [...records].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/** 같은 시점의 가장 최근 기록 */
export function latestOf(
  records: CheckupRecord[],
  timing: CheckupTiming,
): CheckupRecord | null {
  return sortCheckups(records).find((r) => r.timing === timing) ?? null;
}

/** 1주차(Before)와 4주차(After) 비교 */
export function compareCheckups(
  before: CheckupRecord,
  after: CheckupRecord,
): CheckupComparison {
  return {
    before,
    after,
    totalDiff: after.total - before.total,
    areas: CHECKUP_SECTIONS.map((s) => ({
      area: s.area,
      label: s.label,
      max: s.max,
      before: before.areas[s.area],
      after: after.areas[s.area],
      diff: after.areas[s.area] - before.areas[s.area],
    })),
    inquiries: {
      before: before.weeklyInquiries,
      after: after.weeklyInquiries,
      diff:
        before.weeklyInquiries !== null && after.weeklyInquiries !== null
          ? after.weeklyInquiries - before.weeklyInquiries
          : null,
    },
  };
}

/** 영역별 한 줄 진단 (점수대별) */
export function areaAdvice(area: CheckupArea, score: number): string {
  const pct = score / AREA_MAX[area];
  if (area === "inflow") {
    if (pct >= 0.8) return "발견되는 힘이 좋아요. 지금 페이스를 유지하세요.";
    if (pct >= 0.5) return "기본은 있지만 발행 횟수와 대표 키워드가 더 또렷해지면 좋아요.";
    return "먼저 채울 곳이에요. 주 2회 발행 + 대표 키워드 노출부터 시작하세요.";
  }
  if (area === "trust") {
    if (pct >= 0.8) return "믿을 근거가 잘 갖춰져 있어요. 후기·사례를 계속 쌓아 주세요.";
    if (pct >= 0.5) return "소개글·후기·차별 숫자 중 약한 한 칸을 이번 주에 채워 보세요.";
    return "들어온 손님이 나가는 구멍이에요. 3초 소개글과 최신 후기부터 채우세요.";
  }
  if (pct >= 0.8) return "문의·예약으로 이어지는 힘이 좋아요. 같은 동선을 모든 글에 유지하세요.";
  if (pct >= 0.5) return "가격·예약 안내를 한 줄 더 분명하게 하면 전환이 올라가요.";
  return "보는 손님이 행동하지 않아요. 1클릭 예약 동선과 가격 안내부터 고치세요.";
}

export const TIMING_LABEL: Record<CheckupTiming, string> = {
  before: "1주차 사전 진단 (Before)",
  after: "4주차 사후 진단 (After)",
};

export function formatCheckupDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
