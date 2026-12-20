import type {
  CheckupLeanCanvas,
  CheckupLeanCanvasAnswer,
  CheckupLeanCanvasKey,
  CheckupStoreInfo,
} from "@/types";

// /checkup Step 4 — 업종별 비즈니스 캔버스 · 고객 가치 설계
// Step 1에서 고른 업종(외식·카페 / 뷰티·네일 / 소매·편집샵 / 학원·교육 / 전문서비스·병원 / 기타)에 따라
// ① 고객의 가장 아픈 고민 ② 고객이 진짜 원하는 결과 ③ 우리만의 한 끗 차별점 ④ 재방문·객단가 장치(CR)
// 객관식 칩 보기가 자동으로 바뀝니다. 모든 문항에는 '기타(직접 입력)' 칸이 항상 열려 있고,
// 칩 선택(choice)과 직접 입력(custom)을 함께 저장합니다.
// 저장 위치: checkups.profile jsonb 안의 leanCanvas (별도 마이그레이션 없음)

export type LeanCanvasIndustryKey = "food" | "beauty" | "retail" | "edu" | "service" | "etc";

export interface LeanCanvasQuestionMeta {
  key: CheckupLeanCanvasKey;
  no: string;
  title: string;
  hint: string;
  /** 기타(직접 입력) 칸 placeholder */
  placeholder: string;
}

export const LEAN_CANVAS_QUESTIONS: LeanCanvasQuestionMeta[] = [
  {
    key: "pain",
    no: "①",
    title: "고객의 가장 아픈 고민",
    hint: "손님이 이 가게를 찾기 전 가장 불편하고 걱정되는 것",
    placeholder: "예) 직접 적어 주세요 (손님이 겪는 구체적인 불편·걱정)",
  },
  {
    key: "outcome",
    no: "②",
    title: "고객이 진짜 원하는 결과",
    hint: "손님이 돈을 내고서라도 얻고 싶은 변화와 기분",
    placeholder: "예) 직접 적어 주세요 (손님이 얻고 싶은 결과·변화)",
  },
  {
    key: "edge",
    no: "③",
    title: "우리만의 한 끗 차별점",
    hint: "다른 가게 대신 우리 가게를 골라야 하는 이유",
    placeholder: "예) 직접 적어 주세요 (우리만의 강점·근거)",
  },
  {
    key: "retention",
    no: "④",
    title: "재방문·객단가 장치 (CR)",
    hint: "다시 오게 만들고 한 번 더 쓰게 하는 장치",
    placeholder: "예) 직접 적어 주세요 (재방문·객단가 올리는 방법)",
  },
];

export const LEAN_CANVAS_KEYS: CheckupLeanCanvasKey[] = [
  "pain",
  "outcome",
  "edge",
  "retention",
];

export const LEAN_CANVAS_KEY_LABEL: Record<CheckupLeanCanvasKey, string> = {
  pain: "고객의 가장 아픈 고민",
  outcome: "고객이 진짜 원하는 결과",
  edge: "우리만의 한 끗 차별점",
  retention: "재방문·객단가 장치(CR)",
};

export type LeanCanvasChipSet = Record<CheckupLeanCanvasKey, string[]>;

export interface LeanCanvasIndustry {
  key: LeanCanvasIndustryKey;
  label: string;
  /** Step 1 업종 선택값 매칭 */
  match: string[];
  chips: LeanCanvasChipSet;
}

export const LEAN_CANVAS_INDUSTRIES: LeanCanvasIndustry[] = [
  {
    key: "food",
    label: "외식·카페",
    match: ["외식·카페"],
    chips: {
      pain: [
        "아침·점심에 줄 서기 싫어요",
        "퇴근 후 저녁 메뉴 고민돼요",
        "가족·모임 장소 못 정해요",
        "실패 없는 선물·간식 고민",
      ],
      outcome: [
        "빠르게 든든하게 한 끼",
        "분위기 좋게 사진 남길 한 끈",
        "집에서도 같은 맛",
        "단골이라 믿고 가는 맛",
      ],
      edge: [
        "매일 아침 직접 굽는 당일 생산",
        "국내산·무첨가 재료 원칙",
        "3분 픽업·예약 동선",
        "시그니처 메뉴 1가지 집중",
      ],
      retention: [
        "10잔·5회 스탬프 적립",
        "단골 전용 사이드·사이즈 업",
        "예약·픽업 재방문 알림",
        "계절 신메뉴·시즌 한정",
      ],
    },
  },
  {
    key: "beauty",
    label: "뷰티·네일",
    match: ["뷰티·네일"],
    chips: {
      pain: [
        "실패한 시술·디자인 걱정",
        "가격이 들쭉날쭉해서 불안",
        "예약 잡기 어렵고 대기 김",
        "집에서 관리 이어가기 막막",
      ],
      outcome: [
        "오래 가는 예쁜 손끝",
        "얼굴·피부 톤이 화사해짐",
        "원하는 무드 그대로 재현",
        "내 취향을 아는 단골 샵",
      ],
      edge: [
        "1:1 맞춤 상담·디자인 설계",
        "경력·자격증 기반 시술",
        "위생·소독·1인 단독 예약제",
        "사진 후기 그대로 시술",
      ],
      retention: [
        "4주 리터치 예약 알림",
        "회원권·시술 패키지",
        "단골 지인 소개 혜택",
        "집에서 쓰는 홈케어 추천",
      ],
    },
  },
  {
    key: "retail",
    label: "소매·편집샵",
    match: ["소매·편집샵"],
    chips: {
      pain: [
        "온라인엔 예쁜데 실물이 걱정",
        "어디서 사야 할지 모름",
        "사이즈·코디 고민",
        "선물 고르기 어려움",
      ],
      outcome: [
        "고민 없이 바로 입는 코디",
        "실물·착용감 확인 후 구매",
        "안 겹치는 희소한 아이템",
        "포장·배송까지 만족",
      ],
      edge: [
        "대표가 직접 고른 소량 셀렉션",
        "입어 보면 알 수 있는 핏·소재",
        "1:1 코디·맞춤 추천",
        "당일 발송·무료 교환",
      ],
      retention: [
        "시즌·정기 재입고 알림",
        "단골 10%·리뷰 적립",
        "코디·스타일링 후속 제안",
        "선물 포장·기프트 카드",
      ],
    },
  },
  {
    key: "edu",
    label: "학원·교육",
    match: ["학원·교육"],
    chips: {
      pain: [
        "배워도 실전에서 못 씀",
        "어디서부터 시작할지 막막",
        "성적·결과가 안 오르면 불안",
        "시간·비용 부담",
      ],
      outcome: [
        "눈에 보이는 점수·결과물",
        "혼자 할 수 있는 실전 루틴",
        "무엇을 배우고 싶은지 알게 됨",
        "부모·학생 모두의 안심",
      ],
      edge: [
        "1:1 밀착 피드백·관리",
        "출신·경력·합격 실적 숫자",
        "결과자료·포트폴리오 기반 수업",
        "복습·질문 무제한 지원",
      ],
      retention: [
        "다음 단계·심화반 연결",
        "형제·지인 소개 할인",
        "월간 성장 리포트 발송",
        "방학·시험 시즌 특강",
      ],
    },
  },
  {
    key: "service",
    label: "전문서비스·병원",
    match: ["전문서비스·병원"],
    chips: {
      pain: [
        "어디에 맡겨야 할지 불안",
        "상담 비용·숨은 비용 걱정",
        "일정·진행 과정이 불투명",
        "믿을 근거를 못 찾음",
      ],
      outcome: [
        "원하는 결과를 안심하고 받음",
        "이후 유지·관리를 알게 됨",
        "과정이 투명하게 보임",
        "주변에 추천할 수 있는 안심",
      ],
      edge: [
        "분야 경력·자격·실적 숫자",
        "1:1 진단·상담 후 플랜 설계",
        "사후 관리·재방문 안내",
        "투명한 가격·절차 안내",
      ],
      retention: [
        "정기 점검·재방문 예약",
        "가족·지인 소개 혜택",
        "사후 케어·연간 리포트",
        "정기 회원·유지 프로그램",
      ],
    },
  },
  {
    key: "etc",
    label: "기타",
    match: ["기타(직접 입력)", "기타"],
    chips: {
      pain: [
        "어디서부터 손봐야 할지 모름",
        "믿을 만한 곳인지 불안",
        "가격·진행이 불투명",
        "내 상황에 맞는지 모름",
      ],
      outcome: [
        "원하는 결과를 안심하고 얻음",
        "다음 행동을 알게 됨",
        "투명한 과정·가격 확인",
        "주변에 추천하고 싶어짐",
      ],
      edge: [
        "대표 직접 1:1 밀착 케어",
        "경력·후기 숫자 근거",
        "내 상황에 맞춘 맞춤 설계",
        "투명한 가격·절차",
      ],
      retention: [
        "재이용·재방문 예약 알림",
        "지인 소개·리워드",
        "사후 관리·후속 안내",
        "정기 멤버십·패키지",
      ],
    },
  },
];

export const LEAN_CANVAS_INDUSTRY_MAP: Record<LeanCanvasIndustryKey, LeanCanvasIndustry> =
  Object.fromEntries(LEAN_CANVAS_INDUSTRIES.map((i) => [i.key, i])) as Record<
    LeanCanvasIndustryKey,
    LeanCanvasIndustry
  >;

/** 직접 입력한 업종 글에서 키워드로 가까운 업종 세트를 추정합니다. */
function guessIndustryFromText(text: string): LeanCanvasIndustryKey {
  const t = text.replace(/\s+/g, "");
  if (/카페|커피|베이커리|빵|식당|음식|디저트|주점|레스토랑|분식|고기|치킨|와인|바|외식/.test(t))
    return "food";
  if (/네일|미용|뷰티|헤어|피부|왁싱|속눈썹|메이크업|반영구|스킨|마사지|필라테스|요가/.test(t))
    return "beauty";
  if (/편집샵|소매|의류|옷|패션|잡화|꽃|플라워|마트|스토어|셀렉트|문구|리빙|소품/.test(t))
    return "retail";
  if (/학원|교육|과외|클래스|레슨|교습|아카데미|코딩|독서|수학|영어|입시|공부/.test(t))
    return "edu";
  if (/병원|의원|한의원|치과|약국|세무|노무|법무|변호|회계|부동산|인테리어|수리|보험|컨설팅|상담|클리닉/.test(t))
    return "service";
  return "etc";
}

/** Step 1 가게 정보 → 비즈니스 캔버스 업종 키 */
export function leanCanvasIndustryOf(
  store: CheckupStoreInfo | null | undefined,
): LeanCanvasIndustryKey {
  if (!store) return "etc";
  const key = store.industryKey;
  if (key === "기타(직접 입력)" || key === "기타" || !key) {
    const custom = (store.industryCustom || "").trim();
    return custom ? guessIndustryFromText(custom) : "etc";
  }
  const hit = LEAN_CANVAS_INDUSTRIES.find((i) => i.match.includes(key));
  if (hit) return hit.key;
  return guessIndustryFromText(key);
}

export function leanCanvasIndustryLabel(key: LeanCanvasIndustryKey): string {
  return LEAN_CANVAS_INDUSTRY_MAP[key]?.label ?? "기타";
}

export interface LeanCanvasQuestionView extends LeanCanvasQuestionMeta {
  chips: string[];
}

/** 업종 키에 맞춘 4문항(제목·힌트·칩 보기) */
export function leanCanvasQuestions(industry: LeanCanvasIndustryKey): LeanCanvasQuestionView[] {
  const set = LEAN_CANVAS_INDUSTRY_MAP[industry] ?? LEAN_CANVAS_INDUSTRY_MAP.etc;
  return LEAN_CANVAS_QUESTIONS.map((q) => ({ ...q, chips: set.chips[q.key] }));
}

export const EMPTY_LEAN_CANVAS: CheckupLeanCanvas = {
  pain: { choice: "", custom: "" },
  outcome: { choice: "", custom: "" },
  edge: { choice: "", custom: "" },
  retention: { choice: "", custom: "" },
};

const clip = (v: unknown, max: number): string =>
  typeof v === "string" ? Array.from(v.trim()).slice(0, max).join("") : "";

function normalizeAnswer(raw: unknown): CheckupLeanCanvasAnswer {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    choice: clip(o.choice, 80),
    custom: clip(o.custom, 160),
  };
}

/** 저장·입력값을 안전하게 정리. 비어 있으면 null */
export function normalizeLeanCanvas(raw: unknown): CheckupLeanCanvas | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const out = {} as CheckupLeanCanvas;
  let any = false;
  for (const k of LEAN_CANVAS_KEYS) {
    out[k] = normalizeAnswer(o[k]);
    if (out[k].choice || out[k].custom) any = true;
  }
  return any ? out : null;
}

export function hasLeanCanvasSignal(lc: CheckupLeanCanvas | null | undefined): boolean {
  if (!lc) return false;
  return LEAN_CANVAS_KEYS.some((k) => !!(lc[k]?.choice || lc[k]?.custom));
}

/** 항목 하나를 사람이 읽는 문장으로: "칩 + 직접 입력" */
export function leanCanvasAnswerText(a: CheckupLeanCanvasAnswer | undefined): string {
  if (!a) return "";
  const parts = [a.choice, a.custom].filter(Boolean);
  return parts.join(" / ");
}

/** 항목 하나를 프롬프트·지시서에 넣는 한 줄 */
export function leanCanvasLines(lc: CheckupLeanCanvas | null | undefined): string[] {
  if (!lc || !hasLeanCanvasSignal(lc)) return [];
  const lines: string[] = [];
  for (const k of LEAN_CANVAS_KEYS) {
    const t = leanCanvasAnswerText(lc[k]);
    if (t) lines.push(`${LEAN_CANVAS_KEY_LABEL[k]}: ${t}`);
  }
  return lines;
}

export function leanCanvasText(lc: CheckupLeanCanvas | null | undefined): string {
  return leanCanvasLines(lc).join("\n");
}

/** 1순위 채널 처방·결과 리포트에 쓰는 짧은 연결 문장 */
export function leanCanvasPrescription(
  lc: CheckupLeanCanvas | null | undefined,
  primaryChannel: string,
): string {
  if (!lc || !hasLeanCanvasSignal(lc)) return "";
  const pain = leanCanvasAnswerText(lc.pain);
  const outcome = leanCanvasAnswerText(lc.outcome);
  const edge = leanCanvasAnswerText(lc.edge);
  const retention = leanCanvasAnswerText(lc.retention);
  const bits: string[] = [];
  if (pain) bits.push(`첫 문장에서 "${pain}" 고민을 그대로 짚어 주세요`);
  if (outcome) bits.push(`손님이 얻고 싶은 "${outcome}" 결과를 약속으로 보여 주세요`);
  if (edge) bits.push(`"${edge}" 차별점을 근거와 함께 넣으세요`);
  if (retention) bits.push(`마지막에 "${retention}" 재방문 장치를 한 줄로 안내하세요`);
  if (!bits.length) return "";
  return `${primaryChannel}에 이 순서로 녹이면 비즈니스 캔버스가 바로 실행으로 이어져요. ${bits.join(" → ")}.`;
}

/** 맛보기·결과 카드에 쓰는 항목별 표시용 */
export function leanCanvasRows(
  lc: CheckupLeanCanvas | null | undefined,
): { key: CheckupLeanCanvasKey; no: string; label: string; text: string }[] {
  if (!lc) return [];
  return LEAN_CANVAS_QUESTIONS.map((q) => ({
    key: q.key,
    no: q.no,
    label: LEAN_CANVAS_KEY_LABEL[q.key],
    text: leanCanvasAnswerText(lc[q.key]),
  })).filter((r) => r.text);
}

/** 맛보기(샘플 가게 '온기제과' · 외식·카페 기준) */
export const SAMPLE_LEAN_CANVAS: CheckupLeanCanvas = {
  pain: { choice: "아침·점심에 줄 서기 싫어요", custom: "" },
  outcome: { choice: "빠르게 든든하게 한 끼", custom: "" },
  edge: { choice: "매일 아침 직접 굽는 당일 생산", custom: "" },
  retention: { choice: "10잔·5회 스탬프 적립", custom: "" },
};
