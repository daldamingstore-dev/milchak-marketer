// 심층 질문지 PART 1~4 · 01~23 문항 제목과 응답 정리 (2027-01-01 · /admin 회원 360° 상세 서랍 공용)
// 서버 응답(member_client_state.deep_intake)은 모양이 느슨한 JSON 이라 안전하게 읽습니다.

export const INTAKE_QUESTIONS: { no: string; title: string }[] = [
  { no: "01", title: "상호명 / 대표자명" },
  { no: "02", title: "업종 · 지역 · 운영 연차" },
  { no: "03", title: "대표 상품·서비스와 평균 가격대" },
  { no: "04", title: "매장 수" },
  { no: "05", title: "지금 운영 중인 채널" },
  { no: "06", title: "마케팅 대행비 (월)" },
  { no: "07", title: "컨설팅 · 마케팅 교육비 (총액)" },
  { no: "08", title: "AI 유료 결제 비용 (월)" },
  { no: "09", title: '기획·고민 시간 (주간: "오늘 뭘 올릴지")' },
  { no: "10", title: "콘텐츠 제작 시간 (주간: 글·사진·카드뉴스·릴스)" },
  { no: "11", title: "지금 가장 에너지가 많이 빠지는 것" },
  { no: "12", title: "지난 1개월 SNS·플레이스에서 실제 문의/방문 경험" },
  { no: "13", title: "실제 후기 수" },
  { no: "14", title: "단골 손님이 가장 자주 해 주는 칭찬 1~2줄" },
  { no: "15", title: "손님이 사기 전 제일 망설이는 이유" },
  { no: "16", title: "주로 어떤 손님이 오시나요?" },
  { no: "17", title: "앞으로 3개월 안에 꼭 이루고 싶은 목표" },
  { no: "18", title: "그 돈 · 시간 · 에너지가 돌아온다면, 가장 먼저 하고 싶은 일은?" },
  { no: "19", title: "가치 확인 문항" },
  { no: "20", title: "가장 기대되는 기능" },
  { no: "21", title: "밀착마케터를 이용하며 가장 기대하는 변화는?" },
  { no: "22", title: "어디서 알게 되셨나요?" },
  { no: "23", title: "기타 하고 싶은 말" },
];

export const INTAKE_TOTAL = INTAKE_QUESTIONS.length;

const ETC = "기타:";
const ETC_SELECT = "기타(직접 입력)";

const ENERGY_ROWS: { key: string; label: string }[] = [
  { key: "plan", label: "① 기획(뭘 올릴지 고민)" },
  { key: "make", label: "② 제작(글·사진·영상)" },
  { key: "noreact", label: "③ 반응 없음(허탈감·지침)" },
  { key: "steady", label: "④ 꾸준함(매일 챙기는 부담)" },
  { key: "drain", label: "⑤ 에너지 소모(스트레스·체력)" },
];

type Any = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function one(a: Any, key: string, etcKey: string): string {
  const v = str(a[key]);
  if (!v) return "";
  if (v === ETC || v === ETC_SELECT) return str(a[etcKey]) || v;
  return v;
}

function many(a: Any, key: string, etcKey: string): string {
  const arr = Array.isArray(a[key])
    ? (a[key] as unknown[]).filter((x): x is string => typeof x === "string" && !!x.trim())
    : [];
  const etc = str(a[etcKey]);
  return arr
    .map((x) => (x === ETC || x === ETC_SELECT ? etc || x : x))
    .filter(Boolean)
    .join(", ");
}

function energy(a: Any): string {
  const e = a.q11Energy;
  if (!e || typeof e !== "object" || Array.isArray(e)) return "";
  const rec = e as Record<string, unknown>;
  return ENERGY_ROWS.map((r) => (str(rec[r.key]) ? `${r.label} ${str(rec[r.key])}` : ""))
    .filter(Boolean)
    .join(" · ");
}

/** 01~23 답을 한 줄씩 정리합니다. 답이 없는 문항은 value = "" 입니다. */
export function intakeRows(intake: Record<string, unknown> | null | undefined): {
  no: string;
  title: string;
  value: string;
}[] {
  if (!intake) return INTAKE_QUESTIONS.map((q) => ({ ...q, value: "" }));
  const a = intake as Any;
  const values: Record<string, string> = {
    "01": [str(a.q01Brand), str(a.q01Owner)].filter(Boolean).join(" / "),
    "02": [one(a, "q02Industry", "q02IndustryEtc"), str(a.q02Area), one(a, "q02Years", "q02YearsEtc")]
      .filter(Boolean)
      .join(" · "),
    "03": str(a.q03Products),
    "04": one(a, "q04Stores", "q04StoresEtc"),
    "05": many(a, "q05Channels", "q05ChannelsEtc"),
    "06": one(a, "q06Agency", "q06AgencyEtc"),
    "07": one(a, "q07Consulting", "q07ConsultingEtc"),
    "08": one(a, "q08Ai", "q08AiEtc"),
    "09": one(a, "q09PlanTime", "q09PlanTimeEtc"),
    "10": one(a, "q10MakeTime", "q10MakeTimeEtc"),
    "11": energy(a),
    "12": one(a, "q12Inquiry", "q12InquiryEtc"),
    "13": one(a, "q13Reviews", "q13ReviewsEtc"),
    "14": str(a.q14Praise),
    "15": many(a, "q15Hesitation", "q15HesitationEtc"),
    "16": str(a.q16Target),
    "17": str(a.q17Goal),
    "18": one(a, "q18First", "q18FirstEtc"),
    "19": one(a, "q19Yes", "q19YesEtc"),
    "20": many(a, "q20Feature", "q20FeatureEtc"),
    "21": many(a, "q21Change", "q21ChangeEtc"),
    "22": many(a, "q22Source", "q22SourceEtc"),
    "23": str(a.q23Words),
  };
  return INTAKE_QUESTIONS.map((q) => ({ ...q, value: values[q.no] ?? "" }));
}

/** 답한 문항 수 (0~23) */
export function intakeAnswered(intake: Record<string, unknown> | null | undefined): number {
  return intakeRows(intake).filter((r) => r.value).length;
}
