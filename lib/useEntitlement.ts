"use client";

import { useCallback, useEffect, useState } from "react";
import { authHeader } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";

// 브라우저에서 이용권 상태를 읽는 훅 + 쿠폰/요금제 모달 열기 이벤트.
// 서버(/api/entitlement)가 대표 계정(ADMIN_EMAILS)·쿠폰·구독을 확인합니다.
// 화면 잠금은 편의용이고, 실제 차단은 API(서버)가 다시 합니다.

export type EntitlementStatus = "loading" | "anon" | "locked" | "active";

export interface Entitlement {
  status: EntitlementStatus;
  plan: "coupon" | "light" | "pro" | "vip" | "admin" | null;
  planLabel: string;
  expiresAt: string | null;
  startedAt?: string | null;
  daysLeft: number | null;
  isAdmin: boolean;
  dbReady: boolean;
  email: string | null;
  /** true = 무료 체험·유료 이용권이 끝나 잠김 → 새 쿠폰 대신 요금제 안내를 보여 줍니다. */
  expired?: boolean;
  /** 끝난 이용권 종류 (coupon = 7일 무료 체험) */
  expiredPlan?: "coupon" | "light" | "pro" | "vip" | "admin" | null;
  expiredAt?: string | null;
}

export const PAYWALL_EVENT = "milchak:paywall";
export const ENTITLEMENT_EVENT = "milchak:entitlement";

const INITIAL: Entitlement = {
  status: "loading",
  plan: null,
  planLabel: "",
  expiresAt: null,
  daysLeft: null,
  isAdmin: false,
  dbReady: true,
  email: null,
  expired: false,
  expiredPlan: null,
  expiredAt: null,
};

let cache: Entitlement = INITIAL;
let inflight: Promise<Entitlement> | null = null;

async function fetchEntitlement(): Promise<Entitlement> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch("/api/entitlement", {
        headers: await authHeader(),
        cache: "no-store",
      });
      const d = (await res.json()) as Partial<Entitlement> & { ok?: boolean };
      if (d.status === "anon" || d.status === "locked" || d.status === "active") {
        cache = { ...INITIAL, ...d, status: d.status } as Entitlement;
      } else {
        cache = { ...INITIAL, status: "locked" };
      }
    } catch {
      cache = { ...cache, status: cache.status === "active" ? "active" : "locked" };
    } finally {
      inflight = null;
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent<Entitlement>(ENTITLEMENT_EVENT, { detail: cache }));
    }
    return cache;
  })();
  return inflight;
}

/** 서버에서 이용권을 다시 읽습니다(쿠폰 등록·결제 승인 뒤 호출). */
export function refreshEntitlement(): Promise<Entitlement> {
  return fetchEntitlement();
}

/** 로그인된 화면에서 이용권 상태를 구독합니다. */
export function useEntitlement(): Entitlement & { refresh: () => Promise<Entitlement> } {
  const auth = useAuth();
  const [state, setState] = useState<Entitlement>(cache);

  useEffect(() => {
    if (auth.status === "loading") return;
    if (auth.status !== "in") {
      cache = { ...INITIAL, status: "anon" };
      Promise.resolve().then(() => setState(cache));
      return;
    }
    let alive = true;
    const onEvent = (e: Event) => {
      if (alive) setState((e as CustomEvent<Entitlement>).detail);
    };
    window.addEventListener(ENTITLEMENT_EVENT, onEvent);
    fetchEntitlement().then((v) => {
      if (alive) setState(v);
    });
    return () => {
      alive = false;
      window.removeEventListener(ENTITLEMENT_EVENT, onEvent);
    };
  }, [auth.status]);

  const refresh = useCallback(() => fetchEntitlement(), []);
  return { ...state, refresh };
}

/** 쿠폰·요금제 안내 모달을 엽니다. reason 은 모달 위 짧은 안내 문구, couponCode 는 쿠폰 입력칸에 미리 채울 코드. */
export function openPaywall(
  reason = "이 기능은 유료 구독자 또는 초대 쿠폰으로 체험 중인 계정에서 열려요.",
  couponCode?: string,
): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(PAYWALL_EVENT, {
      detail: { reason, couponCode: (couponCode ?? "").trim().toUpperCase() },
    }),
  );
}
