import type { CheckupStoreInfo } from "@/types";

// /checkup Step 1 — 가게 기본 정보 (1주차 구글 설문지와 동일 항목)
// 저장 위치: checkups.profile jsonb 안의 store (별도 마이그레이션 없이 기존 스키마 사용)

export const STORE_INDUSTRIES = [
  "외식·카페",
  "뷰티·네일",
  "소매·편집샵",
  "학원·교육",
  "전문서비스·병원",
  "기타(직접 입력)",
] as const;

export const STORE_INDUSTRY_ETC = "기타(직접 입력)";

export const STORE_TENURES = [
  "1년 미만",
  "1~3년",
  "3~5년",
  "5~10년",
  "10년 이상",
] as const;

export const STORE_STAFFS = [
  "1명",
  "2명",
  "3~5명",
  "6~10명",
  "11명 이상",
] as const;

export const STORE_BUDGETS = [
  "0원",
  "10만 원 미만",
  "10~30만 원",
  "30~50만 원",
  "50~100만 원",
  "100만 원 이상",
] as const;

export const EMPTY_STORE: CheckupStoreInfo = {
  name: "",
  industryKey: "",
  industryCustom: "",
  area: "",
  tenure: "",
  staff: "",
  marketingBudget: "",
};

const clip = (v: unknown, max: number): string =>
  typeof v === "string" ? Array.from(v.trim()).slice(0, max).join("") : "";

/** 저장·입력값을 안전하게 정리. 비어 있으면 null. */
export function normalizeStoreInfo(raw: unknown): CheckupStoreInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const store: CheckupStoreInfo = {
    name: clip(o.name, 60),
    industryKey: clip(o.industryKey, 30),
    industryCustom: clip(o.industryCustom, 40),
    area: clip(o.area, 60),
    tenure: clip(o.tenure, 20),
    staff: clip(o.staff, 20),
    marketingBudget: clip(o.marketingBudget, 30),
  };
  return store.name ||
    store.industryKey ||
    store.industryCustom ||
    store.area ||
    store.tenure ||
    store.staff ||
    store.marketingBudget
    ? store
    : null;
}

/** 화면·리포트에 쓰는 최종 업종 이름 (기타면 직접 입력값) */
export function storeIndustry(store: CheckupStoreInfo | null | undefined): string {
  if (!store) return "";
  if (store.industryKey === STORE_INDUSTRY_ETC || !store.industryKey) {
    return store.industryCustom || (store.industryKey === STORE_INDUSTRY_ETC ? "" : store.industryKey);
  }
  return store.industryKey;
}

/** 필수 칸이 다 찼는지. 문제가 있으면 안내 문장, 없으면 null */
export function storeProblem(store: CheckupStoreInfo): string | null {
  if (!store.name.trim()) return "상호명(가게 이름)을 적어 주세요.";
  if (!store.industryKey) return "업종을 골라 주세요.";
  if (store.industryKey === STORE_INDUSTRY_ETC && !store.industryCustom.trim())
    return "업종 '기타'를 골랐다면 업종을 직접 적어 주세요.";
  if (!store.area.trim()) return "지역/상권을 적어 주세요.";
  if (!store.tenure) return "운영 기간을 골라 주세요.";
  if (!store.staff) return "종사자 수를 골라 주세요.";
  if (!store.marketingBudget) return "월 온라인/마케팅 투자 비용을 골라 주세요.";
  return null;
}

/** 예: 카페 · 구미 신평동 · 운영 3~5년 · 3~5명 · 월 마케팅 10~30만 원 */
export function storeSummaryText(store: CheckupStoreInfo | null | undefined): string {
  if (!store) return "";
  const parts = [
    storeIndustry(store),
    store.area,
    store.tenure ? `운영 ${store.tenure}` : "",
    store.staff,
    store.marketingBudget ? `월 마케팅 ${store.marketingBudget}` : "",
  ].filter(Boolean);
  return parts.join(" · ");
}

/** 가게 기본 정보(예산·인원·운영 기간)를 처방 문장에 녹입니다. */
export function storePrescriptionNote(store: CheckupStoreInfo | null | undefined): string {
  if (!store) return "";
  const name = store.name ? `${store.name}` : "우리 가게";
  const bits: string[] = [];
  const budget = store.marketingBudget;
  if (budget === "0원" || budget === "10만 원 미만") {
    bits.push(
      `월 마케팅 예산이 ${budget}이니 유료 광고보다 1순위 채널의 무료 세팅(소개글·키워드·소식)과 주 2회 발행부터 채우는 순서가 맞아요.`,
    );
  } else if (budget === "10~30만 원") {
    bits.push(
      `월 ${budget} 예산은 1순위 채널의 소액 체험 광고와 소재 촬영에 나눠 쓰는 게 효율적이에요.`,
    );
  } else if (budget === "30~50만 원" || budget === "50~100만 원") {
    bits.push(
      `월 ${budget} 예산이 있으니 1순위 채널의 콘텐츠 제작·촬영에 먼저 투자하고, 반응 좋은 글만 광고로 증폭하세요.`,
    );
  } else if (budget === "100만 원 이상") {
    bits.push(
      `월 ${budget} 예산을 쓸 수 있으니 1순위 채널의 전문 촬영·제작과 소재 테스트를 병행하고, 성과 난 채널에 예산을 몰아주세요.`,
    );
  }
  if (store.staff === "1명") {
    bits.push("1명이 운영하니 발행 주기는 주 2회로 고정하고, 반복 문구·템플릿을 미리 만들어 두면 부담이 줄어요.");
  } else if (store.staff === "2명" || store.staff === "3~5명") {
    bits.push(`${store.staff}이 함께하니 대표님은 원고·방향을 잡고, 사진·답장은 역할을 나눠 맡기면 발행이 꾸준해져요.`);
  } else if (store.staff === "6~10명" || store.staff === "11명 이상") {
    bits.push(`${store.staff} 규모이니 채널별 담당을 정하고 주간 발행표로 돌리면 쌓이는 속도가 빨라져요.`);
  }
  const tenure = store.tenure;
  if (tenure === "1년 미만" || tenure === "1~3년") {
    bits.push("운영 초기에는 한 채널만 먼저 반복해서 고객 반응을 확인하는 게 좋아요.");
  } else if (tenure === "5~10년" || tenure === "10년 이상") {
    bits.push("오래 쌓은 단골·후기 자산이 강점이니 그 후기와 이력을 글로 꺼내 보여 주세요.");
  }
  const area = store.area ? `${store.area} ` : "";
  return `${area}${name} 기준 — ${bits.join(" ")}`.trim();
}

/** 직원·운영 기간·예산에 맞는 이번 주 실행 한 줄 */
export function storeActionTip(store: CheckupStoreInfo | null | undefined): string {
  if (!store) return "";
  const budget = store.marketingBudget;
  if (budget === "0원" || budget === "10만 원 미만") {
    return "이번 주는 무료 채널 1순위 세팅(소개글·키워드 5개·소식 1건)만 끝내세요.";
  }
  if (store.staff === "1명") {
    return "이번 주는 템플릿으로 글 2건을 미리 만들어 두고 같은 요일에 예약 발행하세요.";
  }
  return "이번 주는 1순위 채널의 소개글·고정 게시물·소식 1건을 점검하고, 반응 좋은 글 1건을 광고로 테스트하세요.";
}
