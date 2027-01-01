"use client";

import { activeStoreId, readStores } from "@/lib/stores";

// 살아 있는 '내 가게 기억 카드' (2027-01-01)
// - 심층 8가지(업종·지역·연차 / 대표 상품·가격 / 실제 후기 수 / 자주 듣는 칭찬 / 단골 손님 /
//   망설이는 이유 / 운영 채널·투자 시간 / 3개월 목표·어려운 점) + notes[](일상 누적 1줄)
// - 2027-01-01 추가: ⑨ 돈·시간·에너지 부담 요약 · ⑩ 기대 기능·기대 변화 (심층 질문지 23문항 제출 시 자동 반영)
// - 매장별(storeId)로 분리 저장합니다. AI 프롬프트의 {{store_memory}} 슬롯에 그대로 들어갑니다.
// - 기억 카드에 없는 숫자·후기는 AI가 지어내지 않습니다(프롬프트 v1 규칙 3).

export type CoverMood = "minimal" | "warm" | "impact";

export interface MemoryNote {
  id: string;
  text: string;
  at: string;
  source?: "manual" | "capture";
}

export interface StoreMemory {
  /** ① 업종 */
  industry: string;
  /** ① 지역 */
  area: string;
  /** ① 운영 연차 */
  years: string;
  /** ② 대표 상품·가격 */
  products: string;
  /** ③ 실제 후기 수 */
  reviewCount: string;
  /** ④ 자주 듣는 칭찬 1~2줄 */
  praise: string;
  /** ⑤ 단골 손님 */
  regulars: string;
  /** ⑥ 손님이 망설이는 이유 */
  hesitation: string;
  /** ⑦ 운영 채널·투자 시간 */
  channels: string;
  /** ⑧ 3개월 목표·제일 어려운 점 */
  goal3m: string;
  /** ⑨ 돈·시간·에너지 부담 요약 (심층 질문지 06~12 자동 매핑) */
  burden: string;
  /** ⑩ 기대 기능·기대 변화 (심층 질문지 20·21 자동 매핑) */
  wish: string;
  notes: MemoryNote[];
  preferredMood: CoverMood | null;
  updatedAt: string;
}

export const MEMORY_KEY = "milchak:store-memory-v1";
export const MEMORY_CHANGED_EVENT = "milchak:memory-changed";

export const EMPTY_MEMORY: StoreMemory = {
  industry: "",
  area: "",
  years: "",
  products: "",
  reviewCount: "",
  praise: "",
  regulars: "",
  hesitation: "",
  channels: "",
  goal3m: "",
  burden: "",
  wish: "",
  notes: [],
  preferredMood: null,
  updatedAt: "",
};

export type MemoryFieldKey =
  | "industry"
  | "area"
  | "years"
  | "products"
  | "reviewCount"
  | "praise"
  | "regulars"
  | "hesitation"
  | "channels"
  | "goal3m"
  | "burden"
  | "wish";

export const MEMORY_FIELDS: {
  key: MemoryFieldKey;
  no: string;
  label: string;
  placeholder: string;
}[] = [
  { key: "industry", no: "①", label: "업종", placeholder: "예) 카페·베이커리" },
  { key: "area", no: "①", label: "지역", placeholder: "예) 구미 신평동" },
  { key: "years", no: "①", label: "운영 연차", placeholder: "예) 3년차" },
  { key: "products", no: "②", label: "대표 상품·가격", placeholder: "예) 딸기 라떼 5,500원 · 크루아상 3,800원" },
  { key: "reviewCount", no: "③", label: "실제 후기 수", placeholder: "예) 네이버 후기 84개" },
  { key: "praise", no: "④", label: "자주 듣는 칭찬 1~2줄", placeholder: "예) \"딸기가 진짜 많이 들어 있어요\"" },
  { key: "regulars", no: "⑤", label: "단골 손님", placeholder: "예) 출근길 직장인 · 초등학생 자매 손님" },
  { key: "hesitation", no: "⑥", label: "손님이 망설이는 이유", placeholder: "예) 주차가 불편하다고 하세요" },
  { key: "channels", no: "⑦", label: "운영 채널·투자 시간", placeholder: "예) 인스타·플레이스 · 주 2시간" },
  { key: "goal3m", no: "⑧", label: "3개월 목표·제일 어려운 점", placeholder: "예) 주말 예약 10팀 · 글 쓸 시간이 없어요" },
  { key: "burden", no: "⑨", label: "돈·시간·에너지 부담", placeholder: "예) 대행비 월 30~50만 원 · 기획 주 3~5시간 · 반응 없음이 힘듦" },
  { key: "wish", no: "⑩", label: "기대 기능·기대 변화", placeholder: "예) 사진 1장 → 업종별 맞춤 디자인 3안 · 문의·DM 수 증가" },
];

function emptyMemory(): StoreMemory {
  return { ...EMPTY_MEMORY, notes: [] };
}

function normalizeMemory(raw: unknown): StoreMemory | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Partial<StoreMemory>;
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 300) : "");
  const notes: MemoryNote[] = [];
  if (Array.isArray(o.notes)) {
    for (const n of o.notes) {
      if (!n || typeof n !== "object") continue;
      const x = n as Partial<MemoryNote>;
      if (typeof x.text !== "string" || !x.text.trim()) continue;
      notes.push({
        id: typeof x.id === "string" && x.id ? x.id : `n-${notes.length + 1}`,
        text: x.text.trim().slice(0, 200),
        at: typeof x.at === "string" ? x.at : "",
        source: x.source === "capture" ? "capture" : "manual",
      });
    }
  }
  const mood: CoverMood | null =
    o.preferredMood === "minimal" || o.preferredMood === "warm" || o.preferredMood === "impact"
      ? o.preferredMood
      : null;
  return {
    industry: str(o.industry),
    area: str(o.area),
    years: str(o.years),
    products: str(o.products),
    reviewCount: str(o.reviewCount),
    praise: str(o.praise),
    regulars: str(o.regulars),
    hesitation: str(o.hesitation),
    channels: str(o.channels),
    goal3m: str(o.goal3m),
    burden: str(o.burden),
    wish: str(o.wish),
    notes: notes.slice(-60),
    preferredMood: mood,
    updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : "",
  };
}

type MemoryMap = Record<string, StoreMemory>;

function readMap(): MemoryMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const map: MemoryMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const m = normalizeMemory(v);
      if (m) map[k] = m;
    }
    return map;
  } catch {
    return {};
  }
}

function writeMap(map: MemoryMap) {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(MEMORY_CHANGED_EVENT, { detail: map }));
  }
}

/** 매장 하나의 기억 카드를 읽습니다(없으면 빈 카드). */
export function readStoreMemory(storeId?: string): StoreMemory {
  const id = storeId ?? activeStoreId();
  return readMap()[id] ?? emptyMemory();
}

/** 매장 하나의 기억 카드를 통째로 저장합니다. */
export function writeStoreMemory(mem: StoreMemory, storeId?: string): StoreMemory {
  const id = storeId ?? activeStoreId();
  const map = readMap();
  const next: StoreMemory = {
    ...mem,
    notes: mem.notes.slice(-60),
    updatedAt: new Date().toISOString(),
  };
  map[id] = next;
  writeMap(map);
  return next;
}

/** 일부 항목만 고쳐 저장합니다. */
export function updateStoreMemory(
  patch: Partial<Omit<StoreMemory, "notes">>,
  storeId?: string,
): StoreMemory {
  const id = storeId ?? activeStoreId();
  const cur = readStoreMemory(id);
  return writeStoreMemory({ ...cur, ...patch }, id);
}

/** 일상 누적 1줄(새 후기·칭찬·손님 질문)을 맨 뒤에 붙입니다. 같은 문장이 이미 있으면 건너뜁니다. */
export function addMemoryNote(
  text: string,
  source: "manual" | "capture" = "manual",
  storeId?: string,
): StoreMemory {
  const id = storeId ?? activeStoreId();
  const cur = readStoreMemory(id);
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!clean) return cur;
  if (cur.notes.some((n) => n.text === clean)) return cur;
  const note: MemoryNote = {
    id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text: clean,
    at: new Date().toISOString(),
    source,
  };
  return writeStoreMemory({ ...cur, notes: [...cur.notes, note] }, id);
}

export function removeMemoryNote(noteId: string, storeId?: string): StoreMemory {
  const id = storeId ?? activeStoreId();
  const cur = readStoreMemory(id);
  return writeStoreMemory(
    { ...cur, notes: cur.notes.filter((n) => n.id !== noteId) },
    id,
  );
}

/** 채워진 칸 수(0~12) · 홈 미니 카드·진행 표시용 */
export function memoryFilledCount(mem: StoreMemory): number {
  return MEMORY_FIELDS.filter((f) => mem[f.key].trim().length > 0).length;
}

/** 기억 줄 수 = 저장된 심층 항목 줄 + 일상 누적 notes 수 */
export function memoryLineCount(mem: StoreMemory): number {
  const base = MEMORY_FIELDS.filter((f) => mem[f.key].trim().length > 0).length;
  return base + mem.notes.length;
}

/** 서버 AI 로 보낼 {{store_memory}} 텍스트 (사실만 · 비어 있으면 '없음'이라고 분명히 적음) */
export function memoryPromptText(mem: StoreMemory): string {
  const lines: string[] = [];
  const push = (label: string, v: string) => {
    lines.push(`- ${label}: ${v.trim() ? v.trim() : "(없음)"}`);
  };
  push("업종", mem.industry);
  push("지역", mem.area);
  push("운영 연차", mem.years);
  push("대표 상품·가격", mem.products);
  push("실제 후기 수", mem.reviewCount);
  push("자주 듣는 칭찬", mem.praise);
  push("단골 손님", mem.regulars);
  push("손님이 망설이는 이유", mem.hesitation);
  push("운영 채널·투자 시간", mem.channels);
  push("3개월 목표·제일 어려운 점", mem.goal3m);
  push("돈·시간·에너지 부담", mem.burden);
  push("가장 기대되는 기능 1순위", mem.wish);
  if (mem.notes.length > 0) {
    lines.push("- 최근 한 줄 기록(후기·칭찬·손님 질문):");
    for (const n of mem.notes.slice(-8)) lines.push(`  · ${n.text}`);
  }
  return lines.join("\n");
}

/** 다른 화면(홈·스튜디오·사진)에서 매장이 바뀌면 다시 읽도록 구독합니다. */
export function subscribeStoreChange(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => cb();
  window.addEventListener("milchak:store-changed", onChange);
  window.addEventListener(MEMORY_CHANGED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("milchak:store-changed", onChange);
    window.removeEventListener(MEMORY_CHANGED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** 모든 매장의 기억 카드 개수(락인 바 집계용) */
export function totalMemoryLines(): number {
  const map = readMap();
  let sum = 0;
  for (const m of Object.values(map)) sum += memoryLineCount(m);
  return sum;
}

/** 매장 목록 순서와 현재 활성 매장 이름 */
export function activeStoreName(): string {
  const st = readStores();
  return st.stores.find((s) => s.id === st.activeStoreId)?.name ?? "1호점";
}
