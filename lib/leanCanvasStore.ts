import { STORAGE_KEYS } from "@/lib/brand";
import { hasLeanCanvasSignal, normalizeLeanCanvas } from "@/lib/leanCanvas";
import type { CheckupLeanCanvas } from "@/types";

// 린 캔버스(Step 4)를 이 기기에도 저장해 /channel-kit·/studio 가 바로 읽고 서버 프롬프트에 넘깁니다.
// (원본은 /checkup 저장 시 checkups.profile.leanCanvas 에도 함께 저장됩니다.)

export function saveLeanCanvas(lc: CheckupLeanCanvas | null | undefined): void {
  try {
    if (!lc || !hasLeanCanvasSignal(lc)) return;
    localStorage.setItem(STORAGE_KEYS.leanCanvas, JSON.stringify(lc));
  } catch {
    // 저장 실패해도 화면은 그대로
  }
}

export function readSavedLeanCanvas(): CheckupLeanCanvas | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.leanCanvas);
    if (!raw) return null;
    return normalizeLeanCanvas(JSON.parse(raw));
  } catch {
    return null;
  }
}
