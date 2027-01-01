"use client";

import { activeStoreId } from "@/lib/stores";
import {
  readStoreMemory,
  updateStoreMemory,
  type MemoryFieldKey,
  type StoreMemory,
} from "@/lib/storeMemory";

// 밀착마케터 심층 질문지 PART 1~4 · 01~23 (2027-01-01 최종 · 새 구글 폼과 100% 동일)
// - 한 페이지 스크롤 · 모든 객관식/체크박스에 '기타:' 직접 입력칸
// - 응답 원본을 매장별(storeId)로 localStorage 에 영구 저장하고,
//   제출하면 '내 가게 기억 카드'(lib/storeMemory) 필드에 자동 매핑합니다.
//   (기존에 사용자가 직접 적은 notes[] 는 절대 지우지 않습니다.)

export const DEEP_INTAKE_KEY = "milchak:deep-intake-v1";
export const DEEP_INTAKE_EVENT = "milchak:deep-intake-changed";
export const DEEP_INTAKE_TOTAL = 23;

/** 객관식 · 체크박스 맨 아래 '기타:' 선택지 (고르면 직접 입력칸이 열립니다) */
export const ETC = "기타:";
/** 촘촘 드롭다운 맨 아래 '기타(직접 입력)' 선택지 */
export const ETC_SELECT = "기타(직접 입력)";

// ── PART 1. 우리 가게 기본 정보 (01~05) ─────────────────────────────

export const Q02_INDUSTRIES = [
  "카페·베이커리",
  "음식점·식당",
  "뷰티·네일·헤어",
  "소매·편집숍",
  "학원·교육",
  "병원·의원",
  "사진·영상·스튜디오",
  "공방·핸드메이드",
  "세무·법무·노무",
  "프리랜서·1인 크리에이터",
  "온라인 쇼핑몰",
  ETC_SELECT,
];

export const Q02_YEARS = [
  "1년 미만",
  "1~3년",
  "3~5년",
  "5~10년",
  "10년 이상",
  ETC_SELECT,
];

export const Q04_STORES = ["1곳", "2곳", "3~5곳", "6곳 이상", ETC];

export const Q05_CHANNELS = [
  "인스타",
  "스레드",
  "네이버 플레이스",
  "당근",
  "구글",
  "블로그",
  ETC,
];

// ── PART 2. 현재 쓰는 돈 · 시간 · 에너지 점검 (06~12) ──────────────────

export const Q06_AGENCY = [
  "없음(0원)",
  "10만 원 미만",
  "10~20만 원",
  "20~30만 원",
  "30~50만 원",
  "50~70만 원",
  "70~100만 원",
  "100~150만 원",
  "150만 원 이상",
  ETC_SELECT,
];

export const Q07_CONSULTING = [
  "없음(0원)",
  "10만 원 미만",
  "10~30만 원",
  "30~50만 원",
  "50~100만 원",
  "100~150만 원",
  "150~200만 원",
  "200~300만 원",
  "300만 원 이상",
  ETC_SELECT,
];

export const Q08_AI = [
  "없음(0원)",
  "1~2만 원",
  "2~3만 원",
  "3~5만 원",
  "5~8만 원",
  "8~10만 원",
  "10만 원 이상",
  ETC_SELECT,
];

export const Q09_Q10_TIME = [
  "1시간 미만",
  "1~3시간",
  "3~5시간",
  "5~7시간",
  "7시간 이상",
  ETC,
];

export type EnergyRowKey = "plan" | "make" | "noreact" | "steady" | "drain";

export const ENERGY_ROWS: { key: EnergyRowKey; label: string }[] = [
  { key: "plan", label: "① 기획(뭘 올릴지 고민)" },
  { key: "make", label: "② 제작(글·사진·영상)" },
  { key: "noreact", label: "③ 반응 없음(허탈감·지침)" },
  { key: "steady", label: "④ 꾸준함(매일 챙기는 부담)" },
  { key: "drain", label: "⑤ 에너지 소모(스트레스·체력)" },
];

export const ENERGY_COLS = ["매우 힘듦", "힘듦", "보통", "괜찮음"];

export const Q12_INQUIRY = ["있음", "거의 없음", "모름", ETC];

// ── PART 3. 내 가게 진짜 강점 재료 (13~17) ───────────────────────────

export const Q13_REVIEWS = [
  "없음(0개)",
  "1~10개",
  "10~30개",
  "30~50개",
  "50~100개",
  "100~200개",
  "200~500개",
  "500개 이상",
  ETC_SELECT,
];

export const Q15_HESITATION = ["가격", "위치", "후기 부족", "잘 모름", ETC];

/** Q17 주관식 안내 예시 (원문 그대로) */
export const Q17_EXAMPLE =
  "예: 월 문의 2배 증가, 재방문 단골 20명 확보, 주말 예약 마감, 신규 고객 유입 등 원하는 만큼 자유롭게 적어 주세요.";

// ── PART 4. 여유가 생기면 · 의향 확인 (18~23) ────────────────────────

export const Q18_FIRST = [
  "본업·손님 집중",
  "자유로운 휴식",
  "새 상품·메뉴",
  "매출 확장",
  ETC,
];

/** Q19 확정 문구 원본 (토씨 · 줄바꿈 그대로 · 한 글자도 바꾸지 않습니다) */
export const Q19_VALUE_BLOCKS: string[][] = [
  ["매달 100만 원 이상 대행", "수십만 원이 넘는 컨설팅과 교육", "혼자 끌어안은 고민, 쏟아부은 돈과 시간들"],
  ["힘드셨죠.", "앞으로는 비용은 가볍게, 시간은 자유롭게."],
  ["밀착마케터가", "가장 가까이에서 함께하겠습니다."],
];

/** Q19 바로 아래 7단계 플라이휠 무한 루프 문구 (한 줄에 하나씩) */
export const Q19_FLYWHEEL_LINES = [
  "① 내 업종 밀착 진단",
  "② 비즈니스 DNA",
  "③ 밀착 나침반",
  "④ 밀착 매트릭스 설계",
  "⑤ 사진 1장으로 업종별 맞춤 디자인 3안 · 5대 채널 제작",
  "⑥ 캡처 1장으로 성과 수치 · 피드백 PDF 받아보기",
  "⑦ 다음 전략 재설계 루프 ↻",
];
export const Q19_FLYWHEEL_NOTE =
  "이 루프가 매주 돌면서 내 가게 기록이 쌓이고, 결국 진짜 성장으로 갑니다.";

export const Q19_ASK_LEAD =
  "시간당 약 82원(프로 월 59,000원) / 약 40원(라이트 월 29,000원)";
export const Q19_ASK_TAIL = "으로 써 보고 싶으신가요?";

export const Q19_YES = [
  "네, 꼭 써 보고 싶어요",
  "7일 무료로 먼저 써 볼게요",
  "조금 더 궁금해요",
  ETC,
];

export const Q20_FEATURE = [
  "내 업종 밀착 진단",
  "비즈니스 DNA (16종 유형)",
  "밀착 나침반 (주력 채널 찾기)",
  "밀착 매트릭스 (이번 주 실행표)",
  "사진 1장 → 업종별 맞춤 디자인 3안",
  "릴스 훅·큐시트",
  "5대 채널 자동 제작",
  "캡처 1장 → 성과 수치 · 피드백 PDF",
  "다음 전략 재설계 루프 ↻",
  "1:1 서면 피드백 · 카피 첨삭 (VIP)",
  ETC,
];

export const Q21_CHANGE = [
  "문의·DM 수 증가",
  "단골·재방문 고객 확보",
  "저장·댓글·조회수 반응 증가",
  "콘텐츠 기획 시간 단축",
  "“오늘 뭘 올리지?” 고민 해소",
  "예약·매출 안정화",
  ETC,
];

export const Q22_SOURCE = ["인스타", "스레드", "블로그", "강의", "지인 소개", ETC];

// ── 응답 원본 ────────────────────────────────────────────────────

export interface DeepIntake {
  q01Brand: string;
  q01Owner: string;
  q02Industry: string;
  q02IndustryEtc: string;
  q02Area: string;
  q02Years: string;
  q02YearsEtc: string;
  q03Products: string;
  q04Stores: string;
  q04StoresEtc: string;
  q05Channels: string[];
  q05ChannelsEtc: string;
  q06Agency: string;
  q06AgencyEtc: string;
  q07Consulting: string;
  q07ConsultingEtc: string;
  q08Ai: string;
  q08AiEtc: string;
  q09PlanTime: string;
  q09PlanTimeEtc: string;
  q10MakeTime: string;
  q10MakeTimeEtc: string;
  q11Energy: Record<EnergyRowKey, string>;
  q12Inquiry: string;
  q12InquiryEtc: string;
  q13Reviews: string;
  q13ReviewsEtc: string;
  q14Praise: string;
  q15Hesitation: string[];
  q15HesitationEtc: string;
  q16Target: string;
  /** Q17 주관식: 3개월 안에 꼭 이루고 싶은 목표 */
  q17Goal: string;
  q18First: string;
  q18FirstEtc: string;
  q19Yes: string;
  q19YesEtc: string;
  /** Q20 가장 기대되는 기능 (복수 선택) */
  q20Feature: string[];
  q20FeatureEtc: string;
  /** Q21 가장 기대하는 변화 (복수 선택) */
  q21Change: string[];
  q21ChangeEtc: string;
  /** Q22 어디서 알게 되셨나요 (복수 선택) */
  q22Source: string[];
  q22SourceEtc: string;
  /** Q23 기타 하고 싶은 말 */
  q23Words: string;
  submittedAt: string;
  updatedAt: string;
}

const STRING_KEYS: (keyof DeepIntake)[] = [
  "q01Brand",
  "q01Owner",
  "q02Industry",
  "q02IndustryEtc",
  "q02Area",
  "q02Years",
  "q02YearsEtc",
  "q03Products",
  "q04Stores",
  "q04StoresEtc",
  "q05ChannelsEtc",
  "q06Agency",
  "q06AgencyEtc",
  "q07Consulting",
  "q07ConsultingEtc",
  "q08Ai",
  "q08AiEtc",
  "q09PlanTime",
  "q09PlanTimeEtc",
  "q10MakeTime",
  "q10MakeTimeEtc",
  "q12Inquiry",
  "q12InquiryEtc",
  "q13Reviews",
  "q13ReviewsEtc",
  "q14Praise",
  "q15HesitationEtc",
  "q16Target",
  "q17Goal",
  "q18First",
  "q18FirstEtc",
  "q19Yes",
  "q19YesEtc",
  "q20FeatureEtc",
  "q21ChangeEtc",
  "q22SourceEtc",
  "q23Words",
  "submittedAt",
  "updatedAt",
];

const LIST_KEYS: (keyof DeepIntake)[] = [
  "q05Channels",
  "q15Hesitation",
  "q20Feature",
  "q21Change",
  "q22Source",
];

export function emptyDeepIntake(): DeepIntake {
  const base: Record<string, unknown> = {};
  for (const k of STRING_KEYS) base[k] = "";
  for (const k of LIST_KEYS) base[k] = [];
  return {
    ...(base as unknown as DeepIntake),
    q11Energy: { plan: "", make: "", noreact: "", steady: "", drain: "" },
  };
}

function normalizeDeepIntake(raw: unknown): DeepIntake | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const out = emptyDeepIntake();
  const outRec = out as unknown as Record<string, unknown>;
  for (const k of STRING_KEYS) {
    const v = o[k];
    if (typeof v === "string") outRec[k] = v.slice(0, 400);
  }
  for (const k of LIST_KEYS) {
    const v = o[k];
    if (Array.isArray(v)) {
      outRec[k] = v
        .filter((x): x is string => typeof x === "string")
        .map((x) => x.slice(0, 120))
        .slice(0, 16);
    }
  }
  const e = o.q11Energy;
  if (e && typeof e === "object") {
    for (const row of ENERGY_ROWS) {
      const v = (e as Record<string, unknown>)[row.key];
      if (typeof v === "string" && ENERGY_COLS.includes(v)) out.q11Energy[row.key] = v;
    }
  }
  return out;
}

// ── 저장 (매장별) ────────────────────────────────────────────────

type IntakeMap = Record<string, DeepIntake>;

function readMap(): IntakeMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(DEEP_INTAKE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const map: IntakeMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const a = normalizeDeepIntake(v);
      if (a) map[k] = a;
    }
    return map;
  } catch {
    return {};
  }
}

function writeMap(map: IntakeMap) {
  try {
    localStorage.setItem(DEEP_INTAKE_KEY, JSON.stringify(map));
  } catch {
    // 저장 공간이 없어도 화면은 그대로
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DEEP_INTAKE_EVENT, { detail: map }));
  }
}

/** 매장 하나의 심층 질문지 응답을 읽습니다(없으면 빈 응답). */
export function readDeepIntake(storeId?: string): DeepIntake {
  const id = storeId ?? activeStoreId();
  return readMap()[id] ?? emptyDeepIntake();
}

/** 제출까지 마친 심층 질문지가 있는지 */
export function hasDeepIntake(storeId?: string): boolean {
  return readDeepIntake(storeId).submittedAt.trim().length > 0;
}

/** 응답 원본을 그대로 저장합니다(입력하는 대로 자동 저장 · 새로고침해도 복원). */
export function writeDeepIntake(answers: DeepIntake, storeId?: string): DeepIntake {
  const id = storeId ?? activeStoreId();
  const map = readMap();
  const next: DeepIntake = { ...answers, updatedAt: new Date().toISOString() };
  map[id] = next;
  writeMap(map);
  return next;
}

// ── 답한 값 풀기 · 진행률 ─────────────────────────────────────────

export function isEtc(v: string): boolean {
  return v === ETC || v === ETC_SELECT;
}

/** 객관식 값 하나(기타를 고르면 직접 적은 글) */
export function answeredValue(v: string, etc: string): string {
  if (!v) return "";
  if (isEtc(v)) return etc.trim();
  return v;
}

/** 체크박스 값(고른 것 + 기타 직접 입력)을 한 줄로 */
export function answeredList(list: string[], etc: string): string {
  const picked = list.filter((x) => !isEtc(x));
  const extra = list.includes(ETC) && etc.trim() ? [etc.trim()] : [];
  return [...picked, ...extra].filter(Boolean).join(" · ");
}

/** 23문항 각각의 '답함' 여부 */
export function deepIntakeAnsweredFlags(a: DeepIntake): boolean[] {
  const e = a.q11Energy;
  return [
    !!(a.q01Brand.trim() || a.q01Owner.trim()),
    !!(
      answeredValue(a.q02Industry, a.q02IndustryEtc) &&
      a.q02Area.trim() &&
      answeredValue(a.q02Years, a.q02YearsEtc)
    ),
    !!a.q03Products.trim(),
    !!answeredValue(a.q04Stores, a.q04StoresEtc),
    !!answeredList(a.q05Channels, a.q05ChannelsEtc),
    !!answeredValue(a.q06Agency, a.q06AgencyEtc),
    !!answeredValue(a.q07Consulting, a.q07ConsultingEtc),
    !!answeredValue(a.q08Ai, a.q08AiEtc),
    !!answeredValue(a.q09PlanTime, a.q09PlanTimeEtc),
    !!answeredValue(a.q10MakeTime, a.q10MakeTimeEtc),
    !!(e.plan && e.make && e.noreact && e.steady && e.drain),
    !!answeredValue(a.q12Inquiry, a.q12InquiryEtc),
    !!answeredValue(a.q13Reviews, a.q13ReviewsEtc),
    !!a.q14Praise.trim(),
    !!answeredList(a.q15Hesitation, a.q15HesitationEtc),
    !!a.q16Target.trim(),
    !!a.q17Goal.trim(),
    !!answeredValue(a.q18First, a.q18FirstEtc),
    !!answeredValue(a.q19Yes, a.q19YesEtc),
    !!answeredList(a.q20Feature, a.q20FeatureEtc),
    !!answeredList(a.q21Change, a.q21ChangeEtc),
    !!answeredList(a.q22Source, a.q22SourceEtc),
    !!a.q23Words.trim(),
  ];
}

export function deepIntakeAnswered(a: DeepIntake): number {
  return deepIntakeAnsweredFlags(a).filter(Boolean).length;
}

// ── 「돈 · 시간 · 에너지」 진단 요약 (고른 답만 · 없는 수치 지어내기 금지) ──

export interface SummaryRow {
  label: string;
  value: string;
}

export interface DeepIntakeSummary {
  money: SummaryRow[];
  time: SummaryRow[];
  /** Q11에서 답한 행 전부 */
  energy: SummaryRow[];
  /** Q11에서 '힘듦' 이상으로 고른 행 */
  hardest: SummaryRow[];
  goal3m: string;
  firstThing: string;
  features: string;
  changes: string;
  willUse: string;
  answered: number;
}

export function deepIntakeSummary(a: DeepIntake): DeepIntakeSummary {
  const money: SummaryRow[] = [];
  const agency = answeredValue(a.q06Agency, a.q06AgencyEtc);
  if (agency) money.push({ label: "마케팅 대행비(월)", value: agency });
  const consulting = answeredValue(a.q07Consulting, a.q07ConsultingEtc);
  if (consulting) money.push({ label: "컨설팅·교육비(총액)", value: consulting });
  const ai = answeredValue(a.q08Ai, a.q08AiEtc);
  if (ai) money.push({ label: "AI 유료 결제(월)", value: ai });

  const time: SummaryRow[] = [];
  const plan = answeredValue(a.q09PlanTime, a.q09PlanTimeEtc);
  if (plan) time.push({ label: "기획·고민(주간)", value: plan });
  const make = answeredValue(a.q10MakeTime, a.q10MakeTimeEtc);
  if (make) time.push({ label: "콘텐츠 제작(주간)", value: make });

  const energy: SummaryRow[] = ENERGY_ROWS.filter((r) => a.q11Energy[r.key]).map((r) => ({
    label: r.label,
    value: a.q11Energy[r.key],
  }));
  const hardest = energy.filter((e) => e.value === "매우 힘듦" || e.value === "힘듦");

  return {
    money,
    time,
    energy,
    hardest,
    goal3m: a.q17Goal.replace(/\s+/g, " ").trim(),
    firstThing: answeredValue(a.q18First, a.q18FirstEtc),
    features: answeredList(a.q20Feature, a.q20FeatureEtc),
    changes: answeredList(a.q21Change, a.q21ChangeEtc),
    willUse: answeredValue(a.q19Yes, a.q19YesEtc),
    answered: deepIntakeAnswered(a),
  };
}

/** 기억 카드에 남길 돈 · 시간 · 에너지 부담 요약 한 줄 (고른 답만) */
export function burdenSummaryText(a: DeepIntake): string {
  const s = deepIntakeSummary(a);
  const agency = answeredValue(a.q06Agency, a.q06AgencyEtc);
  const consulting = answeredValue(a.q07Consulting, a.q07ConsultingEtc);
  const ai = answeredValue(a.q08Ai, a.q08AiEtc);
  const plan = answeredValue(a.q09PlanTime, a.q09PlanTimeEtc);
  const make = answeredValue(a.q10MakeTime, a.q10MakeTimeEtc);
  // '매우 힘듦'을 먼저, 그다음 '힘듦' 순으로 정리합니다.
  const focus = [...(s.hardest.length > 0 ? s.hardest : s.energy)].sort(
    (x, y) => Number(y.value === "매우 힘듦") - Number(x.value === "매우 힘듦"),
  );
  const parts: string[] = [];
  const money = [
    agency ? `대행비 월 ${agency}` : "",
    consulting ? `컨설팅·교육 ${consulting}` : "",
    ai ? `AI 월 ${ai}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (money) parts.push(`돈: ${money}`);
  const time = [plan ? `주간 기획 ${plan}` : "", make ? `주간 제작 ${make}` : ""]
    .filter(Boolean)
    .join(" · ");
  if (time) parts.push(`시간: ${time}`);
  if (focus.length > 0) {
    parts.push(`에너지: ${focus.map((e) => `${e.label} ${e.value}`).join(" · ")}`);
  }
  return parts.join(" / ");
}

// ── '내 가게 기억 카드' 자동 매핑 · 제출 ───────────────────────────

export type MemoryPatch = Partial<Omit<StoreMemory, "notes" | "preferredMood" | "updatedAt">>;

/** 응답값을 기억 카드 필드로 매핑합니다. 빈 답은 넣지 않아 기존 값을 지우지 않습니다. */
export function deepIntakeToMemoryPatch(a: DeepIntake): MemoryPatch {
  const patch: MemoryPatch = {};
  const set = (key: MemoryFieldKey, v: string) => {
    const t = v.replace(/\s+/g, " ").trim();
    if (t) patch[key] = t.slice(0, 300);
  };

  set("industry", answeredValue(a.q02Industry, a.q02IndustryEtc));
  set("area", a.q02Area);
  set("years", answeredValue(a.q02Years, a.q02YearsEtc));
  set("products", a.q03Products);
  set("reviewCount", answeredValue(a.q13Reviews, a.q13ReviewsEtc));
  set("praise", a.q14Praise);
  set("regulars", a.q16Target);
  set("hesitation", answeredList(a.q15Hesitation, a.q15HesitationEtc));

  const channels = answeredList(a.q05Channels, a.q05ChannelsEtc);
  const plan = answeredValue(a.q09PlanTime, a.q09PlanTimeEtc);
  const make = answeredValue(a.q10MakeTime, a.q10MakeTimeEtc);
  const timeBits = [plan ? `주간 기획 ${plan}` : "", make ? `주간 제작 ${make}` : ""]
    .filter(Boolean)
    .join(" · ");
  set("channels", [channels, timeBits].filter(Boolean).join(" · "));

  const goal = a.q17Goal.replace(/\s+/g, " ").trim();
  const s = deepIntakeSummary(a);
  // 가장 지치는 것 1가지는 '매우 힘듦'을 먼저, 없으면 '힘듦'을 고릅니다.
  const ranked = [...s.hardest].sort(
    (x, y) => Number(y.value === "매우 힘듦") - Number(x.value === "매우 힘듦"),
  );
  const focus = ranked[0] ?? s.energy[0];
  set(
    "goal3m",
    [goal, focus ? `가장 지치는 것: ${focus.label} ${focus.value}` : ""]
      .filter(Boolean)
      .join(" · "),
  );

  set("burden", burdenSummaryText(a));
  set(
    "wish",
    [answeredList(a.q20Feature, a.q20FeatureEtc), s.changes ? `기대 변화: ${s.changes}` : ""]
      .filter(Boolean)
      .join(" · "),
  );
  return patch;
}

export interface DeepIntakeSubmitResult {
  intake: DeepIntake;
  memory: StoreMemory;
  patch: MemoryPatch;
}

/** 제출: 응답 원본을 저장하고, 기억 카드 필드에 자동 반영합니다(notes[] 보존). */
export function submitDeepIntake(answers: DeepIntake, storeId?: string): DeepIntakeSubmitResult {
  const id = storeId ?? activeStoreId();
  const now = new Date().toISOString();
  const next: DeepIntake = {
    ...answers,
    submittedAt: answers.submittedAt || now,
    updatedAt: now,
  };
  writeDeepIntake(next, id);
  const patch = deepIntakeToMemoryPatch(next);
  const memory =
    Object.keys(patch).length > 0 ? updateStoreMemory(patch, id) : readStoreMemory(id);
  return { intake: next, memory, patch };
}

/** 다른 화면(홈 · 기억 카드)이 심층 질문지 상태 변화를 다시 읽도록 구독합니다. */
export function subscribeDeepIntakeChange(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => cb();
  window.addEventListener(DEEP_INTAKE_EVENT, onChange);
  window.addEventListener("milchak:store-changed", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(DEEP_INTAKE_EVENT, onChange);
    window.removeEventListener("milchak:store-changed", onChange);
    window.removeEventListener("storage", onChange);
  };
}
