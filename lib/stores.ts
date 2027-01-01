"use client";

import { maxStoresForPlan } from "@/lib/plans";

// 멀티 매장 전환 (2027-01-01) — 브라우저 localStorage 기반.
// - 매장 목록(id·name·createdAt·updatedAt)과 현재 활성 매장(activeStoreId)을 한 곳에서 관리합니다.
// - 기존 1호점 데이터(진단·실행 보드·사진 원고·기억 카드·캡처 수치)는 처음 만든 '1호점'이 그대로
//   이어받습니다(자동 마이그레이션 · 어떤 데이터도 지우거나 옮겨 덮어쓰지 않음).
// - 매장별 데이터(기억 카드·캡처 수치)는 storeId 를 키로 따로 저장됩니다.

export interface StoreMeta {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoresState {
  stores: StoreMeta[];
  activeStoreId: string;
}

export const STORES_KEY = "milchak:stores-v1";
export const STORE_CHANGED_EVENT = "milchak:store-changed";
export const DEFAULT_STORE_ID = "store-1";
export const DEFAULT_STORE_NAME = "1호점";

function nowIso(): string {
  return new Date().toISOString();
}

function defaultState(): StoresState {
  const at = nowIso();
  return {
    stores: [
      { id: DEFAULT_STORE_ID, name: DEFAULT_STORE_NAME, createdAt: at, updatedAt: at },
    ],
    activeStoreId: DEFAULT_STORE_ID,
  };
}

function normalize(raw: unknown): StoresState | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Partial<StoresState>;
  const list = Array.isArray(o.stores) ? o.stores : [];
  const stores: StoreMeta[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const s = item as Partial<StoreMeta>;
    if (typeof s.id !== "string" || !s.id) continue;
    const name = typeof s.name === "string" && s.name.trim() ? s.name.trim().slice(0, 20) : "매장";
    const createdAt = typeof s.createdAt === "string" ? s.createdAt : nowIso();
    stores.push({
      id: s.id,
      name,
      createdAt,
      updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : createdAt,
    });
  }
  if (stores.length === 0) return null;
  const activeStoreId =
    typeof o.activeStoreId === "string" && stores.some((s) => s.id === o.activeStoreId)
      ? o.activeStoreId
      : stores[0].id;
  return { stores, activeStoreId };
}

/** 저장된 매장 목록을 읽습니다. 없으면 '1호점' 하나를 만들어 두고 돌려줍니다(기존 데이터 승계). */
export function readStores(): StoresState {
  if (typeof window === "undefined") return defaultState();
  try {
    const raw = localStorage.getItem(STORES_KEY);
    if (raw) {
      const parsed = normalize(JSON.parse(raw));
      if (parsed) return parsed;
    }
    const fresh = defaultState();
    try {
      localStorage.setItem(STORES_KEY, JSON.stringify(fresh));
    } catch {
      // 저장 공간이 없어도 화면은 그대로
    }
    return fresh;
  } catch {
    return defaultState();
  }
}

export function writeStores(state: StoresState): StoresState {
  const next: StoresState = {
    stores: state.stores,
    activeStoreId: state.stores.some((s) => s.id === state.activeStoreId)
      ? state.activeStoreId
      : (state.stores[0]?.id ?? DEFAULT_STORE_ID),
  };
  try {
    localStorage.setItem(STORES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<StoresState>(STORE_CHANGED_EVENT, { detail: next }));
  }
  return next;
}

/** 현재 활성 매장 id (항상 존재하는 매장을 돌려줍니다). */
export function activeStoreId(): string {
  return readStores().activeStoreId;
}

/** 활성 매장을 바꿉니다. */
export function setActiveStore(id: string): StoresState {
  const st = readStores();
  if (!st.stores.some((s) => s.id === id)) return st;
  return writeStores({ ...st, activeStoreId: id });
}

/** 매장 표시 이름: 첫 매장은 '1호점', 새 매장은 '2호점' 처럼 번호 이름을 기본으로 씁니다. */
export function defaultStoreName(index: number): string {
  return `${index + 1}호점`;
}

export type AddStoreResult =
  | { ok: true; state: StoresState; store: StoreMeta }
  | { ok: false; message: string; state: StoresState };

/** 매장 추가 — 요금제 한도(maxStores) 안에서만 추가됩니다. */
export function addStore(
  rawName: string,
  limit: number,
  planLabel?: string,
): AddStoreResult {
  const st = readStores();
  const max = Math.max(1, Math.min(5, limit || 1));
  if (st.stores.length >= max) {
    return {
      ok: false,
      state: st,
      message: planLabel
        ? `${planLabel} · 매장은 ${max}곳까지예요. 매장 5곳은 VIP 올인원에서 열려요.`
        : `지금 요금제는 매장 ${max}곳까지예요.`,
    };
  }
  const name = rawName.trim().slice(0, 20) || defaultStoreName(st.stores.length);
  let n = st.stores.length + 1;
  let id = `store-${n}`;
  while (st.stores.some((s) => s.id === id)) {
    n += 1;
    id = `store-${n}`;
  }
  const at = nowIso();
  const store: StoreMeta = { id, name, createdAt: at, updatedAt: at };
  const state = writeStores({
    stores: [...st.stores, store],
    activeStoreId: id,
  });
  return { ok: true, state, store };
}

/** 매장 이름 수정 (빈 이름은 무시). */
export function renameStore(id: string, rawName: string): StoresState {
  const st = readStores();
  const name = rawName.trim().slice(0, 20);
  if (!name) return st;
  return writeStores({
    ...st,
    stores: st.stores.map((s) =>
      s.id === id ? { ...s, name, updatedAt: nowIso() } : s,
    ),
  });
}

/** 현재 플랜에서 관리할 수 있는 매장 수 */
export function storeLimitForPlan(plan: string | null | undefined): number {
  return maxStoresForPlan(plan);
}

/** 매장 번호(1부터) */
export function storeIndex(state: StoresState, id: string): number {
  const i = state.stores.findIndex((s) => s.id === id);
  return i < 0 ? 0 : i;
}
