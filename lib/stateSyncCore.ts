// 폰↔PC 동기화의 순수 판단 로직 (브라우저·서버 공용 아님 · DOM/네트워크 없음).
// lib/stateSync.ts 가 이 함수로 키마다 '복원(restore) · 올리기(push) · 그대로(none)'를 정합니다.
// 여기에는 부수 효과가 없어 단위 테스트로 그대로 검증할 수 있습니다.

export type SyncDbKey = "deep_intake" | "store_memory" | "stores" | "metrics";

export interface LocalEntry {
  raw: string | null;
  value: unknown;
}

export type SyncOp = "restore" | "push" | "none";

export interface KeyDecision {
  op: SyncOp;
  /** restore = 서버 값, push = 이 기기 값(지웠으면 null) */
  value?: unknown;
  /** 결정 뒤 그 키의 '마지막으로 맞춘 값' 해시 (none 이면 undefined) */
  hash?: string;
}

type JsonMap = Record<string, unknown>;

export function asObject(v: unknown): JsonMap | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as JsonMap) : null;
}

/** 짧은 지문(같은 문자열이면 항상 같은 값 · 길이 포함). */
export function hashText(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${h.toString(36)}x${s.length.toString(36)}`;
}

export function hasAnyText(v: unknown): boolean {
  if (typeof v === "string") return v.trim().length > 0;
  if (Array.isArray(v)) return v.some(hasAnyText);
  const o = asObject(v);
  if (o) return Object.values(o).some(hasAnyText);
  return false;
}

/** 빈 껍데기(기본값)는 '비어 있음'으로 봅니다. */
export function meaningful(db: SyncDbKey, v: unknown): boolean {
  if (v === null || v === undefined) return false;
  if (db === "deep_intake") return hasAnyText(v);
  if (db === "store_memory") {
    const map = asObject(v);
    if (!map) return false;
    for (const entry of Object.values(map)) {
      const m = asObject(entry);
      if (!m) continue;
      const rest: JsonMap = { ...m };
      delete rest.updatedAt;
      if (hasAnyText(rest)) return true;
    }
    return false;
  }
  if (db === "stores") {
    const st = asObject(v);
    if (!st) return false;
    const list = Array.isArray(st.stores) ? st.stores : [];
    if (list.length === 0) return false;
    if (list.length > 1) return true;
    const only = asObject(list[0]);
    const name = typeof only?.name === "string" ? only.name.trim() : "";
    return !!name && name !== "1호점";
  }
  if (db === "metrics") {
    const map = asObject(v);
    if (!map) return false;
    return Object.values(map).some((list) => Array.isArray(list) && list.length > 0);
  }
  return false;
}

/** 저장된 값 안의 가장 최근 시각(updatedAt · submittedAt · at). 없으면 0. */
export function stampOf(db: SyncDbKey, v: unknown): number {
  let max = 0;
  const take = (x: unknown) => {
    if (typeof x !== "string" || !x) return;
    const t = Date.parse(x);
    if (Number.isFinite(t) && t > max) max = t;
  };
  const map = asObject(v);
  if (!map) return 0;
  if (db === "deep_intake") {
    for (const entry of Object.values(map)) {
      const e = asObject(entry);
      if (!e) continue;
      take(e.updatedAt);
      take(e.submittedAt);
    }
    return max;
  }
  if (db === "store_memory") {
    for (const entry of Object.values(map)) take(asObject(entry)?.updatedAt);
    return max;
  }
  if (db === "stores") {
    const list = Array.isArray(map.stores) ? map.stores : [];
    for (const s of list) {
      const st = asObject(s);
      if (!st) continue;
      take(st.updatedAt);
      take(st.createdAt);
    }
    return max;
  }
  for (const list of Object.values(map)) {
    if (!Array.isArray(list)) continue;
    for (const e of list) take(asObject(e)?.at);
  }
  return max;
}

/**
 * 키 하나의 동기화 판단.
 * @param lastHash 마지막으로 서버와 맞춘 값의 해시(없으면 "")
 * 규칙
 *  1) 이 기기가 비어 있고(빈 껍데기 포함) 지운 것도 아니면, 서버에 값이 있을 때 복원
 *  2) 이 기기 값이 있고 서버가 비어 있으면 올리기
 *  3) 양쪽 값 해시가 같으면 그대로
 *  4) 이 기기에서 바꾼 적이 없으면(해시 = lastHash) 서버 것을 복원
 *  5) 처음 만나는 값이면 안의 최신 시각을 비교해 서버가 더 새로우면 복원, 아니면 올리기
 *  6) 그 밖에는 이 기기 값이 더 최신 → 올리기
 */
export function decideKey(
  db: SyncDbKey,
  local: LocalEntry,
  serverVal: unknown,
  lastHash: string,
): KeyDecision {
  const { raw, value } = local;
  const localHash = raw != null ? hashText(raw) : "";
  const serverHash = serverVal != null ? hashText(JSON.stringify(serverVal)) : "";
  const localOK = raw != null && value != null && meaningful(db, value);
  const serverOK = serverVal != null && meaningful(db, serverVal);

  if (!localOK) {
    // 마지막 동기화 뒤에 이 기기에서 값을 지운 경우 → 서버도 비웁니다.
    const clearedHere = !!lastHash && localHash !== lastHash;
    if (clearedHere) {
      return { op: "push", value: raw != null ? value : null, hash: localHash };
    }
    if (serverOK) return { op: "restore", value: serverVal, hash: serverHash };
    return { op: "none" };
  }

  if (!serverOK) return { op: "push", value, hash: localHash };
  if (localHash === serverHash) return { op: "none", hash: localHash };

  const localUnchanged = !!lastHash && localHash === lastHash;
  const serverNewer = stampOf(db, serverVal) > stampOf(db, value);
  if (localUnchanged || (!lastHash && serverNewer)) {
    return { op: "restore", value: serverVal, hash: serverHash };
  }
  return { op: "push", value, hash: localHash };
}
