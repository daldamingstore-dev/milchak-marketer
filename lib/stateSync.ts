"use client";

import { DEEP_INTAKE_EVENT, DEEP_INTAKE_KEY } from "@/lib/deepIntake";
import { METRICS_CHANGED_EVENT, METRICS_KEY } from "@/lib/metrics";
import { MEMORY_CHANGED_EVENT, MEMORY_KEY } from "@/lib/storeMemory";
import { STORE_CHANGED_EVENT, STORES_KEY } from "@/lib/stores";
import {
  asObject,
  decideKey,
  hashText,
  meaningful,
  type LocalEntry,
  type SyncDbKey,
} from "@/lib/stateSyncCore";
import { authHeader } from "@/lib/supabase/client";

// 폰↔PC 핵심 자산 4종 동기화 (localStorage ↔ /api/state ↔ member_client_state).
// - 대상: ① 심층 질문지(23문항) ② 내 가게 기억 카드 ③ 매장 목록·활성 매장 ④ 캡처 수치 누적
// - 로그인 세션(Bearer)이 있을 때만 동작합니다. 비로그인·오프라인이면 조용히 건너뜁니다.
// - 키별 판단(복원·올리기·그대로)은 lib/stateSyncCore.ts 의 decideKey 가 정합니다.
// - 마지막으로 주고받은 값의 해시를 milchak:state-sync-v1 에 남겨 기기별 변경 여부를 가립니다.
// - 다른 계정으로 로그인하면 이전 계정의 4종 키를 먼저 지웁니다(공용 기기 보호).

export type { SyncDbKey };

interface SyncKeyDef {
  db: SyncDbKey;
  storage: string;
  event: string;
}

export const SYNC_KEYS: SyncKeyDef[] = [
  { db: "deep_intake", storage: DEEP_INTAKE_KEY, event: DEEP_INTAKE_EVENT },
  { db: "store_memory", storage: MEMORY_KEY, event: MEMORY_CHANGED_EVENT },
  { db: "stores", storage: STORES_KEY, event: STORE_CHANGED_EVENT },
  { db: "metrics", storage: METRICS_KEY, event: METRICS_CHANGED_EVENT },
];

/** 마지막 동기화 기록(소유자 해시 · 시각 · 키별 해시). lib/brand.ts STORAGE_KEYS.stateSync 와 같은 값 */
export const STATE_SYNC_META_KEY = "milchak:state-sync-v1";

interface SyncMeta {
  owner: string;
  at: string;
  hashes: Partial<Record<SyncDbKey, string>>;
}

export interface SyncResult {
  ok: boolean;
  dbReady: boolean;
  restored: SyncDbKey[];
  pushed: SyncDbKey[];
}

type JsonMap = Record<string, unknown>;

function ownerKey(email: string): string {
  return hashText(email.trim().toLowerCase());
}

function readMeta(): SyncMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STATE_SYNC_META_KEY);
    if (!raw) return null;
    const o = asObject(JSON.parse(raw));
    if (!o || typeof o.owner !== "string") return null;
    const hashes: Partial<Record<SyncDbKey, string>> = {};
    const h = asObject(o.hashes);
    if (h) {
      for (const def of SYNC_KEYS) {
        const val = h[def.db];
        if (typeof val === "string") hashes[def.db] = val;
      }
    }
    return { owner: o.owner, at: typeof o.at === "string" ? o.at : "", hashes };
  } catch {
    return null;
  }
}

function writeMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(STATE_SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // 저장 공간이 없으면 다음에 다시 시도
  }
}

function readLocal(def: SyncKeyDef): LocalEntry {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(def.storage);
  } catch {
    raw = null;
  }
  if (raw == null) return { raw: null, value: null };
  try {
    return { raw, value: JSON.parse(raw) as unknown };
  } catch {
    return { raw, value: null };
  }
}

/** 복원: localStorage 에 쓰고, 화면(홈·기억 카드·심층 질문지·캡처 수치)이 다시 읽도록 이벤트를 쏩니다. */
function writeLocal(def: SyncKeyDef, value: unknown): void {
  try {
    localStorage.setItem(def.storage, JSON.stringify(value));
  } catch {
    return;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(def.event, { detail: value }));
  }
}

/** 이 기기의 4종 키와 동기화 기록을 지웁니다(로그아웃 · 계정 전환). */
export function clearLocalState(): void {
  if (typeof window === "undefined") return;
  for (const def of SYNC_KEYS) {
    try {
      localStorage.removeItem(def.storage);
    } catch {
      // ignore
    }
  }
  try {
    localStorage.removeItem(STATE_SYNC_META_KEY);
  } catch {
    // ignore
  }
}

interface ServerPayload {
  ok?: boolean;
  dbReady?: boolean;
  state?: JsonMap | null;
}

async function requestState(
  init: { method: "GET" } | { method: "POST"; body: JsonMap },
): Promise<{ ok: boolean; payload: ServerPayload | null }> {
  const header = await authHeader();
  if (!header.authorization) return { ok: false, payload: null };
  const res = await fetch("/api/state", {
    method: init.method,
    headers:
      init.method === "POST"
        ? { "content-type": "application/json", ...header }
        : header,
    body: init.method === "POST" ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const payload = (await res.json().catch(() => null)) as ServerPayload | null;
  if (!res.ok || !payload?.ok) return { ok: false, payload };
  return { ok: true, payload };
}

/** 로그인 직후·화면 복귀 시: 서버와 이 기기를 맞춥니다(복원 + 올리기). */
export async function syncNow(email: string | null | undefined): Promise<SyncResult> {
  const empty: SyncResult = { ok: false, dbReady: true, restored: [], pushed: [] };
  if (typeof window === "undefined" || !email) return empty;

  let fetched: { ok: boolean; payload: ServerPayload | null };
  try {
    fetched = await requestState({ method: "GET" });
  } catch {
    return empty;
  }
  if (!fetched.ok || !fetched.payload) return empty;
  if (fetched.payload.dbReady === false) {
    return { ok: true, dbReady: false, restored: [], pushed: [] };
  }

  const owner = ownerKey(email);
  let meta = readMeta();
  if (meta && meta.owner !== owner) {
    // 공용 기기에서 다른 계정으로 로그인 → 이전 계정의 기록을 먼저 지웁니다.
    clearLocalState();
    meta = null;
  }

  const server = asObject(fetched.payload.state) ?? {};
  const hashes: Partial<Record<SyncDbKey, string>> = { ...(meta?.hashes ?? {}) };
  const toPush: JsonMap = {};
  const restored: SyncDbKey[] = [];

  for (const def of SYNC_KEYS) {
    const local = readLocal(def);
    const decision = decideKey(def.db, local, server[def.db] ?? null, meta?.hashes?.[def.db] ?? "");
    if (decision.hash !== undefined) hashes[def.db] = decision.hash;
    if (decision.op === "restore") {
      writeLocal(def, decision.value);
      restored.push(def.db);
    } else if (decision.op === "push") {
      toPush[def.db] = decision.value;
    }
  }

  const pushed: SyncDbKey[] = [];
  if (Object.keys(toPush).length > 0) {
    let posted = false;
    try {
      const res = await requestState({ method: "POST", body: { state: toPush } });
      posted = res.ok && res.payload?.dbReady !== false;
    } catch {
      posted = false;
    }
    if (posted) {
      for (const k of Object.keys(toPush) as SyncDbKey[]) pushed.push(k);
    } else {
      // 올리지 못한 키는 해시를 남기지 않아 다음에 다시 시도합니다.
      for (const k of Object.keys(toPush) as SyncDbKey[]) delete hashes[k];
    }
  }

  writeMeta({ owner, at: new Date().toISOString(), hashes });
  return { ok: true, dbReady: true, restored, pushed };
}

/** 값이 바뀐 뒤: 이 기기에서 달라진 키만 골라 서버로 올립니다(가볍게). */
export async function pushPending(email: string | null | undefined): Promise<SyncDbKey[]> {
  if (typeof window === "undefined" || !email) return [];
  const owner = ownerKey(email);
  const meta = readMeta();
  if (!meta || meta.owner !== owner) return [];

  const hashes: Partial<Record<SyncDbKey, string>> = { ...meta.hashes };
  const toPush: JsonMap = {};
  for (const def of SYNC_KEYS) {
    const { raw, value } = readLocal(def);
    const lastHash = meta.hashes[def.db] ?? "";
    const localHash = raw != null ? hashText(raw) : "";
    if (localHash === lastHash) continue;
    if (raw != null && value != null && meaningful(def.db, value)) {
      toPush[def.db] = value;
      hashes[def.db] = localHash;
      continue;
    }
    if (lastHash) {
      // 이 기기에서 값을 지움 → 서버도 비웁니다.
      toPush[def.db] = raw != null ? value : null;
      hashes[def.db] = localHash;
    }
  }
  const keys = Object.keys(toPush) as SyncDbKey[];
  if (keys.length === 0) return [];

  try {
    const res = await requestState({ method: "POST", body: { state: toPush } });
    if (res.ok) {
      writeMeta({ owner, at: new Date().toISOString(), hashes });
      return keys;
    }
  } catch {
    // 아래에서 실패 처리
  }
  return [];
}
