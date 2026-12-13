import type { LlmImage } from "./llm";

// 화면에서 보낸 사진(data URL)을 AI에 보낼 모양으로 바꿉니다. 서버 전용.
// 화면이 먼저 긴 변 1280px JPEG로 줄여 보내므로 보통 300KB 안팎입니다.

/** base64 글자 수 상한(약 3MB 사진) */
export const MAX_IMAGE_CHARS = 4_000_000;
const DATA_URL =
  /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

/** 잘못된 값이면 null */
export function readImage(v: unknown): LlmImage | null {
  if (typeof v !== "string" || v.length > MAX_IMAGE_CHARS + 40) return null;
  const m = DATA_URL.exec(v);
  if (!m) return null;
  return { mimeType: m[1] as LlmImage["mimeType"], data: m[2] };
}
