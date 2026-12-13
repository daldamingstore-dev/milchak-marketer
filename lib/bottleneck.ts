import { BANNED_WORDS } from "@/lib/ai/schema";
import type {
  AreaScore,
  BottleneckReport,
  Brand,
  ChecklistItem,
  FunnelArea,
} from "@/types";

// 유입·신뢰·전환 병목 채점(각 5점, 총 15점). 같은 입력이면 늘 같은 점수가 나오도록 규칙으로 계산합니다.
// AI는 '타깃 명시·문제 해결·고객 언어' 세 칸의 판정과, 영역별 처방 문장만 맡습니다.
//
// 유입(5) = 최근 1주 업로드(0회 0 · 1회 1 · 2회 2 · 3회 이상 3) + 30일 조회(0 → 0 · 1~299 → 1 · 300 이상 → 2)
// 신뢰(5) = 붙여 넣은 글의 타깃 명시 1 + 문제 해결 1 + 고객 언어·구체 사례 1 + 금지어 없음 1 + 분량 40자 이상 1
// 전환(5) = 전환율(문의÷조회: 5% 이상 4 · 3% 이상 3 · 1% 이상 2 · 0% 초과 1 · 0 → 0) + 행동 유도(CTA) 1

export const AREA_LABELS: Record<FunnelArea, string> = {
  inflow: "유입",
  trust: "신뢰",
  conversion: "전환",
};

/** 점수가 같으면 깔때기 앞쪽(유입 → 신뢰 → 전환)을 먼저 고칩니다. */
const AREA_ORDER: FunnelArea[] = ["inflow", "trust", "conversion"];

const CTA_PATTERN =
  /(예약|문의|주문|전화|방문|오시는\s*길|DM|디엠|톡|카톡|링크|클릭|신청|픽업|포장|배달)/i;
const MIN_PROFILE_LENGTH = 40;

/** AI 판정 한 칸 */
export interface AiCheck {
  pass: boolean;
  reason: string;
}

/** AI가 판정하는 세 칸(없으면 규칙만으로 채점) */
export interface AiChecks {
  target: AiCheck;
  problem: AiCheck;
  voice: AiCheck;
}

export type Prescriptions = Record<FunnelArea, string>;

export function toCount(v: string): number | null {
  const t = v.trim();
  if (!/^\d+$/.test(t)) return null;
  return Math.min(Number(t), 9_999_999);
}

export function findBannedWords(text: string): string[] {
  return BANNED_WORDS.filter((w) => text.includes(w));
}

const pct = (r: number) => `${(r * 100).toFixed(r < 0.1 ? 1 : 0)}%`;
const n = (v: number | null, unit: string) =>
  v === null ? "입력 없음" : `${v.toLocaleString("ko-KR")}${unit}`;

function inflowScore(uploads: number | null, views: number | null): AreaScore {
  const u = uploads === null ? 0 : uploads >= 3 ? 3 : uploads;
  const v = views === null || views === 0 ? 0 : views < 300 ? 1 : 2;
  return {
    label: AREA_LABELS.inflow,
    score: u + v,
    max: 5,
    evidence: `최근 1주 업로드 ${n(uploads, "회")}(${u}/3점) · 30일 조회 ${n(views, "회")}(${v}/2점)`,
  };
}

function conversionScore(
  rate: number | null,
  inquiries: number | null,
  views: number | null,
  cta: boolean,
): AreaScore {
  const r =
    rate === null
      ? 0
      : rate >= 0.05
        ? 4
        : rate >= 0.03
          ? 3
          : rate >= 0.01
            ? 2
            : rate > 0
              ? 1
              : 0;
  const rateText =
    rate === null
      ? `조회 ${n(views, "회")}라 전환율을 낼 수 없음`
      : `문의 ${n(inquiries, "건")} ÷ 조회 ${n(views, "회")} = 전환율 ${pct(rate)}`;
  return {
    label: AREA_LABELS.conversion,
    score: r + (cta ? 1 : 0),
    max: 5,
    evidence: `${rateText}(${r}/4점) · 행동 유도 문구 ${cta ? "있음" : "없음"}(${cta ? 1 : 0}/1점)`,
  };
}

/** 금지어·행동 유도·분량은 규칙으로, 나머지 세 칸은 AI 판정(없으면 '판정 못 함'으로 0점). */
export function buildChecklist(
  profileText: string,
  ai: AiChecks | null,
): ChecklistItem[] {
  const text = profileText.trim();
  if (!text) {
    const none = "붙여 넣은 프로필·글이 없어 확인할 수 없어요";
    return [
      { key: "target", label: "타깃 명시", pass: false, reason: none },
      { key: "problem", label: "문제 해결", pass: false, reason: none },
      { key: "cta", label: "행동 유도(CTA)", pass: false, reason: none },
      { key: "banned", label: "금지어 없음", pass: false, reason: none },
      { key: "voice", label: "고객 언어·구체 사례", pass: false, reason: none },
    ];
  }
  const banned = findBannedWords(text);
  const cta = text.match(CTA_PATTERN)?.[0];
  const aiMissing = "AI 판정을 받지 못해 0점으로 셌어요";
  return [
    {
      key: "target",
      label: "타깃 명시",
      pass: !!ai?.target.pass,
      reason: ai?.target.reason || aiMissing,
    },
    {
      key: "problem",
      label: "문제 해결",
      pass: !!ai?.problem.pass,
      reason: ai?.problem.reason || aiMissing,
    },
    {
      key: "cta",
      label: "행동 유도(CTA)",
      pass: !!cta,
      reason: cta
        ? `'${cta}' 같은 행동을 안내하는 말이 있어요`
        : "예약·문의·주문 같은 다음 행동 안내가 없어요",
    },
    {
      key: "banned",
      label: "금지어 없음",
      pass: banned.length === 0,
      reason: banned.length
        ? `금지어 ${banned.map((w) => `'${w}'`).join(", ")}이 있어요`
        : "과장 금지어가 없어요",
    },
    {
      key: "voice",
      label: "고객 언어·구체 사례",
      pass: !!ai?.voice.pass,
      reason: ai?.voice.reason || aiMissing,
    },
  ];
}

function trustScore(
  checklist: ChecklistItem[],
  profileText: string,
): AreaScore {
  const get = (k: ChecklistItem["key"]) =>
    checklist.find((c) => c.key === k)?.pass ?? false;
  const longEnough =
    Array.from(profileText.trim()).length >= MIN_PROFILE_LENGTH;
  const parts = [
    get("target"),
    get("problem"),
    get("voice"),
    get("banned"),
    longEnough,
  ];
  const score = parts.filter(Boolean).length;
  const mark = (b: boolean) => (b ? "✓" : "✗");
  return {
    label: AREA_LABELS.trust,
    score,
    max: 5,
    evidence: profileText.trim()
      ? `타깃 ${mark(parts[0])} · 문제 해결 ${mark(parts[1])} · 고객 언어 ${mark(parts[2])} · 금지어 없음 ${mark(parts[3])} · 분량 ${MIN_PROFILE_LENGTH}자 이상 ${mark(parts[4])}`
      : "붙여 넣은 프로필·글이 없어 신뢰 요소를 확인할 수 없어요(0/5점)",
  };
}

/** 처방 문장이 없을 때 쓰는 규칙 문장(사실을 만들지 않는 일반 처방) */
export const RULE_PRESCRIPTIONS: Prescriptions = {
  inflow:
    "이번 주부터 같은 요일·시간에 주 2회 이상 올려 손님 눈에 띄는 횟수부터 늘리세요.",
  trust:
    "프로필 첫 줄에 '누구의 어떤 걱정을 덜어 주는 가게인지'를 손님이 쓰는 말로 적어 두세요.",
  conversion:
    "모든 글 마지막 줄에 예약·문의 방법 한 가지를 분명하게 적어 다음 행동을 안내하세요.",
};

export function scoreBottleneck(
  brand: Pick<
    Brand,
    "uploads_week" | "views_30d" | "inquiries_30d" | "profile_text"
  >,
  ai: AiChecks | null,
  prescriptions: Prescriptions | null,
): BottleneckReport {
  const uploadsWeek = toCount(brand.uploads_week);
  const views30 = toCount(brand.views_30d);
  const inquiries30 = toCount(brand.inquiries_30d);
  const conversionRate =
    views30 && inquiries30 !== null ? Math.min(1, inquiries30 / views30) : null;

  const checklist = buildChecklist(brand.profile_text, ai);
  const cta = checklist.find((c) => c.key === "cta")?.pass ?? false;
  const areas: Record<FunnelArea, AreaScore> = {
    inflow: inflowScore(uploadsWeek, views30),
    trust: trustScore(checklist, brand.profile_text),
    conversion: conversionScore(conversionRate, inquiries30, views30, cta),
  };
  const top = AREA_ORDER.reduce(
    (low, a) => (areas[a].score < areas[low].score ? a : low),
    AREA_ORDER[0],
  );
  const prescription = prescriptions?.[top]?.trim() || RULE_PRESCRIPTIONS[top];

  return {
    areas,
    total: areas.inflow.score + areas.trust.score + areas.conversion.score,
    max: 15,
    top,
    prescription,
    checklist,
    metrics: { uploadsWeek, views30, inquiries30, conversionRate },
    partial: !ai || !prescriptions,
  };
}
