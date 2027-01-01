"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/lib/supabase/useAuth";
import { pushPending, SYNC_KEYS, syncNow } from "@/lib/stateSync";

// 로그인한 계정의 핵심 자산 4종(심층 질문지 · 내 가게 기억 카드 · 매장 목록 · 캡처 수치)을
// 서버(/api/state · member_client_state)와 맞춥니다. 루트 레이아웃에 한 번만 깔립니다.
// - 로그인 직후(/home · /deep-intake · 기억 카드 어느 화면이든): 서버 상태를 읽어 빈 곳을 복원하고,
//   이 기기 값이 더 최신이면 서버로 올립니다.
// - 저장이 일어나면(변경 이벤트) 잠깐 모았다가 달라진 키만 올립니다.
// - 다른 탭/기기에서 바꾼 것을 받도록 화면으로 돌아올 때(focus · visibility) 다시 맞춥니다.
// 화면에는 아무것도 그리지 않습니다.

const FULL_SYNC_MIN_GAP_MS = 8_000;

export default function StateSync() {
  const auth = useAuth();
  const email = auth.status === "in" ? auth.email : null;
  const lastFullRef = useRef(0);

  useEffect(() => {
    if (!email) return;
    let alive = true;
    let busy = false;
    let again = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const runFull = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastFullRef.current < FULL_SYNC_MIN_GAP_MS) return;
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      lastFullRef.current = now;
      try {
        await syncNow(email);
      } catch {
        // 조용히 넘어갑니다. 다음 진입·변경 때 다시 시도합니다.
      }
      busy = false;
      if (again && alive) {
        again = false;
        void runFull(true);
      }
    };

    const schedulePush = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (!alive) return;
        void (async () => {
          if (busy) {
            again = true;
            return;
          }
          busy = true;
          try {
            await pushPending(email);
          } catch {
            // 다음 변경·진입 때 다시 시도
          }
          busy = false;
          if (again && alive) {
            again = false;
            void runFull(true);
          }
        })();
      }, 1_200);
    };

    void runFull(true);

    const offs = SYNC_KEYS.map((def) => {
      const onChange = () => schedulePush();
      window.addEventListener(def.event, onChange);
      return () => window.removeEventListener(def.event, onChange);
    });
    const onReturn = () => {
      if (document.visibilityState === "visible") void runFull();
    };
    const onFocus = () => void runFull();
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onFocus);

    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      offs.forEach((off) => off());
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onFocus);
    };
  }, [email]);

  return null;
}
