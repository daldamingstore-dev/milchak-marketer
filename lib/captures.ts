import { STORAGE_KEYS } from "@/lib/brand";

// 인터뷰에 첨부한 채널 캡처(최대 2장). 이 기기에만 저장하고 진단 때 AI에 보냅니다. 브라우저 전용.

export const MAX_CAPTURES = 2;

export function loadCaptures(): string[] {
  try {
    const v: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.captures) ?? "[]",
    );
    return Array.isArray(v)
      ? v
          .filter(
            (s): s is string =>
              typeof s === "string" && s.startsWith("data:image/"),
          )
          .slice(0, MAX_CAPTURES)
      : [];
  } catch {
    return [];
  }
}

/** 저장 공간이 모자라면 false */
export function saveCaptures(list: string[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.captures, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** 사진이 바뀌면 진단을 다시 부르기 위한 짧은 표식. 사진이 없으면 빈 문자열. */
export function captureSignature(list: string[]): string {
  let h = 0;
  for (const s of list)
    for (let i = 0; i < s.length; i += 97)
      h = (h * 31 + s.charCodeAt(i) + s.length) | 0;
  return list.length ? `|captures:${list.length}:${h}` : "";
}
