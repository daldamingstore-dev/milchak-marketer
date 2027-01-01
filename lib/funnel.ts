"use client";

// 밀착마케터 자체 전환 퍼널 트래커 (2027-01-01 P6)
// - 개인정보 0건: 브라우저가 만든 랜덤 UUID(session_id)와 이벤트 이름·경로·유입처만 보냅니다.
//   이메일·전화·IP·이름은 어디에서도 읽지도 보내지도 않습니다.
// - 어떤 실패(네트워크 끊김·광고 차단·표 미생성)도 고객 화면을 막지 않습니다(모두 조용히 무시).
// - 서버: POST /api/funnel → public.funnel_events (019_funnel_events.sql)
// - 집계: GET /api/admin/funnel → /admin '📈 전환 퍼널' 카드

import { useEffect } from "react";
import type { FunnelEvent } from "@/lib/funnelEvents";

export type { FunnelEvent };
export { FUNNEL_EVENTS } from "@/lib/funnelEvents";

const SESSION_KEY = "milchak:funnel-session-v1";
const VISIT_MARK = "milchak:funnel-visit:";
const SESSION_RE = /^[A-Za-z0-9_-]{8,64}$/;

// 이 탭(화면)에서 한 번만 보낸 이벤트 - 새로고침하면 다시 보냅니다.
const fired = new Set<string>();
let memorySessionId: string | null = null;

function hasWindow(): boolean {
  return typeof window !== "undefined";
}

function newSessionId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // 아래 대체 생성
  }
  // crypto.randomUUID 가 없는 구형 웹뷰용 - 같은 UUID 모양의 랜덤 값
  const hex = "0123456789abcdef";
  let out = "";
  for (let i = 0; i < 36; i += 1) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += "-";
    else if (i === 14) out += "4";
    else if (i === 19) out += hex[(Math.random() * 4 + 8) | 0];
    else out += hex[(Math.random() * 16) | 0];
  }
  return out;
}

/** 브라우저 랜덤 UUID(localStorage). 사람을 식별하지 않습니다. */
export function getFunnelSessionId(): string | null {
  if (!hasWindow()) return null;
  if (memorySessionId) return memorySessionId;
  try {
    const saved = window.localStorage.getItem(SESSION_KEY);
    if (saved && SESSION_RE.test(saved)) {
      memorySessionId = saved;
      return saved;
    }
  } catch {
    // localStorage 막힌 환경 → 이 화면에서만 쓰는 랜덤 값
  }
  const id = newSessionId();
  memorySessionId = id;
  try {
    window.localStorage.setItem(SESSION_KEY, id);
  } catch {
    // 저장 못 해도 이번 화면에서는 그대로 씁니다
  }
  return id;
}

function referrerHost(): string {
  try {
    if (!document.referrer) return "";
    const u = new URL(document.referrer);
    if (u.host === window.location.host) return "";
    return u.hostname.replace(/^www\./, "").slice(0, 120);
  } catch {
    return "";
  }
}

function utmSource(): string {
  try {
    const raw = new URLSearchParams(window.location.search).get("utm_source") ?? "";
    return raw.replace(/[^A-Za-z0-9._-]/g, "").slice(0, 60);
  } catch {
    return "";
  }
}

/**
 * 이벤트 1건을 서버로 보냅니다.
 * - once: true → 같은 화면(탭)에서 같은 이벤트·경로는 한 번만 보냅니다.
 * - 실패해도 절대 예외를 밖으로 내지 않습니다.
 */
export function trackFunnel(
  event: FunnelEvent,
  opts: { path?: string; once?: boolean } = {},
): void {
  if (!hasWindow()) return;
  try {
    const path = (opts.path ?? window.location.pathname ?? "/").slice(0, 200);
    if (opts.once) {
      const key = `${event}|${path}`;
      if (fired.has(key)) return;
      fired.add(key);
    }
    const sessionId = getFunnelSessionId();
    if (!sessionId) return;
    const body: Record<string, string> = { event, session_id: sessionId, path };
    const ref = referrerHost();
    if (ref) body.ref = ref;
    const utm = utmSource();
    if (utm) body.utm_source = utm;
    void fetch("/api/funnel", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
      cache: "no-store",
    }).catch(() => {
      // 고객 동선에 영향 0 - 조용히 무시
    });
  } catch {
    // 고객 동선에 영향 0 - 조용히 무시
  }
}

/** 랜딩(/) · /checkup · /pricing 첫 진입 - 브라우저 세션(탭)마다 경로별 1회. */
export function trackVisit(path?: string): void {
  if (!hasWindow()) return;
  const p = (path ?? window.location.pathname ?? "/").slice(0, 200);
  try {
    const mark = `${VISIT_MARK}${p}`;
    if (window.sessionStorage.getItem(mark)) return;
    window.sessionStorage.setItem(mark, "1");
  } catch {
    // sessionStorage 막혀도 1회는 보냅니다
  }
  trackFunnel("visit", { path: p });
}

/** 화면이 열릴 때 유입(visit) 1회를 남기는 훅. */
export function useFunnelVisit(path: string): void {
  useEffect(() => {
    trackVisit(path);
  }, [path]);
}
