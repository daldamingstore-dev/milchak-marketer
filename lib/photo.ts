"use client";

import { authHeader } from "@/lib/supabase/client";

// 사진을 AI·카드에 쓰기 좋게 줄이고(긴 변 1280px JPEG), 캡처 읽기 API를 부릅니다. 브라우저 전용.

const MAX_SIDE = 1280;

export async function fileToDataUrl(
  file: File,
  maxSide = MAX_SIDE,
): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

export type CaptureResult<T> =
  { ok: true; reading: T } | { ok: false; message: string };

export async function readCaptureFile<T>(
  kind: "stats" | "profile" | "onboard",
  file: File,
): Promise<CaptureResult<T>> {
  let image: string;
  try {
    image = await fileToDataUrl(file, 1600);
  } catch {
    return {
      ok: false,
      message: "사진 파일을 열 수 없어요. JPG·PNG 캡처를 올려 주세요.",
    };
  }
  try {
    const res = await fetch("/api/vision", {
      method: "POST",
      headers: { "content-type": "application/json", ...(await authHeader()) },
      body: JSON.stringify({ kind, image }),
      signal: AbortSignal.timeout(40_000),
    });
    const d = (await res.json()) as {
      ok?: boolean;
      reading?: T;
      message?: string;
    };
    if (d.ok && d.reading) return { ok: true, reading: d.reading };
    return {
      ok: false,
      message: d.message || "사진을 읽지 못했어요. 직접 입력해 주세요.",
    };
  } catch {
    return {
      ok: false,
      message: "연결이 원활하지 않아요. 잠시 뒤 다시 올려 주세요.",
    };
  }
}
