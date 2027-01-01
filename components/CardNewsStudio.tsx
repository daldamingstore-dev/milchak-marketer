"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fileToDataUrl } from "@/lib/photo";
import { readStoreMemory, updateStoreMemory, type CoverMood } from "@/lib/storeMemory";
import { readSavedCompass } from "@/lib/compass";
import { recommendMoodForAngle } from "@/lib/designMapping";

// 사진 1~5장 → '업종별 맞춤 디자인 3안' 카드뉴스 생성기 (2027-01-01)
// - 브라우저 HTML Canvas 로만 그립니다(서버 비용 0원 · AI 호출 0회).
// - ① 깔끔 미니멀 · ② 웜 감성 · ③ 강한 임팩트 3가지 표지 무드를 실시간 미리보기(1080×1350, 4:5)
// - 무드를 고르면 내 가게 기억 카드(storeMemory.preferredMood)에 자동 저장 + 같은 무드로
//   전체 슬라이드(최대 7장: 표지 → 포인트 → CTA) PNG 개별/일괄 저장.

const W = 1080;
const H = 1350;
const FONT = '"Pretendard", "Noto Sans KR", system-ui, sans-serif';

type Mood = CoverMood;

export const CARD_MOODS: {
  key: Mood;
  name: string;
  desc: string;
  swatch: string;
}[] = [
  { key: "minimal", name: "깔끔 미니멀", desc: "화이트 여백 · 또렷한 글씨", swatch: "#ffffff" },
  { key: "warm", name: "웜 감성", desc: "크림빛 종이 · 부드러운 온기", swatch: "#f3e2d2" },
  { key: "impact", name: "강한 임팩트", desc: "딥 플럼 · 굵은 핑크 포인트", swatch: "#241236" },
];

const PALETTE: Record<
  Mood,
  {
    bg: string;
    bgAlt: string;
    ink: string;
    sub: string;
    accent: string;
    accentText: string;
    chipBg: string;
    chipText: string;
    photoMode: "framed" | "full" | "inset";
  }
> = {
  minimal: {
    bg: "#ffffff",
    bgAlt: "#faf7f5",
    ink: "#24162c",
    sub: "#7a6987",
    accent: "#e23d8b",
    accentText: "#ffffff",
    chipBg: "#fde9f1",
    chipText: "#a82a66",
    photoMode: "framed",
  },
  warm: {
    bg: "#f6e7da",
    bgAlt: "#fbf3ec",
    ink: "#43281d",
    sub: "#8a6a58",
    accent: "#c96a4a",
    accentText: "#fff8f2",
    chipBg: "#f1d8c4",
    chipText: "#8a4a2e",
    photoMode: "full",
  },
  impact: {
    bg: "#1a0c25",
    bgAlt: "#2f1842",
    ink: "#ffffff",
    sub: "#d8c4e4",
    accent: "#ff66b5",
    accentText: "#2b0a1b",
    chipBg: "#3a1b4d",
    chipText: "#f8c6d6",
    photoMode: "inset",
  },
};

// ── 내 가게 브랜드 색 1클릭 커스텀 (2027-01-01 P4) ─────────────────────
// 컬러 피커로 고른 브랜드 색이 있으면 3안 모두의 포인트 색(accent)에 적용됩니다.
let brandAccent: string | null = null;

function hexLuma(hex: string): number {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const v = parseInt(n, 16);
  if (!Number.isFinite(v)) return 0.5;
  const r = (v >> 16) & 255;
  const g = (v >> 8) & 255;
  const b = v & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function paletteFor(mood: Mood): (typeof PALETTE)[Mood] {
  const base = PALETTE[mood];
  if (!brandAccent) return base;
  return {
    ...base,
    accent: brandAccent,
    accentText: hexLuma(brandAccent) < 0.55 ? "#ffffff" : "#1a1420",
  };
}

export interface CardNewsSlide {
  title: string;
  body: string;
}

export interface CardNewsStudioProps {
  /** AI 결과가 있으면 자동으로 채웁니다 */
  title?: string;
  subtitle?: string;
  points?: string[];
  cta?: string;
  label?: string;
  account?: string;
  /** 카드뉴스 7장 구조(있으면 그대로 사용) */
  slides?: CardNewsSlide[];
  className?: string;
}

type Img = HTMLImageElement;

function loadImage(src: string): Promise<Img> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image"));
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: Img,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const out: string[] = [];
  for (const para of text.split(/\n+/)) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let cur = "";
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(next).width <= maxWidth || !cur) {
        if (ctx.measureText(next).width > maxWidth && !cur) {
          // 한 단어가 한 줄보다 길면 글자 단위로 자릅니다.
          let chunk = "";
          for (const ch of Array.from(word)) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              out.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          cur = chunk;
        } else {
          cur = next;
        }
      } else {
        out.push(cur);
        cur = word;
      }
    }
    if (cur) out.push(cur);
  }
  return out;
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  startSize: number,
  minSize: number,
  weight = 800,
) {
  for (let size = startSize; size >= minSize; size -= 4) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const lines = wrapLines(ctx, text, maxWidth);
    if (lines.length <= maxLines) return { size, lines };
  }
  ctx.font = `${weight} ${minSize}px ${FONT}`;
  const lines = wrapLines(ctx, text, maxWidth).slice(0, maxLines);
  if (lines.length === maxLines && wrapLines(ctx, text, maxWidth).length > maxLines) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return { size: minSize, lines };
}

function drawBackground(ctx: CanvasRenderingContext2D, mood: Mood) {
  const p = paletteFor(mood);
  if (mood === "impact") {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, p.bg);
    g.addColorStop(0.6, p.bgAlt);
    g.addColorStop(1, "#1a0c25");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // 장식 원
    const rg = ctx.createRadialGradient(W * 0.9, 90, 10, W * 0.9, 90, 420);
    rg.addColorStop(0, "rgba(242,166,190,0.28)");
    rg.addColorStop(1, "rgba(242,166,190,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, 620);
  } else if (mood === "warm") {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, p.bgAlt);
    g.addColorStop(1, p.bg);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = p.bgAlt;
    ctx.fillRect(0, H - 250, W, 250);
  }
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  mood: Mood,
  label: string,
  page: string,
) {
  const p = paletteFor(mood);
  ctx.font = `700 30px ${FONT}`;
  const text = label.trim() || "오늘의 소식";
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = p.chipBg;
  roundRect(ctx, 72, 76, tw + 56, 58, 29);
  ctx.fill();
  ctx.fillStyle = p.chipText;
  ctx.textBaseline = "middle";
  ctx.fillText(text, 100, 106);
  ctx.textAlign = "right";
  ctx.fillStyle = p.sub;
  ctx.font = `700 28px ${FONT}`;
  ctx.fillText(page, W - 72, 106);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function drawFooter(ctx: CanvasRenderingContext2D, mood: Mood, account: string) {
  const p = paletteFor(mood);
  ctx.font = `600 28px ${FONT}`;
  ctx.fillStyle = p.sub;
  ctx.fillText(account.trim() || "우리 가게", 72, H - 64);
  ctx.textAlign = "right";
  ctx.fillStyle = p.accent;
  ctx.font = `800 28px ${FONT}`;
  ctx.fillText("밀착마케터", W - 72, H - 64);
  ctx.textAlign = "left";
}

function drawCoverSlide(
  ctx: CanvasRenderingContext2D,
  mood: Mood,
  data: { label: string; title: string; subtitle: string; account: string; photos: Img[] },
  page: string,
) {
  const p = paletteFor(mood);
  drawBackground(ctx, mood);
  drawLabel(ctx, mood, data.label, page);
  const photo = data.photos[0] ?? null;

  if (mood === "minimal") {
    // 사진을 위쪽 프레임에 크게, 아래는 여백과 또렷한 제목
    if (photo) {
      drawCoverImage(ctx, photo, 72, 168, W - 144, 660, 44);
    }
    const titleMax = W - 144;
    const { size, lines } = fitText(ctx, data.title, titleMax, 3, 84, 52, 800);
    ctx.fillStyle = p.ink;
    ctx.font = `800 ${size}px ${FONT}`;
    let y = photo ? 168 + 660 + 96 : 380;
    for (const line of lines) {
      ctx.fillText(line, 72, y);
      y += size * 1.22;
    }
    if (data.subtitle.trim()) {
      ctx.font = `600 40px ${FONT}`;
      ctx.fillStyle = p.sub;
      const subLines = wrapLines(ctx, data.subtitle, W - 144).slice(0, 2);
      y += 8;
      for (const line of subLines) {
        ctx.fillText(line, 72, y);
        y += 56;
      }
    }
    // 포인트 선
    ctx.fillStyle = p.accent;
    ctx.fillRect(72, H - 168, 120, 12);
  } else if (mood === "warm") {
    // 사진을 배경 전체에 깔고 크림빛 그라데이션 + 제목
    if (photo) {
      const scale = Math.max(W / photo.width, H / photo.height);
      const sw = W / scale;
      const sh = H / scale;
      ctx.drawImage(
        photo,
        (photo.width - sw) / 2,
        (photo.height - sh) / 2,
        sw,
        sh,
        0,
        0,
        W,
        H,
      );
      const g = ctx.createLinearGradient(0, H * 0.32, 0, H);
      g.addColorStop(0, "rgba(251,243,236,0)");
      g.addColorStop(0.42, "rgba(251,243,236,0.86)");
      g.addColorStop(1, "rgba(246,231,218,0.99)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    // 라벨 다시(사진 위 가독)
    ctx.fillStyle = p.chipBg;
    roundRect(ctx, 72, 76, 0, 0, 0);
    drawLabel(ctx, mood, data.label, page);
    const titleMax = W - 144;
    const { size, lines } = fitText(ctx, data.title, titleMax, 3, 88, 54, 800);
    ctx.fillStyle = p.ink;
    ctx.font = `800 ${size}px ${FONT}`;
    let y = H - 420 - (lines.length - 1) * size * 1.16;
    for (const line of lines) {
      ctx.fillText(line, 72, y);
      y += size * 1.16;
    }
    if (data.subtitle.trim()) {
      ctx.font = `600 40px ${FONT}`;
      ctx.fillStyle = p.sub;
      const subLines = wrapLines(ctx, data.subtitle, W - 144).slice(0, 2);
      let sy = H - 420 + 78;
      for (const line of subLines) {
        ctx.fillText(line, 72, sy);
        sy += 54;
      }
    }
    ctx.fillStyle = p.accent;
    ctx.fillRect(72, H - 230, 120, 10);
  } else {
    // impact — 딥 플럼 위에 사진 인셋 + 굵은 핑크 제목
    drawBackground(ctx, mood);
    drawLabel(ctx, mood, data.label, page);
    if (photo) {
      drawCoverImage(ctx, photo, 72, 168, W - 144, 560, 36);
      const g = ctx.createLinearGradient(0, 168, 0, 728);
      g.addColorStop(0.55, "rgba(26,12,37,0)");
      g.addColorStop(1, "rgba(26,12,37,0.72)");
      ctx.save();
      roundRect(ctx, 72, 168, W - 144, 560, 36);
      ctx.clip();
      ctx.fillStyle = g;
      ctx.fillRect(72, 168, W - 144, 560);
      ctx.restore();
    }
    const titleMax = W - 144;
    const { size, lines } = fitText(ctx, data.title, titleMax, 3, 96, 56, 800);
    const grad = ctx.createLinearGradient(72, 0, W - 72, 0);
    grad.addColorStop(0, "#ffd3e3");
    grad.addColorStop(0.5, "#ff8fc2");
    grad.addColorStop(1, "#e8b89a");
    ctx.fillStyle = grad;
    ctx.font = `800 ${size}px ${FONT}`;
    let y = photo ? 168 + 560 + 116 : 420;
    for (const line of lines) {
      ctx.fillText(line, 72, y);
      y += size * 1.16;
    }
    if (data.subtitle.trim()) {
      ctx.font = `600 40px ${FONT}`;
      ctx.fillStyle = p.sub;
      const subLines = wrapLines(ctx, data.subtitle, W - 144).slice(0, 2);
      y += 6;
      for (const line of subLines) {
        ctx.fillText(line, 72, y);
        y += 54;
      }
    }
    // 하단 강조 바
    ctx.fillStyle = p.accent;
    roundRect(ctx, 72, H - 244, 190, 18, 9);
    ctx.fill();
  }
  drawFooter(ctx, mood, data.account);
}

function drawContentSlide(
  ctx: CanvasRenderingContext2D,
  mood: Mood,
  data: { label: string; title: string; body: string; account: string; photos: Img[] },
  page: string,
  index: number,
  isCta: boolean,
) {
  const p = paletteFor(mood);
  drawBackground(ctx, mood);
  drawLabel(ctx, mood, data.label, page);
  const photo = data.photos.length ? data.photos[index % data.photos.length] : null;

  if (mood === "minimal") {
    if (photo && !isCta) {
      drawCoverImage(ctx, photo, 72, 168, W - 144, 420, 36);
    }
    ctx.fillStyle = p.accent;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(isCta ? "오늘 할 일 1개" : `${String(index + 1).padStart(2, "0")}`, 72, photo && !isCta ? 720 : 320);
    const top = photo && !isCta ? 770 : 380;
    const { size, lines } = fitText(ctx, data.title, W - 144, 2, 78, 48, 800);
    ctx.fillStyle = p.ink;
    ctx.font = `800 ${size}px ${FONT}`;
    let y = top + size;
    for (const line of lines) {
      ctx.fillText(line, 72, y);
      y += size * 1.18;
    }
    ctx.font = `500 42px ${FONT}`;
    ctx.fillStyle = p.sub;
    let by = y + 36;
    const bodyLines = wrapLines(ctx, data.body, W - 144).slice(0, 5);
    for (const line of bodyLines) {
      ctx.fillText(line, 72, by);
      by += 62;
    }
    if (isCta) {
      ctx.fillStyle = p.accent;
      roundRect(ctx, 72, H - 330, W - 144, 118, 30);
      ctx.fill();
      ctx.fillStyle = p.accentText;
      ctx.font = `800 44px ${FONT}`;
      ctx.textBaseline = "middle";
      const ctaLines = wrapLines(ctx, data.body || "저장하고 다시 보세요", W - 220).slice(0, 1);
      ctx.fillText(ctaLines[0] ?? "저장하고 다시 보세요", 112, H - 271);
      ctx.textBaseline = "alphabetic";
    }
  } else if (mood === "warm") {
    if (photo && !isCta) {
      drawCoverImage(ctx, photo, 72, 168, W - 144, 480, 28);
    }
    const top = photo && !isCta ? 760 : 360;
    ctx.fillStyle = p.accent;
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText(isCta ? "오늘 할 일 1개" : `${String(index + 1).padStart(2, "0")}`, 72, top - 40);
    const { size, lines } = fitText(ctx, data.title, W - 144, 2, 80, 48, 800);
    ctx.fillStyle = p.ink;
    ctx.font = `800 ${size}px ${FONT}`;
    let y = top + size;
    for (const line of lines) {
      ctx.fillText(line, 72, y);
      y += size * 1.18;
    }
    ctx.font = `500 42px ${FONT}`;
    ctx.fillStyle = p.sub;
    let by = y + 34;
    const bodyLines = wrapLines(ctx, data.body, W - 144).slice(0, 5);
    for (const line of bodyLines) {
      ctx.fillText(line, 72, by);
      by += 62;
    }
    if (isCta) {
      ctx.fillStyle = p.accent;
      roundRect(ctx, 72, H - 330, W - 144, 118, 59);
      ctx.fill();
      ctx.fillStyle = p.accentText;
      ctx.font = `800 44px ${FONT}`;
      ctx.textBaseline = "middle";
      const ctaLines = wrapLines(ctx, data.body || "저장하고 다시 보세요", W - 220).slice(0, 1);
      ctx.fillText(ctaLines[0] ?? "저장하고 다시 보세요", 112, H - 271);
      ctx.textBaseline = "alphabetic";
    }
  } else {
    if (photo && !isCta) {
      drawCoverImage(ctx, photo, 72, 168, W - 144, 460, 32);
      const g = ctx.createLinearGradient(0, 168, 0, 628);
      g.addColorStop(0.5, "rgba(26,12,37,0)");
      g.addColorStop(1, "rgba(26,12,37,0.7)");
      ctx.save();
      roundRect(ctx, 72, 168, W - 144, 460, 32);
      ctx.clip();
      ctx.fillStyle = g;
      ctx.fillRect(72, 168, W - 144, 460);
      ctx.restore();
    }
    const top = photo && !isCta ? 752 : 360;
    ctx.fillStyle = p.accent;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(isCta ? "오늘 할 일 1개" : `${String(index + 1).padStart(2, "0")}`, 72, top - 40);
    const { size, lines } = fitText(ctx, data.title, W - 144, 2, 84, 50, 800);
    ctx.fillStyle = p.ink;
    ctx.font = `800 ${size}px ${FONT}`;
    let y = top + size;
    for (const line of lines) {
      ctx.fillText(line, 72, y);
      y += size * 1.16;
    }
    ctx.font = `500 42px ${FONT}`;
    ctx.fillStyle = p.sub;
    let by = y + 34;
    const bodyLines = wrapLines(ctx, data.body, W - 144).slice(0, 5);
    for (const line of bodyLines) {
      ctx.fillText(line, 72, by);
      by += 62;
    }
    if (isCta) {
      const grad = ctx.createLinearGradient(72, 0, W - 72, 0);
      grad.addColorStop(0, "#ff66b5");
      grad.addColorStop(0.5, "#f2a6be");
      grad.addColorStop(1, "#e8b89a");
      ctx.fillStyle = grad;
      roundRect(ctx, 72, H - 330, W - 144, 118, 30);
      ctx.fill();
      ctx.fillStyle = p.accentText;
      ctx.font = `800 44px ${FONT}`;
      ctx.textBaseline = "middle";
      const ctaLines = wrapLines(ctx, data.body || "저장하고 다시 보세요", W - 220).slice(0, 1);
      ctx.fillText(ctaLines[0] ?? "저장하고 다시 보세요", 112, H - 271);
      ctx.textBaseline = "alphabetic";
    }
  }
  drawFooter(ctx, mood, data.account);
}

function renderSlide(
  canvas: HTMLCanvasElement,
  mood: Mood,
  slide: CardNewsSlide,
  opts: {
    isCover: boolean;
    isCta: boolean;
    index: number;
    total: number;
    label: string;
    account: string;
    photos: Img[];
    /** 내 가게 브랜드 색 (없으면 무드 기본 포인트 색) */
    brandColor?: string | null;
  },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  brandAccent = opts.brandColor ?? null;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const page = `${String(opts.index + 1).padStart(2, "0")} / ${String(opts.total).padStart(2, "0")}`;
  if (opts.isCover) {
    drawCoverSlide(
      ctx,
      mood,
      {
        label: opts.label,
        title: slide.title,
        subtitle: slide.body,
        account: opts.account,
        photos: opts.photos,
      },
      page,
    );
  } else {
    drawContentSlide(
      ctx,
      mood,
      {
        label: opts.label,
        title: slide.title,
        body: slide.body,
        account: opts.account,
        photos: opts.photos,
      },
      page,
      opts.index,
      opts.isCta,
    );
  }
}

function slugify(s: string): string {
  return (
    s
      .trim()
      .replace(/[^\w가-힣\s-]/g, "")
      .replace(/\s+/g, "-")
      .slice(0, 24) || "cardnews"
  );
}

export default function CardNewsStudio({
  title: initTitle = "",
  subtitle: initSubtitle = "",
  points = [],
  cta: initCta = "",
  label: initLabel = "",
  account: initAccount = "",
  slides: givenSlides,
  className = "",
}: CardNewsStudioProps) {
  const [photos, setPhotos] = useState<string[]>([]);
  const [title, setTitle] = useState(initTitle);
  const [subtitle, setSubtitle] = useState(initSubtitle);
  const [label, setLabel] = useState(initLabel);
  const [cta, setCta] = useState(initCta);
  const [mood, setMood] = useState<Mood>("minimal");
  /** 내 가게 브랜드 색 1클릭 커스텀 (null = 무드 기본 포인트 색) */
  const [brandColor, setBrandColor] = useState<string | null>(null);
  // 비즈니스 DNA(나침반 각도) 추천 무드 1개
  const [recommended, setRecommended] = useState<ReturnType<typeof recommendMoodForAngle> | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const coverRefs = useRef<Record<Mood, HTMLCanvasElement | null>>({
    minimal: null,
    warm: null,
    impact: null,
  });
  const slideRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  const [imgs, setImgs] = useState<Img[]>([]);

  // AI 결과가 바뀌면 제목·부제·CTA 자동 채움
  useEffect(() => {
    Promise.resolve().then(() => {
      if (initTitle) setTitle(initTitle);
      if (initSubtitle) setSubtitle(initSubtitle);
      if (initLabel) setLabel(initLabel);
      if (initCta) setCta(initCta);
    });
  }, [initTitle, initSubtitle, initLabel, initCta]);

  // 저장된 선호 무드 불러오기 · 내 가게 DNA 추천 무드 기본 선택 (수동 변경 가능)
  useEffect(() => {
    Promise.resolve().then(() => {
      const mem = readStoreMemory();
      const compass = readSavedCompass();
      const rec = compass ? recommendMoodForAngle(compass.angle) : null;
      if (rec) setRecommended(rec);
      if (mem.preferredMood) setMood(mem.preferredMood);
      else if (rec) setMood(rec.mood);
      setLoaded(true);
    });
  }, []);

  // 사진 dataURL → HTMLImageElement
  useEffect(() => {
    let alive = true;
    if (photos.length === 0) {
      Promise.resolve().then(() => {
        if (alive) setImgs([]);
      });
      return () => {
        alive = false;
      };
    }
    Promise.all(photos.map((p) => loadImage(p).catch(() => null)))
      .then((list) => {
        if (alive) setImgs(list.filter((x): x is Img => !!x));
      })
      .catch(() => {
        if (alive) setImgs([]);
      });
    return () => {
      alive = false;
    };
  }, [photos]);

  const coverTitle = title.trim() || initTitle || "사진 속 오늘의 한 컷";
  const coverSub = subtitle.trim() || initSubtitle || "표지 제목과 부제를 적으면 바로 바뀌어요.";

  const allSlides: CardNewsSlide[] = useMemo(() => {
    if (givenSlides && givenSlides.length >= 3) {
      return givenSlides.slice(0, 7);
    }
    const pts = points.filter((p) => p.trim()).slice(0, 5);
    const out: CardNewsSlide[] = [{ title: coverTitle, body: coverSub }];
    if (pts.length > 0) {
      pts.forEach((p) => out.push({ title: "포인트", body: p }));
    } else {
      out.push({ title: "핵심 포인트", body: "사진 속 내용을 한 장에 하나씩 담아 보세요." });
    }
    out.push({ title: "지금 행동 1개", body: cta.trim() || initCta || "저장하고 다시 보세요" });
    return out.slice(0, 7);
  }, [givenSlides, points, coverTitle, coverSub, cta, initCta]);

  const drawCovers = useCallback(async () => {
    if (typeof document !== "undefined" && document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
        // 폰트 대기 실패해도 기본 글꼴로 그림
      }
    }
    (Object.keys(PALETTE) as Mood[]).forEach((m) => {
      const cv = coverRefs.current[m];
      if (!cv) return;
      renderSlide(
        cv,
        m,
        { title: coverTitle, body: coverSub },
        {
          isCover: true,
          isCta: false,
          index: 0,
          total: allSlides.length,
          label: label.trim() || initLabel || "오늘의 소식",
          account: initAccount || "우리 가게",
          photos: imgs,
          brandColor,
        },
      );
    });
    allSlides.forEach((slide, i) => {
      const cv = slideRefs.current[i];
      if (!cv) return;
      renderSlide(cv, mood, slide, {
        isCover: i === 0,
        isCta: i === allSlides.length - 1,
        index: i,
        total: allSlides.length,
        label: label.trim() || initLabel || "오늘의 소식",
        account: initAccount || "우리 가게",
        photos: imgs,
        brandColor,
      });
    });
  }, [allSlides, coverTitle, coverSub, imgs, label, initLabel, initAccount, mood, brandColor]);

  useEffect(() => {
    if (!loaded) return;
    void drawCovers();
  }, [loaded, drawCovers]);

  async function addPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setNotice("");
    const room = Math.max(0, 5 - photos.length);
    const picked = Array.from(files).slice(0, room);
    if (picked.length === 0) {
      setNotice("사진은 최대 5장까지 올릴 수 있어요.");
      return;
    }
    setBusy(true);
    try {
      const urls = await Promise.all(picked.map((f) => fileToDataUrl(f, 1600)));
      setPhotos((p) => [...p, ...urls].slice(0, 5));
    } catch {
      setNotice("사진 파일을 열 수 없어요. JPG·PNG·WEBP 사진을 올려 주세요.");
    } finally {
      setBusy(false);
    }
  }

  function chooseMood(m: Mood) {
    setMood(m);
    updateStoreMemory({ preferredMood: m });
    const name = CARD_MOODS.find((x) => x.key === m)?.name ?? "";
    setNotice(`'${name}' 무드를 골랐어요. 내 가게 기억 카드에 저장했고, 아래 전체 슬라이드도 이 무드로 바뀌어요.`);
  }

  function downloadCanvas(cv: HTMLCanvasElement, filename: string) {
    cv.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, "image/png");
  }

  function downloadOne(i: number) {
    const cv = slideRefs.current[i];
    if (!cv) return;
    downloadCanvas(cv, `${slugify(coverTitle)}-${String(i + 1).padStart(2, "0")}.png`);
  }

  async function downloadAll() {
    setNotice(`전체 ${allSlides.length}장 PNG를 저장하는 중이에요…`);
    for (let i = 0; i < allSlides.length; i += 1) {
      downloadOne(i);
      await new Promise((r) => setTimeout(r, 320));
    }
    setNotice(`전체 ${allSlides.length}장 PNG를 저장했어요. 브라우저가 여러 파일 저장을 물어보면 허용해 주세요.`);
  }

  return (
    <section
      aria-label="카드뉴스 업종별 맞춤 디자인 3안"
      className={`rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[18px] leading-snug font-extrabold tracking-[-0.02em]">
          🖼️ 카드뉴스 업종별 맞춤 디자인 3안
        </h2>
        <span className="rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold whitespace-nowrap text-mint-strong">
          사진 1~5장 · 서버 비용 0원 · 1080×1350
        </span>
      </div>
      <p className="mt-1 text-[13px] leading-relaxed text-ink/55">
        가게·후기 사진을 올리고 제목을 넣으면 <b className="text-ink">① 깔끔 미니멀 · ② 웜 감성 · ③ 강한 임팩트</b>{" "}
        업종별 맞춤 디자인 3안을 바로 그려 드려요. 마음에 드는 무드를 누르면 전체 슬라이드(최대 7장)가 같은 무드로
        완성되고 PNG로 저장할 수 있어요.
      </p>
      {recommended && (
        <p className="mt-2 rounded-xl border border-[#F2DFE8] bg-[#FDF2F8] px-3 py-2 text-[12.5px] leading-snug font-semibold text-[#A82A66]">
          🧬 내 가게 DNA 추천 · {recommended.dnaName} →{" "}
          {CARD_MOODS.find((x) => x.key === recommended.mood)?.name} 무드. {recommended.reason}
        </p>
      )}

      {/* 사진 업로드 */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-mint bg-mint-soft px-4 py-2 text-[13.5px] font-semibold text-mint-strong hover:brightness-95">
          <span aria-hidden>📷</span>
          {busy ? "사진 준비 중…" : photos.length ? "사진 더 / 바꾸기" : "사진 1~5장 올리기"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={busy || photos.length >= 5}
            className="sr-only"
            onChange={(e) => {
              void addPhotos(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <span className="text-[12px] font-semibold text-ink/45 tabular-nums">
          {photos.length}/5장
        </span>
        {photos.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setPhotos([]);
              setNotice("");
            }}
            className="h-10 rounded-xl border border-line bg-white px-3 text-[12.5px] font-semibold text-ink/65"
          >
            사진 비우기
          </button>
        )}
      </div>
      {photos.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {photos.map((p, i) => (
            <li key={i} className="relative">
              {/* 방금 고른 사진의 미리보기(data URL)라 next/image 를 쓰지 않습니다. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p}
                alt={`카드뉴스에 쓸 사진 ${i + 1}`}
                className="h-16 w-16 rounded-xl border border-line object-cover"
              />
              <button
                type="button"
                onClick={() => setPhotos((list) => list.filter((_, idx) => idx !== i))}
                aria-label={`사진 ${i + 1} 빼기`}
                className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* 제목 · 부제 · 라벨 · CTA */}
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-bold text-ink/65">표지 제목 (AI 결과 자동 채움)</span>
          <input
            type="text"
            value={title}
            maxLength={40}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예) 출근길 5분이 아까운 분께"
            className="h-11 rounded-xl border border-line bg-white px-3 text-[14px] font-semibold outline-none focus:border-mint"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-bold text-ink/65">부제 1줄</span>
          <input
            type="text"
            value={subtitle}
            maxLength={60}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="예) 딸기 라떼 한 잔에 담은 진짜 딸기"
            className="h-11 rounded-xl border border-line bg-white px-3 text-[14px] font-semibold outline-none focus:border-mint"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-bold text-ink/65">라벨 (왼쪽 위 작은 글씨)</span>
          <input
            type="text"
            value={label}
            maxLength={16}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="예) 오늘의 추천"
            className="h-11 rounded-xl border border-line bg-white px-3 text-[14px] font-semibold outline-none focus:border-mint"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-bold text-ink/65">마지막 장 CTA 1줄</span>
          <input
            type="text"
            value={cta}
            maxLength={40}
            onChange={(e) => setCta(e.target.value)}
            placeholder="예) 저장하고 예약은 DM으로"
            className="h-11 rounded-xl border border-line bg-white px-3 text-[14px] font-semibold outline-none focus:border-mint"
          />
        </label>
      </div>

      {/* 내 가게 브랜드 색 1클릭 커스텀 (2027-01-01 P4) */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-[12.5px] font-bold text-ink">
          <input
            type="color"
            value={brandColor ?? "#e23d8b"}
            onChange={(e) => setBrandColor(e.target.value)}
            aria-label="내 가게 브랜드 색 고르기"
            className="h-5 w-5 cursor-pointer rounded-full border border-black/10 bg-transparent p-0"
          />
          내 가게 브랜드 색
          <span className="font-mono text-[11px] font-semibold text-ink/50">
            {brandColor ?? "무드 기본"}
          </span>
        </label>
        <button
          type="button"
          onClick={() => setBrandColor(null)}
          disabled={brandColor === null}
          className="h-10 rounded-xl border border-line bg-white px-3 text-[12.5px] font-semibold text-ink/65 transition hover:bg-bg disabled:opacity-40"
        >
          ↺ 초기화
        </button>
      </div>

      {/* 업종별 맞춤 디자인 3안 실시간 프리뷰 */}
      <div className="mt-4">
        <p className="text-[13px] font-extrabold text-ink">
          업종별 맞춤 디자인 3안 <span className="font-semibold text-ink/50">· 눌러서 고르세요</span>
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {CARD_MOODS.map((m) => {
            const on = mood === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => chooseMood(m.key)}
                aria-pressed={on}
                aria-label={`표지 무드 ${m.name} 선택`}
                className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-white text-left transition active:scale-[0.99] ${
                  on
                    ? "border-[#E23D8B] ring-2 ring-[#F2A6BE]/60"
                    : "border-line hover:border-[#F2A6BE]"
                }`}
              >
                <span className="relative block w-full bg-[#f3eef1]" style={{ aspectRatio: "1080 / 1350" }}>
                  <canvas
                    ref={(el) => {
                      coverRefs.current[m.key] = el;
                    }}
                    width={W}
                    height={H}
                    className="block h-auto w-full"
                    aria-hidden
                  />
                  {on && (
                    <span className="absolute top-1.5 right-1.5 rounded-full bg-[#E23D8B] px-1.5 py-0.5 text-[9.5px] leading-none font-extrabold text-white">
                      선택
                    </span>
                  )}
                  {recommended?.mood === m.key && (
                    <span className="absolute bottom-1.5 left-1.5 rounded-full bg-navy px-1.5 py-0.5 text-[9px] leading-none font-extrabold whitespace-nowrap text-mint">
                      내 가게 DNA 추천
                    </span>
                  )}
                </span>
                <span className="flex flex-col gap-0.5 px-1.5 py-1.5">
                  <span className="flex items-center gap-1 text-[11.5px] leading-tight font-extrabold whitespace-nowrap text-ink">
                    <i
                      aria-hidden
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-line"
                      style={{ background: m.swatch }}
                    />
                    {m.name}
                  </span>
                  <span className="hidden text-[10.5px] leading-snug text-ink/50 sm:block">
                    {m.desc}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <p role="status" className="mt-3 rounded-xl bg-mint-soft px-3 py-2 text-[12.5px] leading-snug font-semibold text-mint-strong">
          {notice}
        </p>
      )}

      {/* 선택한 무드로 전체 슬라이드 최대 7장 */}
      <div className="mt-4 rounded-2xl border border-[#F2DFE8] bg-[#FDF9FB] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13.5px] font-extrabold text-ink">
            선택한 무드 전체 슬라이드{" "}
            <span className="text-[12px] font-bold text-mint-strong">
              {CARD_MOODS.find((m) => m.key === mood)?.name} · {allSlides.length}장
            </span>
          </p>
          <button
            type="button"
            onClick={() => void downloadAll()}
            className="h-10 rounded-xl bg-navy px-3.5 text-[12.5px] font-bold text-white shadow-sm hover:bg-slate-800"
          >
            전체 {allSlides.length}장 PNG 저장
          </button>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {allSlides.map((s, i) => (
            <div
              key={i}
              className="flex w-[132px] shrink-0 flex-col gap-1.5 sm:w-[160px]"
            >
              <canvas
                ref={(el) => {
                  slideRefs.current[i] = el;
                }}
                width={W}
                height={H}
                aria-label={`카드뉴스 ${i + 1}장 미리보기`}
                className="block h-auto w-full rounded-xl border border-line bg-white"
              />
              <button
                type="button"
                onClick={() => downloadOne(i)}
                className="h-8 rounded-lg border border-line bg-white text-[11.5px] font-bold text-ink/75 hover:bg-bg"
              >
                {i + 1}장 PNG 저장
              </button>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11.5px] leading-snug text-ink/50">
          {givenSlides && givenSlides.length >= 3
            ? "AI가 만든 카드뉴스 7장 구조를 그대로 그렸어요. 문구는 위 [사진→6대 채널] 원고에서 복사해 고칠 수 있어요."
            : "사진 1장과 제목을 넣으면 표지가 완성돼요. 6대 채널 원고를 먼저 만들면 카드뉴스 7장 문구가 자동으로 채워져요."}
        </p>
      </div>
    </section>
  );
}
