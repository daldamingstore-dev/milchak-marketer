"use client";

// 고객 PDF 리포트 · 고객이 직접 'PDF 받기'로 받는 리포트의 원천 데이터와 글을 만듭니다.
// - 이 기기에 저장된(또는 서버에서 받아 둔) 내 가게 자료(진단·나침반·심층 질문지·기억 카드·캡처 수치·인터뷰)만으로
//   lib/feedbackReportHtml 의 FeedbackReportPdfInput 을 채웁니다.
// - 없는 숫자·점수는 지어내지 않습니다. 자료가 비어 있으면 친절한 안내 문장과 빈 칸 기본값으로 리포트가 만들어집니다(크래시 0).
// - 프로 = 2쪽 요약(summary) · VIP = 5쪽 풀 컨설팅(full) · 어느 쪽인지는 플랜이 정합니다(components/CustomerReportCard.tsx).

import { STORAGE_KEYS } from "@/lib/brand";
import {
  AREA_LABEL,
  AREA_MAX,
  BOTTLENECK_TYPES,
  CHECKUP_QUESTION_MAP,
  CHECKUP_QUESTIONS,
  areaAdvice,
  formatCheckupDate,
  readCheckupRecord,
  sortCheckups,
  weakestAreaOf,
} from "@/lib/checkup";
import {
  compassPointAtAngle,
  normalizeCompassAngle,
  readSavedCompass,
  resolveCompassFromAnswers,
} from "@/lib/compass";
import { readDeepIntake, answeredValue, deepIntakeAnswered, type DeepIntake } from "@/lib/deepIntake";
import { dnaTypeForAngle, type DnaType } from "@/lib/dna";
import type {
  FeedbackReportPdfInput,
  FeedbackRoadmapItem,
} from "@/lib/feedbackReportHtml";
import { METRIC_FIELDS, PLATFORM_LABELS, readMetrics, type MetricEntry } from "@/lib/metrics";
import { normalizeBrand } from "@/lib/questions";
import { readStores, storeIndex } from "@/lib/stores";
import { storeIndustry } from "@/lib/storeInfo";
import { memoryLineCount, readStoreMemory, type StoreMemory } from "@/lib/storeMemory";
import type { Brand, CheckupArea, CheckupRecord } from "@/types";

/** 최근 진단(/api/statement · /api/diagnosis/latest)에서 리포트에 쓸 부분만 추린 것 */
export interface CustomerDiagnosisLite {
  at: string;
  /** 1순위 병목 영역 키 ("inflow" | "trust" | "conversion" | "") */
  bottleneckTop: string;
  bottleneckPrescription: string;
  areas: { inflow?: number; trust?: number; conversion?: number } | null;
  actions: string[];
}

export interface CustomerReportSources {
  now?: Date;
  /** 활성 매장 이름(stores 목록). 기본 이름 '1호점'은 가게 이름으로 쓰지 않습니다. */
  activeStoreName?: string;
  brand?: Brand | null;
  diagnosis?: CustomerDiagnosisLite | null;
  checkup?: CheckupRecord | null;
  checkupCount?: number;
  deepIntake?: DeepIntake | null;
  storeMemory?: StoreMemory | null;
  metrics?: MetricEntry[] | null;
  savedCompassAngle?: number | null;
}

export interface CustomerReportBuild {
  input: FeedbackReportPdfInput;
  /** 아직 없어서 빈 칸으로 둔 항목 (화면의 친절 안내용) */
  missing: string[];
  /** 실제 자료가 하나라도 있는지 */
  hasAny: boolean;
  storeName: string;
  generatedAtIso: string;
  /** 발행 시각 표시용 (한국 시간) */
  generatedLabel: string;
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function pick(...vals: unknown[]): string {
  for (const v of vals) {
    const s = str(v);
    if (s) return s;
  }
  return "";
}

function clampText(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** 거의 같은 실행 문장(같은 말을 다르게 쓴 것)을 걸러 냅니다. */
function similarAction(a: string, b: string): boolean {
  const norm = (s: string) => s.replace(/[\s'"“”‘’·,.\-()\[\]{}]+/g, "");
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;
  const grams = (s: string) => {
    const set = new Set<string>();
    for (let i = 0; i < s.length - 1; i += 1) set.add(s.slice(i, i + 2));
    return set;
  };
  const gx = grams(x);
  const gy = grams(y);
  if (!gx.size || !gy.size) return false;
  let inter = 0;
  for (const g of gx) if (gy.has(g)) inter += 1;
  return inter / (gx.size + gy.size - inter) >= 0.45;
}

function kstDateTime(d: Date): string {
  return d.toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** 저장된 진단 모양(StatementResponse.report 또는 /api/diagnosis/latest)을 리포트용으로 추립니다. */
export function toDiagnosisLite(raw: unknown): CustomerDiagnosisLite | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const report =
    o.report && typeof o.report === "object" ? (o.report as Record<string, unknown>) : o;
  const bn =
    report.bottleneck && typeof report.bottleneck === "object"
      ? (report.bottleneck as Record<string, unknown>)
      : null;
  if (!bn && !Array.isArray(report.actions)) return null;
  const rawAreas =
    bn && bn.areas && typeof bn.areas === "object"
      ? (bn.areas as Record<string, unknown>)
      : null;
  const areaScore = (k: string): number | undefined => {
    const a = rawAreas?.[k];
    if (!a || typeof a !== "object") return undefined;
    const sc = (a as Record<string, unknown>).score;
    return typeof sc === "number" && Number.isFinite(sc) ? sc : undefined;
  };
  const areas = rawAreas
    ? { inflow: areaScore("inflow"), trust: areaScore("trust"), conversion: areaScore("conversion") }
    : null;
  const actions = Array.isArray(report.actions)
    ? report.actions.flatMap((a) => {
        if (!a || typeof a !== "object") return [];
        const x = a as Record<string, unknown>;
        const parts = [str(x.what), str(x.where), str(x.how)].filter(Boolean);
        return parts.length ? [parts.join(" · ")] : [];
      })
    : [];
  const lite: CustomerDiagnosisLite = {
    at: str(o.at) || str(o.created_at),
    bottleneckTop: bn ? str(bn.top) : "",
    bottleneckPrescription: bn ? str(bn.prescription) : "",
    areas,
    actions,
  };
  return lite.bottleneckTop || lite.bottleneckPrescription || lite.actions.length ? lite : null;
}

/** 이 브라우저에 저장된 내 가게 자료를 모두 모읍니다(열기 전에 최신 값으로 다시 읽습니다). */
export function readLocalReportSources(): CustomerReportSources {
  if (typeof window === "undefined") return {};
  const st = readStores();
  const idx = storeIndex(st, st.activeStoreId);
  const storeId = st.activeStoreId;

  let checkups: CheckupRecord[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.checkups);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    if (Array.isArray(list)) {
      checkups = sortCheckups(
        list.map((v) => readCheckupRecord(v)).filter((r): r is CheckupRecord => r !== null),
      );
    }
  } catch {
    checkups = [];
  }

  let brand: Brand | null = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    if (raw) {
      const b = normalizeBrand(JSON.parse(raw));
      brand = Object.values(b).some((v) => v.trim().length > 0) ? b : null;
    }
  } catch {
    brand = null;
  }

  let diagnosis: CustomerDiagnosisLite | null = null;
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.statementResult) ??
      localStorage.getItem(STORAGE_KEYS.lastResult);
    if (raw) {
      const saved = JSON.parse(raw) as { data?: unknown };
      diagnosis = toDiagnosisLite(saved?.data);
    }
  } catch {
    diagnosis = null;
  }

  const saved = readSavedCompass();

  return {
    activeStoreName: st.stores[idx]?.name ?? "",
    brand,
    diagnosis,
    checkup: checkups[0] ?? null,
    checkupCount: checkups.length,
    deepIntake: readDeepIntake(storeId),
    storeMemory: readStoreMemory(storeId),
    metrics: readMetrics(storeId),
    savedCompassAngle: saved?.angle ?? null,
  };
}

/** 자료를 모아 PDF 리포트 입력값과 '빠진 항목' 안내를 만듭니다. */
export function buildCustomerReport(sources: CustomerReportSources = {}): CustomerReportBuild {
  const now = sources.now ?? new Date();
  const ck = sources.checkup ?? null;
  const di = sources.deepIntake ?? null;
  const mem = sources.storeMemory ?? null;
  const brand = sources.brand ?? null;
  const diag = sources.diagnosis ?? null;
  const metrics = (sources.metrics ?? []).filter((m): m is MetricEntry => !!m && typeof m === "object");

  const store = ck?.profile?.store ?? null;
  const lean = ck?.profile?.leanCanvas ?? null;

  const dv = (v: unknown, etc: unknown) =>
    answeredValue(typeof v === "string" ? v : "", typeof etc === "string" ? etc : "");

  const diAnswered = di ? deepIntakeAnswered(di) : 0;

  // ── 가게 기본 정보: 진단 Step1 → 심층 질문지 → 인터뷰 → 이름을 바꾼 활성 매장 이름 순 ──
  const renamedStore = str(sources.activeStoreName);
  const storeName = pick(
    store?.name,
    str(di?.q01Brand),
    str(brand?.name),
    renamedStore && renamedStore !== "1호점" ? renamedStore : "",
  );
  const industry = pick(
    storeIndustry(store),
    dv(di?.q02Industry, di?.q02IndustryEtc),
    str(brand?.industry),
    str(mem?.industry),
  );
  const area = pick(store?.area, str(di?.q02Area), str(brand?.area), str(mem?.area));
  const ownerLabel = pick(str(di?.q01Owner));
  const storeMeta = {
    tenure: pick(store?.tenure, dv(di?.q02Years, di?.q02YearsEtc), str(mem?.years)),
    staff: pick(store?.staff),
    marketingBudget: pick(store?.marketingBudget),
  };

  // ── 밀착 나침반 각도 · 비즈니스 DNA ──
  let angle: number | null = null;
  if (ck) {
    try {
      angle = resolveCompassFromAnswers(ck.profile, ck.scores).angle;
    } catch {
      angle = null;
    }
  }
  if (
    angle === null &&
    typeof sources.savedCompassAngle === "number" &&
    Number.isFinite(sources.savedCompassAngle)
  ) {
    angle = normalizeCompassAngle(sources.savedCompassAngle);
  }
  const pt = angle !== null ? compassPointAtAngle(angle) : null;
  const dna: DnaType | null = angle !== null ? dnaTypeForAngle(angle) : null;
  const channelName = pt ? pt.primaryChannel || pt.channels[0] : "";

  // ── 100점 진단 요약 ──
  const bt = ck ? BOTTLENECK_TYPES[ck.type] : null;
  const weakArea: CheckupArea | null = ck ? weakestAreaOf(ck.areas) : null;
  const weakLabel = weakArea ? AREA_LABEL[weakArea] : "";
  const lowQ = ck ? CHECKUP_QUESTION_MAP[ck.lowest] : null;
  const ranked = ck
    ? CHECKUP_QUESTIONS.map((q) => ({ q, s: ck.scores[q.id] }))
    : [];
  const highest = [...ranked]
    .sort((a, b) => b.s - a.s || a.q.id.localeCompare(b.q.id))
    .filter((x) => x.s >= 5)
    .slice(0, 2);
  const lowestTwo = [...ranked]
    .sort((a, b) => a.s - b.s || a.q.id.localeCompare(b.q.id))
    .slice(0, 2);

  // ── 심층 질문지 · 기억 카드 · 캡처 수치 ──
  const goalText = pick(str(di?.q17Goal), str(mem?.goal3m));
  const praise = pick(str(mem?.praise));
  const hesitation = pick(str(mem?.hesitation));
  const latestMetric =
    [...metrics]
      .filter((m) => typeof m.at === "string")
      .sort((a, b) => (a.at < b.at ? 1 : -1))[0] ?? null;
  const metricBits = latestMetric
    ? METRIC_FIELDS.flatMap((f) => {
        const v = latestMetric[f.key];
        return typeof v === "number" && v > 0
          ? [`${f.label} ${v.toLocaleString("ko-KR")}${f.unit}`]
          : [];
      }).slice(0, 3)
    : [];
  const metricLine =
    latestMetric && metricBits.length
      ? `최근 캡처 수치(${PLATFORM_LABELS[latestMetric.platform] ?? "채널"})는 ${metricBits.join(" · ")}입니다.`
      : "";

  const areaText = dna
    ? `밀착 나침반 ${angle}° · ${dna.emoji} ${dna.name} 기준으로 1순위 채널은 ${channelName || "미정"}입니다.`
    : "";

  // ── 1) 종합 총평 ──
  let overview = "";
  if (ck && bt && weakArea) {
    overview = [
      `「${storeName || "우리 가게"}」의 100점 마케팅 건강 진단은 ${ck.total}점입니다.`,
      `${weakLabel} 영역이 ${ck.areas[weakArea]}/${AREA_MAX[weakArea]}점으로 가장 약하고, 병목 유형은 ${bt.label}(${bt.tagline})입니다.`,
      areaText,
      metricLine,
      goalText ? `3개월 목표로 적어 주신 '${clampText(goalText, 50)}'를 향해 이번 4주를 설계했습니다.` : "",
    ]
      .filter(Boolean)
      .join(" ");
  } else if (diag && (diag.bottleneckPrescription || diag.bottleneckTop)) {
    const topLabel =
      diag.bottleneckTop && diag.bottleneckTop in AREA_LABEL
        ? AREA_LABEL[diag.bottleneckTop as CheckupArea]
        : "";
    overview = [
      `「${storeName || "우리 가게"}」의 최근 진단에서 ${topLabel ? `1순위 병목은 ${topLabel} 영역입니다.` : ""}`,
      diag.bottleneckPrescription,
      areaText,
      metricLine,
    ]
      .filter(Boolean)
      .join(" ");
  } else {
    overview =
      "아직 100점 정밀 진단 기록이 없어 점수·병목·나침반을 빈 칸으로 두었습니다. 100점 정밀 진단을 하면 점수와 병목 유형, 밀착 나침반, 비즈니스 DNA, 1순위 채널이 이 자리에 그대로 채워집니다.";
  }

  // ── 2) 강점 ──
  const strengthLines: string[] = [];
  if (ck) {
    for (const x of highest) {
      const tone =
        x.s >= 8
          ? "잘하고 있어요. 지금 방식을 그대로 이어 가세요."
          : "기본은 갖췄어요. 한 단계만 다듬으면 점수가 오릅니다.";
      strengthLines.push(`${x.q.title} ${x.s}/10점. ${tone}`);
    }
    if (!strengthLines.length) {
      strengthLines.push(
        "지금은 모든 항목이 기초 세팅 단계예요. 순서대로 채우면 4주 뒤 가장 크게 오르는 칸이 이 자리의 강점이 됩니다.",
      );
    }
  }
  if (dna && strengthLines.length < 3) {
    strengthLines.push(`비즈니스 DNA ${dna.name}의 강점 · ${dna.strengths[0]}`);
  }
  if (praise && strengthLines.length < 4) {
    strengthLines.push(`손님이 자주 하는 칭찬 · “${clampText(praise, 50)}”`);
  } else if (!praise && str(brand?.q4) && strengthLines.length < 4) {
    strengthLines.push(`재방문 이유 · ${clampText(str(brand?.q4), 60)}`);
  }
  if (!strengthLines.length) {
    strengthLines.push(
      "아직 강점을 판단할 진단 자료가 없어요. 100점 정밀 진단과 내 가게 기억 카드를 채우면 이 자리에 실제 강점이 들어갑니다.",
    );
  }
  const strengths = strengthLines.slice(0, 4).join("\n");

  // ── 3) 약점 · 병목 ──
  const weakLines: string[] = [];
  if (ck && bt && weakArea && lowQ) {
    weakLines.push(
      `${weakLabel} 영역이 ${ck.areas[weakArea]}/${AREA_MAX[weakArea]}점으로 가장 약해요. ${areaAdvice(weakArea, ck.areas[weakArea])}`,
    );
    weakLines.push(`${bt.emoji} ${bt.label} · ${bt.summary}`);
    weakLines.push(
      `가장 낮은 항목은 ${lowQ.title} ${ck.scores[lowQ.id]}/10점이에요. ${lowQ.improve}`,
    );
  } else if (diag && (diag.bottleneckPrescription || diag.bottleneckTop)) {
    const topLabel =
      diag.bottleneckTop && diag.bottleneckTop in AREA_LABEL
        ? AREA_LABEL[diag.bottleneckTop as CheckupArea]
        : "";
    if (topLabel) weakLines.push(`최근 진단에서 ${topLabel} 영역이 1순위 병목으로 나왔어요.`);
    if (diag.bottleneckPrescription) weakLines.push(diag.bottleneckPrescription);
    if (hesitation) weakLines.push(`손님이 망설이는 이유 · ${clampText(hesitation, 60)}`);
  } else {
    weakLines.push(
      "아직 진단 점수가 없어 가장 약한 영역을 계산하지 못했어요. 100점 정밀 진단 10문항을 하면 가장 약한 영역과 가장 낮은 항목이 여기에 표시됩니다.",
    );
  }
  const bottleneck = weakLines.slice(0, 3).join("\n");

  // ── 4) 해결책 ──
  const solveLines: string[] = [];
  if (ck && bt) {
    solveLines.push(bt.prescription);
    if (dna) solveLines.push(`비즈니스 DNA ${dna.name} 전략 · ${dna.strategy}`);
    if (goalText) {
      solveLines.push(
        `3개월 목표 '${clampText(goalText, 40)}'에 맞춰 이번 4주는 ${channelName || "1순위 채널"}부터 손봅니다.`,
      );
    }
  } else if (diag?.bottleneckPrescription) {
    solveLines.push(diag.bottleneckPrescription);
    if (dna) solveLines.push(`비즈니스 DNA ${dna.name} 전략 · ${dna.strategy}`);
  } else {
    solveLines.push(
      "아직 진단 처방이 없어요. 100점 정밀 진단을 하면 병목 유형에 맞는 이번 주 처방과 4주 실행 순서가 이 자리에 들어갑니다.",
    );
  }
  const solution = solveLines.filter(Boolean).slice(0, 3).join("\n");

  // ── 5) 실행 목록 (4개) ──
  const actionList: string[] = [];
  const pushAction = (v: string) => {
    const t = v.replace(/\s+/g, " ").trim().slice(0, 96);
    if (t && !actionList.some((x) => similarAction(x, t))) actionList.push(t);
  };
  if (ck) {
    for (const x of lowestTwo) pushAction(x.q.improve);
    if (pt?.actions?.length) pushAction(pt.actions[0] ?? "");
    if (dna?.actions?.length) pushAction(dna.actions[0] ?? "");
    if (hesitation) {
      pushAction(`손님이 망설이는 이유 '${clampText(hesitation, 36)}'를 소개글 첫 줄에서 먼저 풀어 주기`);
    }
    if (praise) {
      pushAction(`손님이 해 준 칭찬 '${clampText(praise, 36)}'을 소개글·후기 첫 줄에 그대로 쓰기`);
    }
  } else if (diag?.actions?.length) {
    for (const a of diag.actions.slice(0, 4)) pushAction(a);
  } else if (dna) {
    for (const a of dna.actions.slice(0, 3)) pushAction(a);
  }
  if (!actionList.length) {
    pushAction("100점 정밀 진단 10문항으로 내 가게 약점 확인하기");
    pushAction("내 가게 기억 카드에 대표 상품·후기·손님 칭찬 적기");
  }
  const actions = actionList.slice(0, 4);

  // ── 6) 1~4주차 실행 로드맵 ──
  const roadmap: FeedbackRoadmapItem[] = [
    {
      week: "1주차",
      focus: channelName ? `${channelName} 기본 세팅` : "1순위 채널 기본 세팅",
      task: actions[0] ?? "대표 키워드와 소개글 첫 줄 정리하기",
    },
    {
      week: "2주차",
      focus: weakLabel ? `${weakLabel} 영역 보강` : "콘텐츠 발행 리듬 만들기",
      task: actions[1] ?? "같은 요일·시간에 주 2회 소식글 올리기",
    },
    {
      week: "3주차",
      focus: "후기·근거 쌓기",
      task: actions[2] ?? "받은 후기 1건을 사진과 함께 올리기",
    },
    {
      week: "4주차",
      focus: "성과 확인 · 재진단",
      task: actions[3] ?? "4주차 After 진단으로 점수 변화 비교하기",
    },
  ];

  // ── 7) 대표님 1:1 서면 편지 ──
  const letterLines: string[] = [];
  letterLines.push(ownerLabel ? `${ownerLabel} 대표님,` : "대표님,");
  if (ck && bt && weakArea) {
    letterLines.push(
      `${storeName || "우리 가게"}의 지금 모습을 리포트 한 장에 담았어요. 100점 진단은 ${ck.total}점이고, 가장 먼저 손볼 곳은 ${weakLabel} 영역입니다.`,
    );
  } else {
    letterLines.push(
      `${storeName || "우리 가게"}의 이야기를 리포트 한 장에 담았어요. 아직 비어 있는 칸은 100점 정밀 진단을 하면 바로 채워집니다.`,
    );
  }
  if (goalText) {
    letterLines.push(
      `목표로 적어 주신 '${clampText(goalText, 40)}'. 이번 4주는 그 목표에 닿기 위해 ${channelName || "1순위 채널"}부터 차근차근 손봅니다.`,
    );
  } else if (channelName) {
    letterLines.push(`이번 4주는 ${channelName}부터 차근차근 손봅니다.`);
  }
  if (praise) {
    letterLines.push(
      `손님이 이미 “${clampText(praise, 36)}”라고 말해 주고 있어요. 그 말을 더 많은 사람이 보게 만드는 게 이번 달 숙제입니다.`,
    );
  }
  letterLines.push("4주 뒤 같은 기준으로 다시 진단해서, 숫자가 얼마나 올랐는지 함께 확인해요.");
  const clientMessage = letterLines.join("\n");

  // ── 빠진 항목 안내 ──
  const missing: string[] = [];
  if (!storeName) missing.push("가게 이름");
  if (!ck) missing.push("100점 정밀 진단 기록");
  if (diAnswered === 0) missing.push("심층 질문지");
  if (!mem || memoryLineCount(mem) === 0) missing.push("내 가게 기억 카드");
  if (!metrics.length) missing.push("캡처 수치");
  if (!ck && !diag && !brand) missing.push("인터뷰·진단 기록");

  const hasAny =
    !!ck ||
    !!diag ||
    diAnswered > 0 ||
    (!!mem && memoryLineCount(mem) > 0) ||
    metrics.length > 0 ||
    !!storeName ||
    !!brand;

  const dateStr = ck ? formatCheckupDate(ck.createdAt) : kstDateTime(now);
  const timingLabel = ck
    ? ck.timing === "after"
      ? "4주차 After 진단"
      : "1주차 Before 진단"
    : "진단 기록 전";

  const input: FeedbackReportPdfInput = {
    storeName,
    industry,
    area,
    ownerLabel,
    dateStr,
    timingLabel,
    total: ck ? ck.total : null,
    areas: ck ? { inflow: ck.areas.inflow, trust: ck.areas.trust, conversion: ck.areas.conversion } : null,
    bottleneckLabel: bt ? `${bt.emoji} ${bt.label}` : "",
    compassAngle: angle,
    dnaTypeName: dna ? dna.name : "",
    dnaTagline: dna ? dna.tagline : "",
    dnaStrategy: dna ? dna.strategy : "",
    zoneLabel: pt ? pt.zoneLabel ?? "" : "",
    primaryChannel: pt ? channelName : "",
    secondChannel: pt ? pt.channels[1] ?? "" : "",
    storeMeta,
    lean: lean ?? null,
    report: {
      overview,
      strengths,
      bottleneck,
      solution,
      actions,
      roadmap,
      clientMessage,
    },
  };

  return {
    input,
    missing,
    hasAny,
    storeName,
    generatedAtIso: now.toISOString(),
    generatedLabel: kstDateTime(now),
  };
}
