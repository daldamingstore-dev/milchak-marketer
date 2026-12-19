// 사진 1장 → 카드뉴스(4:5)·블로그 이미지(4:3) 4장 세트를 브라우저 Canvas 로 그립니다.
// 서버·AI 호출 없이 100% 무료, 글자는 우리가 적은 문구를 그대로 그려 한글 오타가 없습니다.
// 템플릿 4종은 색만 다른 게 아니라 사진 위치·비율·타이포 배치가 각각 다릅니다.

export type CardTemplateKey = "editorial" | "magazine" | "dark" | "frame";
export type CardRatioKey = "story" | "blog";

export interface CardSetContent {
  /** 왼쪽 위 작은 라벨 */
  label: string;
  /** 메인 제목(표지 후킹) */
  title: string;
  /** 본문 요약 */
  summary: string;
  /** 핵심 포인트 3줄 */
  points: string[];
  /** 하단 CTA */
  cta: string;
  /** 계정명·가게명 */
  account: string;
}

export interface CardTemplateSpec {
  key: CardTemplateKey;
  label: string;
  desc: string;
  swatch: [string, string, string];
}

export const CARD_TEMPLATES: CardTemplateSpec[] = [
  {
    key: "editorial",
    label: "에디토리얼 화이트",
    desc: "웜 아이보리 바탕 · 딥 플럼 타이포 · 로즈 포인트 · 상단 라운드 사진",
    swatch: ["#FAF6F0", "#3D1F3A", "#E2607E"],
  },
  {
    key: "magazine",
    label: "매거진 풀블리드",
    desc: "사진 전체 배경 · 하단 어두운 그라데이션 위 굵은 흰 제목",
    swatch: ["#111827", "#FFD166", "#FFFFFF"],
  },
  {
    key: "dark",
    label: "다크 임팩트",
    desc: "딥 차콜·블랙 바탕 · 골드·로즈 라인 · 카드형 분할 사진",
    swatch: ["#111114", "#D9B26A", "#F43F5E"],
  },
  {
    key: "frame",
    label: "감성 프레임",
    desc: "세이지·크림 톤 · 아치형·폴라로이드 사진 프레임",
    swatch: ["#ECEFE1", "#5F6F4E", "#DDA58B"],
  },
];

export const CARD_RATIOS: Record<
  CardRatioKey,
  { key: CardRatioKey; label: string; width: number; height: number; note: string }
> = {
  story: {
    key: "story",
    label: "인스타 4:5 카드뉴스",
    width: 1080,
    height: 1350,
    note: "1080×1350 · 4장 세트",
  },
  blog: {
    key: "blog",
    label: "블로그 4:3 이미지",
    width: 1200,
    height: 900,
    note: "1200×900 · 본문 삽입용 4장 세트",
  },
};

export const CARD_ROLES = ["표지", "포인트 1", "포인트 2·3", "안내·CTA"];

const FONT = `"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Nanum Gothic", system-ui, sans-serif`;

export function emptyCardContent(account = ""): CardSetContent {
  return {
    label: "오늘의 소식",
    title: "",
    summary: "",
    points: ["", "", ""],
    cta: "",
    account,
  };
}

// ── 공통 그리기 도우미 ─────────────────────────────────────────────

const textOf = (v: unknown) => (typeof v === "string" ? v : "");

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    const tokens = para.match(/[A-Za-z0-9#@%&.,'’!?()+\-~]+|\s+|./gu) ?? [];
    for (const t of tokens) {
      const next = line + t;
      if (ctx.measureText(next).width > maxWidth && line.trim()) {
        out.push(line.trimEnd());
        line = t.trimStart();
      } else {
        line = next;
      }
    }
    if (line.trim()) out.push(line.trim());
  }
  return out;
}

function clampLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines = wrapLines(ctx, text, maxWidth);
  if (lines.length <= maxLines) return lines;
  const cut = lines.slice(0, maxLines);
  let last = cut[maxLines - 1];
  while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
    last = last.slice(0, -1);
  }
  cut[maxLines - 1] = `${last.trimEnd()}…`;
  return cut;
}

interface FitOpts {
  maxWidth: number;
  maxLines: number;
  weight: number | string;
  maxSize: number;
  minSize: number;
  lineHeight?: number;
  maxHeight?: number;
}

interface FitResult {
  size: number;
  lines: string[];
  lh: number;
  height: number;
}

function fitText(
  ctx: CanvasRenderingContext2D,
  raw: string,
  o: FitOpts,
): FitResult {
  const text = textOf(raw).trim();
  const maxSize = Math.max(o.minSize, Math.round(o.maxSize));
  const minSize = Math.max(8, Math.round(o.minSize));
  const lhMul = o.lineHeight ?? 1.28;
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = `${o.weight} ${size}px ${FONT}`;
    const lines = text ? clampLines(ctx, text, o.maxWidth, o.maxLines) : [];
    const lh = size * lhMul;
    const height = lines.length * lh;
    if (!o.maxHeight || height <= o.maxHeight || size - 2 < minSize) {
      return { size, lines, lh, height };
    }
  }
  return { size: minSize, lines: [], lh: minSize * lhMul, height: 0 };
}

function drawFit(
  ctx: CanvasRenderingContext2D,
  raw: string,
  o: FitOpts & {
    x: number;
    y: number;
    color: string;
    align?: CanvasTextAlign;
  },
): number {
  const f = fitText(ctx, raw, o);
  ctx.font = `${o.weight} ${f.size}px ${FONT}`;
  ctx.fillStyle = o.color;
  ctx.textAlign = o.align ?? "left";
  ctx.textBaseline = "top";
  for (let i = 0; i < f.lines.length; i += 1) {
    ctx.fillText(f.lines[i], o.x, o.y + i * f.lh);
  }
  ctx.textAlign = "left";
  return f.height;
}

/** 현재 글꼴 기준으로 한 줄에 맞게 줄임(…) */
function clipLine(
  ctx: CanvasRenderingContext2D,
  raw: string,
  maxWidth: number,
): string {
  let t = textOf(raw).replace(/\s+/g, " ").trim();
  if (ctx.measureText(t).width <= maxWidth) return t;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) {
    t = t.slice(0, -1);
  }
  return `${t.trimEnd()}…`;
}

/** 사진을 칸에 꽉 차게(가운데 기준 자름, zoom·anchor 조절 가능) */
function coverFit(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource & { width: number; height: number },
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { zoom?: number; ax?: number; ay?: number } = {},
) {
  const iw = img.width || 1;
  const ih = img.height || 1;
  const zoom = opts.zoom ?? 1;
  const scale = Math.max(w / iw, h / ih) * zoom;
  const sw = Math.min(iw, w / scale);
  const sh = Math.min(ih, h / scale);
  const ax = opts.ax ?? 0.5;
  const ay = opts.ay ?? 0.5;
  const sx = Math.min(iw - sw, Math.max(0, (iw - sw) * ax));
  const sy = Math.min(ih - sh, Math.max(0, (ih - sh) * ay));
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function placeholder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: string,
  fg: string,
) {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  const r = Math.min(w, h) * 0.14;
  ctx.fillStyle = fg;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(x + w * 0.78, y + h * 0.28, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + w * 0.34, y + h * 0.55);
  ctx.lineTo(x + w * 0.6, y + h * 0.82);
  ctx.lineTo(x + w * 0.78, y + h * 0.62);
  ctx.lineTo(x + w, y + h * 0.86);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.font = `600 ${Math.max(16, Math.round(Math.min(w, h) * 0.06))}px ${FONT}`;
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("사진을 올리면 여기에 들어와요", x + w / 2, y + h / 2);
  ctx.restore();
}

type Photo = (HTMLImageElement & { width: number; height: number }) | null;

function roundedPhoto(
  ctx: CanvasRenderingContext2D,
  photo: Photo,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  phBg: string,
  phFg: string,
  opts: { zoom?: number; ay?: number } = {},
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  if (photo) coverFit(ctx, photo, x, y, w, h, opts);
  else placeholder(ctx, x, y, w, h, phBg, phFg);
  ctx.restore();
}

function framedPhoto(
  ctx: CanvasRenderingContext2D,
  photo: Photo,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  stroke: string,
  strokeW: number,
  phBg: string,
  phFg: string,
  opts: { zoom?: number; ay?: number } = {},
) {
  roundedPhoto(ctx, photo, x, y, w, h, radius, phBg, phFg, opts);
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = strokeW;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.stroke();
  ctx.restore();
}

function archPhoto(
  ctx: CanvasRenderingContext2D,
  photo: Photo,
  x: number,
  y: number,
  w: number,
  h: number,
  phBg: string,
  phFg: string,
  opts: { zoom?: number; ay?: number } = {},
) {
  const r = w / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, 0, false);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.clip();
  if (photo) coverFit(ctx, photo, x, y, w, h, opts);
  else placeholder(ctx, x, y, w, h, phBg, phFg);
  ctx.restore();
}

function pill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  o: {
    size: number;
    bg: string;
    color: string;
    padX?: number;
    padY?: number;
    weight?: number | string;
    border?: string;
    align?: "left" | "center";
    maxWidth?: number;
  },
): number {
  const t = textOf(text).trim();
  if (!t) return 0;
  const padX = o.padX ?? o.size * 0.85;
  const padY = o.padY ?? o.size * 0.5;
  ctx.save();
  ctx.font = `${o.weight ?? 700} ${o.size}px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const label = clipLine(ctx, t, o.maxWidth ?? 9999);
  const tw = ctx.measureText(label).width;
  const w = tw + padX * 2;
  const h = o.size + padY * 2;
  const bx = o.align === "center" ? x - w / 2 : x;
  ctx.beginPath();
  ctx.roundRect(bx, y, w, h, h / 2);
  ctx.fillStyle = o.bg;
  ctx.fill();
  if (o.border) {
    ctx.strokeStyle = o.border;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = o.color;
  ctx.fillText(label, bx + padX, y + h / 2 + 1);
  ctx.restore();
  return w;
}

function pageMark(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  right: boolean,
  color: string,
  size: number,
) {
  ctx.save();
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = right ? "right" : "left";
  ctx.textBaseline = "top";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function footerLR(
  ctx: CanvasRenderingContext2D,
  W: number,
  pad: number,
  y: number,
  s: number,
  left: string,
  right: string,
  leftColor: string,
  rightColor: string,
) {
  ctx.save();
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.font = `800 ${Math.round(25 * s)}px ${FONT}`;
  ctx.fillStyle = leftColor;
  ctx.fillText(clipLine(ctx, left, W * 0.42), pad, y);
  if (right.trim()) {
    ctx.textAlign = "right";
    ctx.font = `600 ${Math.round(19 * s)}px ${FONT}`;
    ctx.fillStyle = rightColor;
    ctx.fillText(clipLine(ctx, right, W * 0.5), W - pad, y + 5 * s);
  }
  ctx.restore();
}

// ── ① 에디토리얼 화이트 ─────────────────────────────────────────────
// 웜 아이보리 + 딥 플럼 타이포 + 로즈 핑크 포인트 + 상단 라운드 사진

const ED = {
  bg: "#FAF6F0",
  ink: "#3D1F3A",
  sub: "#6B4C66",
  accent: "#E2607E",
  soft: "#F6DCE3",
  line: "#E6D5CD",
  phBg: "#EFE4DC",
};

function editorialFooter(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  pad: number,
  s: number,
  c: CardSetContent,
) {
  footerLR(ctx, W, pad, H - pad * 0.78, s, c.account, c.cta, ED.ink, ED.sub);
}

function drawEditorial(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  o: { index: number; content: CardSetContent; photo: Photo },
) {
  const s = Math.min(W, H) / 1000;
  const pad = W * 0.075;
  const cw = W - pad * 2;
  const c = o.content;
  const pts = [0, 1, 2].map((i) => c.points[i] ?? "");

  ctx.fillStyle = ED.bg;
  ctx.fillRect(0, 0, W, H);

  if (o.index === 0) {
    // 상단 라운드 사진 + 아래 타이포
    const land = W > H;
    const ph = H * (land ? 0.4 : 0.455);
    roundedPhoto(ctx, o.photo, pad, pad, cw, ph, 42 * s, ED.phBg, ED.sub);
    pill(ctx, c.label, pad + 20 * s, pad + 20 * s, {
      size: 19 * s,
      bg: "rgba(255,255,255,0.94)",
      color: ED.accent,
      maxWidth: cw * 0.5,
    });
    pageMark(ctx, "1 / 4", W - pad - 22 * s, pad + 30 * s, true, "rgba(255,255,255,0.95)", 19 * s);

    let y = pad + ph + (land ? 26 : 34) * s;
    const titleH = drawFit(ctx, c.title || c.account, {
      x: pad,
      y,
      maxWidth: cw,
      maxLines: land ? 2 : 3,
      weight: 800,
      maxSize: (land ? 64 : 76) * s,
      minSize: 42 * s,
      lineHeight: 1.2,
      maxHeight: H * (land ? 0.2 : 0.24),
      color: ED.ink,
    });
    y += titleH + (land ? 14 : 20) * s;
    ctx.fillStyle = ED.accent;
    ctx.fillRect(pad, y, 92 * s, 8 * s);
    y += (land ? 20 : 26) * s;
    drawFit(ctx, c.summary, {
      x: pad,
      y,
      maxWidth: cw,
      maxLines: land ? 2 : 3,
      weight: 500,
      maxSize: 30 * s,
      minSize: 22 * s,
      lineHeight: 1.45,
      maxHeight: H - y - pad * (land ? 1.35 : 1.7),
      color: ED.sub,
    });
    editorialFooter(ctx, W, H, pad, s, c);
    return;
  }

  if (o.index === 1) {
    // 위: 라벨 + 큰 01 + 포인트 제목 / 아래: 라운드 사진
    ctx.font = `700 ${Math.round(21 * s)}px ${FONT}`;
    ctx.fillStyle = ED.accent;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(clipLine(ctx, c.label, cw * 0.5), pad, pad * 0.85);
    pageMark(ctx, "2 / 4", W - pad, pad * 0.85, true, ED.sub, 19 * s);
    ctx.save();
    ctx.font = `800 ${Math.round(104 * s)}px ${FONT}`;
    ctx.fillStyle = ED.soft;
    ctx.textAlign = "right";
    ctx.fillText("01", W - pad, pad * 1.35);
    ctx.restore();

    let y = pad * 1.9;
    const th = drawFit(ctx, pts[0] || c.title, {
      x: pad,
      y,
      maxWidth: cw * 0.78,
      maxLines: 3,
      weight: 800,
      maxSize: 58 * s,
      minSize: 36 * s,
      lineHeight: 1.24,
      maxHeight: H * 0.2,
      color: ED.ink,
    });
    y += th + 16 * s;
    const sh = drawFit(ctx, c.summary, {
      x: pad,
      y,
      maxWidth: cw,
      maxLines: 2,
      weight: 500,
      maxSize: 28 * s,
      minSize: 21 * s,
      lineHeight: 1.42,
      maxHeight: H * 0.1,
      color: ED.sub,
    });
    y += sh + 26 * s;
    const photoTop = Math.max(y, H * 0.5);
    const photoBottom = H - pad - 54 * s;
    roundedPhoto(
      ctx,
      o.photo,
      pad,
      photoTop,
      cw,
      Math.max(120 * s, photoBottom - photoTop),
      36 * s,
      ED.phBg,
      ED.sub,
      { zoom: 1.04, ay: 0.42 },
    );
    editorialFooter(ctx, W, H, pad, s, c);
    return;
  }

  if (o.index === 2) {
    // 체크리스트 3줄 + 아래 짧은 사진 띠
    ctx.font = `700 ${Math.round(21 * s)}px ${FONT}`;
    ctx.fillStyle = ED.accent;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(clipLine(ctx, c.label, cw * 0.5), pad, pad * 0.85);
    pageMark(ctx, "3 / 4", W - pad, pad * 0.85, true, ED.sub, 19 * s);
    ctx.font = `800 ${Math.round(46 * s)}px ${FONT}`;
    ctx.fillStyle = ED.ink;
    ctx.fillText("핵심 포인트", pad, pad * 1.55);
    ctx.fillStyle = ED.accent;
    ctx.fillRect(pad, pad * 1.55 + 58 * s, 64 * s, 7 * s);

    const stripTop = H * 0.71;
    const listTop = pad * 1.55 + 92 * s;
    const rowH = Math.max(84 * s, (stripTop - 30 * s - listTop) / 3);
    const textMax = Math.min(rowH - 14 * s, 92 * s);
    for (let i = 0; i < 3; i += 1) {
      const ry = listTop + i * rowH;
      ctx.fillStyle = ED.soft;
      ctx.beginPath();
      ctx.arc(pad + 22 * s, ry + 24 * s, 22 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `800 ${Math.round(21 * s)}px ${FONT}`;
      ctx.fillStyle = ED.accent;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), pad + 22 * s, ry + 25 * s);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      drawFit(ctx, pts[i] || c.summary, {
        x: pad + 60 * s,
        y: ry + 4 * s,
        maxWidth: cw - 60 * s,
        maxLines: 2,
        weight: 700,
        maxSize: 33 * s,
        minSize: 23 * s,
        lineHeight: 1.3,
        maxHeight: textMax,
        color: ED.ink,
      });
      if (i < 2) {
        ctx.fillStyle = ED.line;
        ctx.fillRect(pad, ry + rowH - 8 * s, cw, 2 * s);
      }
    }
    const stripBottom = H - pad - 54 * s;
    roundedPhoto(
      ctx,
      o.photo,
      pad,
      stripTop,
      cw,
      Math.max(90 * s, stripBottom - stripTop),
      30 * s,
      ED.phBg,
      ED.sub,
      { zoom: 1.06, ay: 0.6 },
    );
    editorialFooter(ctx, W, H, pad, s, c);
    return;
  }

  // index 3: 마무리 CTA 카드
  const ph = H * 0.29;
  roundedPhoto(ctx, o.photo, pad, pad, cw, ph, 36 * s, ED.phBg, ED.sub, {
    zoom: 1.04,
    ay: 0.5,
  });
  pill(ctx, c.label, pad + 20 * s, pad + 20 * s, {
    size: 19 * s,
    bg: "rgba(255,255,255,0.94)",
    color: ED.accent,
    maxWidth: cw * 0.5,
  });
  pageMark(ctx, "4 / 4", W - pad - 22 * s, pad + 30 * s, true, "rgba(255,255,255,0.95)", 19 * s);

  let y = pad + ph + 40 * s;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const nameH = drawFit(ctx, c.account || "우리 가게", {
    x: W / 2,
    y,
    align: "center",
    maxWidth: cw,
    maxLines: 1,
    weight: 800,
    maxSize: 56 * s,
    minSize: 32 * s,
    lineHeight: 1.2,
    color: ED.ink,
  });
  y += nameH + 16 * s;
  ctx.fillStyle = ED.accent;
  ctx.fillRect(W / 2 - 36 * s, y, 72 * s, 7 * s);
  y += 26 * s;
  const sumH = drawFit(ctx, c.summary, {
    x: W / 2,
    y,
    align: "center",
    maxWidth: cw,
    maxLines: 3,
    weight: 500,
    maxSize: 27 * s,
    minSize: 21 * s,
    lineHeight: 1.45,
    maxHeight: H * 0.15,
    color: ED.sub,
  });
  y += sumH + 34 * s;
  // CTA 박스
  const ctaText = c.cta || "예약·문의는 DM·프로필 링크로";
  const boxW = Math.min(cw - 30 * s, Math.max(W * 0.56, 420 * s));
  const boxX = (W - boxW) / 2;
  const boxH = 112 * s;
  ctx.fillStyle = ED.accent;
  ctx.beginPath();
  ctx.roundRect(boxX, y, boxW, boxH, 28 * s);
  ctx.fill();
  drawFit(ctx, ctaText, {
    x: W / 2,
    y: y + 20 * s,
    align: "center",
    maxWidth: boxW - 56 * s,
    maxLines: 2,
    weight: 700,
    maxSize: 30 * s,
    minSize: 20 * s,
    lineHeight: 1.3,
    maxHeight: boxH - 36 * s,
    color: "#FFFFFF",
  });
  y += boxH + 26 * s;
  drawFit(ctx, "저장해 두고 편하게 찾아 주세요", {
    x: W / 2,
    y,
    align: "center",
    maxWidth: cw,
    maxLines: 1,
    weight: 500,
    maxSize: 21 * s,
    minSize: 16 * s,
    color: "#9A7B92",
  });
}

// ── ② 매거진 풀블리드 ───────────────────────────────────────────────
// 사진 전체 배경 + 하단 다크 그라데이션 + 굵은 흰 제목

const MG = { accent: "#FFD166", white: "#FFFFFF", dim: "rgba(255,255,255,0.86)" };

function magazineBackground(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  o: { index: number; photo: Photo },
) {
  if (o.photo) {
    coverFit(ctx, o.photo, 0, 0, W, H, {
      zoom: 1 + o.index * 0.035,
      ay: o.index === 2 ? 0.35 : o.index === 1 ? 0.65 : 0.5,
    });
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#334155");
    g.addColorStop(1, "#0b1220");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  const shade =
    o.index === 0 ? 0.16 : o.index === 1 ? 0.38 : o.index === 2 ? 0.6 : 0.44;
  ctx.fillStyle = `rgba(8, 12, 20, ${shade})`;
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, H * 0.3, 0, H);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.55, "rgba(0,0,0,0.7)");
  g.addColorStop(1, "rgba(0,0,0,0.94)");
  ctx.fillStyle = g;
  ctx.fillRect(0, H * 0.3, W, H * 0.7);
}

function magazineTop(
  ctx: CanvasRenderingContext2D,
  W: number,
  pad: number,
  s: number,
  index: number,
  label: string,
) {
  pill(ctx, label, pad, pad * 0.9, {
    size: 19 * s,
    bg: "rgba(255,255,255,0.16)",
    color: MG.white,
    border: "rgba(255,255,255,0.5)",
    maxWidth: W * 0.5,
  });
  pageMark(ctx, `${index + 1} / 4`, W - pad, pad * 0.9 + 8 * s, true, MG.dim, 19 * s);
}

function drawMagazine(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  o: { index: number; content: CardSetContent; photo: Photo },
) {
  const s = Math.min(W, H) / 1000;
  const pad = W * 0.07;
  const cw = W - pad * 2;
  const c = o.content;
  const pts = [0, 1, 2].map((i) => c.points[i] ?? "");
  magazineBackground(ctx, W, H, o);
  magazineTop(ctx, W, pad, s, o.index, c.label);

  if (o.index === 0) {
    const footerY = H - pad - 30 * s;
    const sumFit = fitText(ctx, c.summary, {
      maxWidth: cw - 20 * s,
      maxLines: 2,
      weight: 500,
      maxSize: 30 * s,
      minSize: 22 * s,
      lineHeight: 1.4,
      maxHeight: H * 0.1,
    });
    const titleFit = fitText(ctx, c.title || c.account, {
      maxWidth: cw,
      maxLines: 3,
      weight: 900,
      maxSize: 98 * s,
      minSize: 52 * s,
      lineHeight: 1.14,
      maxHeight: H * 0.32,
    });
    const sumTop = footerY - 34 * s - sumFit.height;
    const titleTop = Math.max(pad * 2.4, sumTop - 22 * s - titleFit.height);
    ctx.fillStyle = MG.accent;
    ctx.fillRect(pad, titleTop - 28 * s, 90 * s, 8 * s);
    drawFit(ctx, c.title || c.account, {
      x: pad,
      y: titleTop,
      maxWidth: cw,
      maxLines: 3,
      weight: 900,
      maxSize: 98 * s,
      minSize: 52 * s,
      lineHeight: 1.14,
      maxHeight: H * 0.32,
      color: MG.white,
    });
    drawFit(ctx, c.summary, {
      x: pad,
      y: sumTop,
      maxWidth: cw - 20 * s,
      maxLines: 2,
      weight: 500,
      maxSize: 30 * s,
      minSize: 22 * s,
      lineHeight: 1.4,
      maxHeight: H * 0.1,
      color: MG.dim,
    });
    footerLR(ctx, W, pad, footerY, s, c.account, c.cta, MG.white, MG.dim);
    return;
  }

  if (o.index === 1) {
    ctx.save();
    ctx.font = `900 ${Math.round(150 * s)}px ${FONT}`;
    ctx.fillStyle = MG.accent;
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText("01", W - pad, H * 0.14);
    ctx.restore();

    const footerY = H - pad - 30 * s;
    const sumFit = fitText(ctx, c.summary, {
      maxWidth: cw,
      maxLines: 2,
      weight: 500,
      maxSize: 29 * s,
      minSize: 21 * s,
      lineHeight: 1.42,
      maxHeight: H * 0.09,
    });
    const titleFit = fitText(ctx, pts[0] || c.title, {
      maxWidth: cw,
      maxLines: 3,
      weight: 900,
      maxSize: 68 * s,
      minSize: 40 * s,
      lineHeight: 1.2,
      maxHeight: H * 0.28,
    });
    const sumTop = footerY - 34 * s - sumFit.height;
    const titleTop = sumTop - 20 * s - titleFit.height;
    ctx.fillStyle = MG.accent;
    ctx.fillRect(pad, titleTop - 26 * s, 72 * s, 7 * s);
    drawFit(ctx, pts[0] || c.title, {
      x: pad,
      y: titleTop,
      maxWidth: cw,
      maxLines: 3,
      weight: 900,
      maxSize: 68 * s,
      minSize: 40 * s,
      lineHeight: 1.2,
      maxHeight: H * 0.28,
      color: MG.white,
    });
    drawFit(ctx, c.summary, {
      x: pad,
      y: sumTop,
      maxWidth: cw,
      maxLines: 2,
      weight: 500,
      maxSize: 29 * s,
      minSize: 21 * s,
      lineHeight: 1.42,
      maxHeight: H * 0.09,
      color: MG.dim,
    });
    footerLR(ctx, W, pad, footerY, s, c.account, c.cta, MG.white, MG.dim);
    return;
  }

  if (o.index === 2) {
    const baseY = H - pad - 40 * s;
    ctx.font = `900 ${Math.round(56 * s)}px ${FONT}`;
    ctx.fillStyle = MG.white;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("핵심 포인트", pad, H * 0.2);
    ctx.fillStyle = MG.accent;
    ctx.fillRect(pad, H * 0.2 + 68 * s, 72 * s, 7 * s);

    const listTop = H * 0.2 + 104 * s;
    const rowH = Math.min(150 * s, (baseY - 30 * s - listTop) / 3);
    for (let i = 0; i < 3; i += 1) {
      const ry = listTop + i * rowH;
      // 골드 체크 동그라미
      ctx.fillStyle = MG.accent;
      ctx.beginPath();
      ctx.arc(pad + 24 * s, ry + 28 * s, 24 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `900 ${Math.round(24 * s)}px ${FONT}`;
      ctx.fillStyle = "#111827";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✓", pad + 24 * s, ry + 29 * s);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      drawFit(ctx, pts[i] || c.summary, {
        x: pad + 66 * s,
        y: ry + 4 * s,
        maxWidth: cw - 66 * s,
        maxLines: 2,
        weight: 700,
        maxSize: 38 * s,
        minSize: 25 * s,
        lineHeight: 1.28,
        maxHeight: rowH - 16 * s,
        color: MG.white,
      });
    }
    footerLR(ctx, W, pad, baseY, s, c.account, c.cta, MG.white, MG.dim);
    return;
  }

  // index 3: CTA 중앙
  const ctaText = c.cta || "예약·문의는 DM·프로필 링크로";
  const nameH = drawFit(ctx, c.account || "우리 가게", {
    x: W / 2,
    y: H * 0.42,
    align: "center",
    maxWidth: cw,
    maxLines: 2,
    weight: 900,
    maxSize: 76 * s,
    minSize: 42 * s,
    lineHeight: 1.16,
    maxHeight: H * 0.2,
    color: MG.white,
  });
  let y = H * 0.42 + nameH + 18 * s;
  const sumH = drawFit(ctx, c.summary, {
    x: W / 2,
    y,
    align: "center",
    maxWidth: cw - 40 * s,
    maxLines: 2,
    weight: 500,
    maxSize: 30 * s,
    minSize: 21 * s,
    lineHeight: 1.42,
    maxHeight: H * 0.12,
    color: MG.dim,
  });
  y += sumH + 36 * s;
  const f = fitText(ctx, ctaText, {
    maxWidth: cw - 120 * s,
    maxLines: 2,
    weight: 800,
    maxSize: 32 * s,
    minSize: 21 * s,
    lineHeight: 1.3,
  });
  const boxW = Math.min(cw - 30 * s, Math.max(W * 0.58, 440 * s));
  const boxH = Math.max(108 * s, f.height + 56 * s);
  const boxX = (W - boxW) / 2;
  ctx.fillStyle = MG.accent;
  ctx.beginPath();
  ctx.roundRect(boxX, y, boxW, boxH, 999);
  ctx.fill();
  drawFit(ctx, ctaText, {
    x: W / 2,
    y: y + 27 * s,
    align: "center",
    maxWidth: cw - 120 * s,
    maxLines: 2,
    weight: 800,
    maxSize: 32 * s,
    minSize: 21 * s,
    lineHeight: 1.3,
    color: "#111827",
  });
  ctx.save();
  ctx.font = `600 ${Math.round(20 * s)}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillStyle = MG.dim;
  ctx.textBaseline = "top";
  ctx.fillText("저장해 두고 들러 주세요", W / 2, y + boxH + 26 * s);
  ctx.restore();
}

// ── ③ 다크 임팩트 ───────────────────────────────────────────────────
// 딥 차콜/블랙 바탕 + 골드·로즈 라인 + 카드형 분할 사진

const DK = {
  bg: "#111114",
  panel: "#1C1C22",
  white: "#F8FAFC",
  dim: "#B6B6C2",
  gold: "#D9B26A",
  rose: "#F43F5E",
  line: "rgba(217,178,106,0.28)",
  phBg: "#24242C",
};

function darkFrame(ctx: CanvasRenderingContext2D, W: number, H: number, s: number) {
  const m = W * 0.028;
  ctx.save();
  ctx.strokeStyle = DK.line;
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);
  ctx.fillStyle = DK.rose;
  ctx.fillRect(m, m, 96 * s, 7 * s);
  ctx.restore();
}

function drawDark(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  o: { index: number; content: CardSetContent; photo: Photo },
) {
  const s = Math.min(W, H) / 1000;
  const pad = W * 0.075;
  const cw = W - pad * 2;
  const c = o.content;
  const pts = [0, 1, 2].map((i) => c.points[i] ?? "");
  ctx.fillStyle = DK.bg;
  ctx.fillRect(0, 0, W, H);
  darkFrame(ctx, W, H, s);

  if (o.index === 0) {
    // 오른쪽 절반 분할 사진 + 왼쪽 타이포
    const px = W * 0.53;
    const py = pad * 1.7;
    const pw = W - pad * 0.8 - px;
    const ph = H * 0.64;
    framedPhoto(ctx, o.photo, px, py, pw, ph, 26 * s, DK.gold, 3 * s, DK.phBg, DK.dim, {
      zoom: 1.03,
    });
    // 사진 아래 로즈 라인
    ctx.fillStyle = DK.rose;
    ctx.fillRect(px, py + ph + 18 * s, 64 * s, 6 * s);
    pageMark(ctx, "1 / 4", W - pad, pad * 0.9, true, DK.gold, 19 * s);

    let y = pad * 1.75;
    ctx.font = `700 ${Math.round(20 * s)}px ${FONT}`;
    ctx.fillStyle = DK.gold;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(clipLine(ctx, c.label, W * 0.38), pad, y);
    ctx.fillStyle = DK.rose;
    ctx.fillRect(pad, y + 32 * s, 48 * s, 5 * s);
    y += 58 * s;
    const titleH = drawFit(ctx, c.title || c.account, {
      x: pad,
      y,
      maxWidth: W * 0.41,
      maxLines: 4,
      weight: 900,
      maxSize: 68 * s,
      minSize: 38 * s,
      lineHeight: 1.16,
      maxHeight: H * 0.38,
      color: DK.white,
    });
    y += titleH + 22 * s;
    drawFit(ctx, c.summary, {
      x: pad,
      y,
      maxWidth: W * 0.4,
      maxLines: 3,
      weight: 500,
      maxSize: 26 * s,
      minSize: 19 * s,
      lineHeight: 1.46,
      maxHeight: H * 0.16,
      color: DK.dim,
    });
    footerLR(ctx, W, pad, H - pad * 0.85, s, c.account, c.cta, DK.gold, DK.dim);
    return;
  }

  if (o.index === 1) {
    const land = W > H;
    const pw = W * 0.44;
    const ph = H * (land ? 0.33 : 0.4);
    framedPhoto(ctx, o.photo, pad, pad * 1.75, pw, ph, 22 * s, DK.gold, 3 * s, DK.phBg, DK.dim, {
      zoom: 1.05,
      ay: 0.42,
    });
    ctx.fillStyle = DK.rose;
    ctx.fillRect(pad, pad * 1.75 + ph + 16 * s, 56 * s, 6 * s);
    pageMark(ctx, "2 / 4", W - pad, pad * 0.9, true, DK.gold, 19 * s);

    ctx.save();
    ctx.font = `900 ${Math.round((land ? 104 : 128) * s)}px ${FONT}`;
    ctx.fillStyle = DK.gold;
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText("01", W - pad, pad * 1.3);
    ctx.restore();
    let y = pad * 1.75 + ph + 50 * s;
    ctx.font = `700 ${Math.round(20 * s)}px ${FONT}`;
    ctx.fillStyle = DK.gold;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(clipLine(ctx, c.label, cw * 0.6), pad, y - 22 * s);
    const th = drawFit(ctx, pts[0] || c.title, {
      x: pad,
      y,
      maxWidth: cw,
      maxLines: 2,
      weight: 900,
      maxSize: 52 * s,
      minSize: 32 * s,
      lineHeight: 1.22,
      maxHeight: H * (land ? 0.16 : 0.2),
      color: DK.white,
    });
    y += th + 14 * s;
    drawFit(ctx, c.summary, {
      x: pad,
      y,
      maxWidth: cw,
      maxLines: 2,
      weight: 500,
      maxSize: 26 * s,
      minSize: 19 * s,
      lineHeight: 1.45,
      maxHeight: H * (land ? 0.09 : 0.11),
      color: DK.dim,
    });
    footerLR(ctx, W, pad, H - pad * 0.85, s, c.account, c.cta, DK.gold, DK.dim);
    return;
  }

  if (o.index === 2) {
    pageMark(ctx, "3 / 4", W - pad, pad * 0.9, true, DK.gold, 19 * s);
    ctx.font = `700 ${Math.round(20 * s)}px ${FONT}`;
    ctx.fillStyle = DK.gold;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(clipLine(ctx, c.label, cw * 0.5), pad, pad * 1.4);
    ctx.font = `900 ${Math.round(52 * s)}px ${FONT}`;
    ctx.fillStyle = DK.white;
    ctx.fillText("핵심 포인트", pad, pad * 1.4 + 40 * s);
    ctx.fillStyle = DK.rose;
    ctx.fillRect(pad, pad * 1.4 + 106 * s, 64 * s, 6 * s);

    const thumb = W * 0.25;
    const listTop = pad * 1.4 + 142 * s;
    const listW = cw - thumb - 34 * s;
    const rowH = Math.min(156 * s, Math.max(92 * s, (H - pad * 1.7 - 60 * s - listTop) / 3));
    for (let i = 0; i < 3; i += 1) {
      const ry = listTop + i * rowH;
      const boxH = rowH - 14 * s;
      ctx.fillStyle = DK.panel;
      ctx.beginPath();
      ctx.roundRect(pad, ry, listW, boxH, 16 * s);
      ctx.fill();
      ctx.fillStyle = DK.gold;
      ctx.fillRect(pad, ry, 5 * s, boxH);
      const f = fitText(ctx, pts[i] || c.summary, {
        maxWidth: listW - 86 * s,
        maxLines: 2,
        weight: 600,
        maxSize: 29 * s,
        minSize: 20 * s,
        lineHeight: 1.3,
        maxHeight: boxH - 26 * s,
      });
      const textY = ry + Math.max(14 * s, (boxH - f.height) / 2);
      ctx.font = `800 ${Math.round(24 * s)}px ${FONT}`;
      ctx.fillStyle = DK.gold;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(String(i + 1).padStart(2, "0"), pad + 20 * s, textY + 2 * s);
      drawFit(ctx, pts[i] || c.summary, {
        x: pad + 66 * s,
        y: textY,
        maxWidth: listW - 86 * s,
        maxLines: 2,
        weight: 600,
        maxSize: 29 * s,
        minSize: 20 * s,
        lineHeight: 1.3,
        maxHeight: boxH - 26 * s,
        color: DK.white,
      });
    }
    const tx = W - pad - thumb;
    const ty = pad * 1.4 + 40 * s;
    framedPhoto(ctx, o.photo, tx, ty, thumb, thumb, 20 * s, DK.rose, 3 * s, DK.phBg, DK.dim, {
      zoom: 1.08,
      ay: 0.5,
    });
    footerLR(ctx, W, pad, H - pad * 0.85, s, c.account, c.cta, DK.gold, DK.dim);
    return;
  }

  // index 3: 위 사진 띠 + 아래 골드 테두리 CTA 박스
  const stripH = H * 0.31;
  roundedPhoto(ctx, o.photo, pad, pad * 1.5, cw, stripH, 24 * s, DK.phBg, DK.dim, {
    zoom: 1.04,
  });
  ctx.fillStyle = "rgba(17,17,20,0.35)";
  ctx.beginPath();
  ctx.roundRect(pad, pad * 1.5, cw, stripH, 24 * s);
  ctx.fill();
  pageMark(ctx, "4 / 4", W - pad - 24 * s, pad * 1.5 + 18 * s, true, "rgba(255,255,255,0.9)", 19 * s);
  pill(ctx, c.label, pad + 20 * s, pad * 1.5 + 16 * s, {
    size: 18 * s,
    bg: "rgba(17,17,20,0.72)",
    color: DK.gold,
    border: "rgba(217,178,106,0.6)",
    maxWidth: cw * 0.5,
  });

  const boxX = pad;
  const boxY = pad * 1.5 + stripH + 34 * s;
  const boxH = H - boxY - pad * 1.5;
  ctx.fillStyle = DK.panel;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, cw, boxH, 26 * s);
  ctx.fill();
  ctx.strokeStyle = DK.gold;
  ctx.lineWidth = 2.5 * s;
  ctx.stroke();
  ctx.fillStyle = DK.rose;
  ctx.fillRect(boxX, boxY, 70 * s, 6 * s);

  let y = boxY + 34 * s;
  const nameH = drawFit(ctx, c.account || "우리 가게", {
    x: W / 2,
    y,
    align: "center",
    maxWidth: cw - 60 * s,
    maxLines: 1,
    weight: 900,
    maxSize: 54 * s,
    minSize: 30 * s,
    lineHeight: 1.2,
    color: DK.white,
  });
  y += nameH + 14 * s;
  const sumH = drawFit(ctx, c.summary, {
    x: W / 2,
    y,
    align: "center",
    maxWidth: cw - 70 * s,
    maxLines: 2,
    weight: 500,
    maxSize: 25 * s,
    minSize: 18 * s,
    lineHeight: 1.42,
    maxHeight: H * 0.12,
    color: DK.dim,
  });
  y += sumH + 24 * s;
  const ctaText = c.cta || "예약·문의는 DM·프로필 링크로";
  const rawCtaH = boxY + boxH - 26 * s - y;
  const ctaBoxH = Math.min(Math.max(64 * s, rawCtaH), 170 * s);
  const ctaY = y + Math.max(0, (rawCtaH - ctaBoxH) / 2);
  ctx.fillStyle = "rgba(217,178,106,0.12)";
  ctx.beginPath();
  ctx.roundRect(boxX + 34 * s, ctaY, cw - 68 * s, ctaBoxH, 18 * s);
  ctx.fill();
  ctx.strokeStyle = DK.rose;
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  drawFit(ctx, ctaText, {
    x: W / 2,
    y: ctaY + Math.max(12 * s, (ctaBoxH - 46 * s) / 2),
    align: "center",
    maxWidth: cw - 110 * s,
    maxLines: 2,
    weight: 800,
    maxSize: 28 * s,
    minSize: 19 * s,
    lineHeight: 1.28,
    maxHeight: ctaBoxH - 16 * s,
    color: DK.gold,
  });
}

// ── ④ 감성 프레임 ───────────────────────────────────────────────────
// 부드러운 세이지·크림 톤 + 아치형·폴라로이드 사진 프레임

const FR = {
  bg: "#ECEFE1",
  cream: "#FBF8F0",
  sage: "#5F6F4E",
  text: "#3E4934",
  sub: "#6E7860",
  blush: "#DDA58B",
  phBg: "#EFE9DC",
  dashed: "rgba(95,111,78,0.35)",
};

function frameBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number, s: number) {
  ctx.fillStyle = FR.bg;
  ctx.fillRect(0, 0, W, H);
  const inset = W * 0.028;
  ctx.fillStyle = FR.cream;
  ctx.beginPath();
  ctx.roundRect(inset, inset, W - inset * 2, H - inset * 2, 30 * s);
  ctx.fill();
  ctx.save();
  ctx.setLineDash([10 * s, 10 * s]);
  ctx.strokeStyle = FR.dashed;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.roundRect(inset * 2, inset * 2, W - inset * 4, H - inset * 4, 22 * s);
  ctx.stroke();
  ctx.restore();
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  o: { index: number; content: CardSetContent; photo: Photo },
) {
  const s = Math.min(W, H) / 1000;
  const pad = W * 0.075;
  const cw = W - pad * 2;
  const c = o.content;
  const pts = [0, 1, 2].map((i) => c.points[i] ?? "");
  frameBackdrop(ctx, W, H, s);

  if (o.index === 0) {
    // 중앙 아치형 사진 + 아래 중앙 타이포
    const land = W > H;
    const aw = Math.min(cw * 0.78, W * (land ? 0.58 : 0.62));
    const ah = Math.max(aw * 0.55, Math.min(H * (land ? 0.4 : 0.5), aw * 1.05));
    const ax = (W - aw) / 2;
    const ay = pad * (land ? 1.1 : 1.35);
    archPhoto(ctx, o.photo, ax, ay, aw, ah, FR.phBg, FR.sub, { zoom: 1.03 });
    // 아치 테두리 크림
    ctx.save();
    ctx.strokeStyle = FR.cream;
    ctx.lineWidth = 12 * s;
    ctx.beginPath();
    ctx.moveTo(ax, ay + ah);
    ctx.lineTo(ax, ay + aw / 2);
    ctx.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, 0, false);
    ctx.lineTo(ax + aw, ay + ah);
    ctx.stroke();
    ctx.restore();
    pageMark(ctx, "1 / 4", W - pad, pad, true, FR.sub, 18 * s);
    let y = ay + ah + 22 * s;
    if (c.label.trim()) {
      ctx.save();
      ctx.font = `800 ${Math.round(19 * s)}px ${FONT}`;
      ctx.fillStyle = FR.blush;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`— ${clipLine(ctx, c.label, cw * 0.7)} —`, W / 2, y);
      ctx.restore();
      y += 32 * s;
    }
    const th = drawFit(ctx, c.title || c.account, {
      x: W / 2,
      y,
      align: "center",
      maxWidth: cw - 20 * s,
      maxLines: 2,
      weight: 800,
      maxSize: 64 * s,
      minSize: 38 * s,
      lineHeight: 1.24,
      maxHeight: H * (land ? 0.16 : 0.18),
      color: FR.sage,
    });
    y += th + 14 * s;
    drawFit(ctx, c.summary, {
      x: W / 2,
      y,
      align: "center",
      maxWidth: cw - 50 * s,
      maxLines: 2,
      weight: 500,
      maxSize: 26 * s,
      minSize: 19 * s,
      lineHeight: 1.45,
      maxHeight: H * (land ? 0.09 : 0.12),
      color: FR.sub,
    });
    // 아래 계정·CTA
    const baseY = H - pad * 1.25;
    ctx.font = `800 ${Math.round(24 * s)}px ${FONT}`;
    ctx.fillStyle = FR.sage;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(clipLine(ctx, c.account, cw * 0.42), pad, baseY);
    ctx.font = `600 ${Math.round(18 * s)}px ${FONT}`;
    ctx.fillStyle = FR.sub;
    ctx.textAlign = "right";
    ctx.fillText(clipLine(ctx, c.cta, cw * 0.5), W - pad, baseY + 5 * s);
    return;
  }

  if (o.index === 1) {
    // 왼쪽 위 폴라로이드(살짝 기울임) + 아래 포인트 텍스트
    pageMark(ctx, "2 / 4", W - pad, pad, true, FR.sub, 18 * s);
    const land = W > H;
    const fw = Math.min(cw * 0.6, W * 0.5);
    const fh = H * (land ? 0.42 : 0.47);
    const fx = pad + 8 * s;
    const fy = pad * 1.5;
    const cx = fx + fw / 2;
    const cy = fy + fh / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.045);
    // 그림자
    ctx.fillStyle = "rgba(62,73,52,0.16)";
    ctx.beginPath();
    ctx.roundRect(-fw / 2 + 12 * s, -fh / 2 + 16 * s, fw, fh, 14 * s);
    ctx.fill();
    // 흰 프레임
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(-fw / 2, -fh / 2, fw, fh, 12 * s);
    ctx.fill();
    const b = 22 * s;
    const capH = 66 * s;
    const ipw = fw - b * 2;
    const iph = fh - b * 2 - capH;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-fw / 2 + b, -fh / 2 + b, ipw, iph, 6 * s);
    ctx.clip();
    if (o.photo) coverFit(ctx, o.photo, -fw / 2 + b, -fh / 2 + b, ipw, iph, { zoom: 1.02 });
    else placeholder(ctx, -fw / 2 + b, -fh / 2 + b, ipw, iph, FR.phBg, FR.sub);
    ctx.restore();
    ctx.font = `700 ${Math.round(20 * s)}px ${FONT}`;
    ctx.fillStyle = FR.sage;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(clipLine(ctx, c.label || "오늘의 한 컷", ipw), 0, fh / 2 - capH / 2 - 4 * s);
    ctx.restore();

    let y = fy + fh + 26 * s;
    const th = drawFit(ctx, pts[0] || c.title, {
      x: pad,
      y,
      maxWidth: cw,
      maxLines: 2,
      weight: 800,
      maxSize: 50 * s,
      minSize: 30 * s,
      lineHeight: 1.26,
      maxHeight: H * (land ? 0.16 : 0.17),
      color: FR.sage,
    });
    y += th + 12 * s;
    drawFit(ctx, c.summary, {
      x: pad,
      y,
      maxWidth: cw,
      maxLines: 2,
      weight: 500,
      maxSize: 25 * s,
      minSize: 18 * s,
      lineHeight: 1.45,
      maxHeight: H * (land ? 0.09 : 0.12),
      color: FR.sub,
    });
    footerLR(ctx, W, pad, H - pad * 1.25, s, c.account, c.cta, FR.sage, FR.sub);
    return;
  }

  if (o.index === 2) {
    // 동그란 사진 + 중앙 체크리스트
    pageMark(ctx, "3 / 4", W - pad, pad, true, FR.sub, 18 * s);
    const d = Math.min(cw * 0.3, W * 0.24);
    const cx = W / 2;
    const cy = pad * 1.5 + d / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, d / 2, 0, Math.PI * 2);
    ctx.clip();
    if (o.photo) coverFit(ctx, o.photo, cx - d / 2, cy - d / 2, d, d, { zoom: 1.05 });
    else placeholder(ctx, cx - d / 2, cy - d / 2, d, d, FR.phBg, FR.sub);
    ctx.restore();
    ctx.strokeStyle = FR.blush;
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.arc(cx, cy, d / 2 + 2 * s, 0, Math.PI * 2);
    ctx.stroke();

    let y = cy + d / 2 + 22 * s;
    ctx.font = `800 ${Math.round(42 * s)}px ${FONT}`;
    ctx.fillStyle = FR.sage;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("핵심 포인트", W / 2, y);
    ctx.fillStyle = FR.blush;
    ctx.fillRect(W / 2 - 30 * s, y + 54 * s, 60 * s, 6 * s);
    y += 84 * s;

    const listBottom = H - pad * 1.9;
    const rowH = Math.min(170 * s, Math.max(74 * s, (listBottom - y) / 3));
    for (let i = 0; i < 3; i += 1) {
      const ry = y + i * rowH;
      ctx.fillStyle = FR.blush;
      ctx.beginPath();
      ctx.arc(pad + 16 * s, ry + 22 * s, 9 * s, 0, Math.PI * 2);
      ctx.fill();
      drawFit(ctx, pts[i] || c.summary, {
        x: pad + 44 * s,
        y: ry + 4 * s,
        maxWidth: cw - 44 * s,
        maxLines: 2,
        weight: 700,
        maxSize: 32 * s,
        minSize: 22 * s,
        lineHeight: 1.32,
        maxHeight: rowH - 14 * s,
        color: FR.text,
      });
      if (i < 2) {
        ctx.save();
        ctx.setLineDash([6 * s, 8 * s]);
        ctx.strokeStyle = "rgba(95,111,78,0.28)";
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(pad, ry + rowH - 8 * s);
        ctx.lineTo(W - pad, ry + rowH - 8 * s);
        ctx.stroke();
        ctx.restore();
      }
    }
    footerLR(ctx, W, pad, H - pad * 1.25, s, c.account, c.cta, FR.sage, FR.sub);
    return;
  }

  // index 3: 아치 사진 + 중앙 CTA
  pageMark(ctx, "4 / 4", W - pad, pad, true, FR.sub, 18 * s);
  const aw = Math.min(cw * 0.52, W * 0.42);
  const ah = Math.min(H * 0.33, aw * 0.95);
  const ax = (W - aw) / 2;
  const ay = pad * 1.5;
  archPhoto(ctx, o.photo, ax, ay, aw, ah, FR.phBg, FR.sub, { zoom: 1.04 });
  ctx.save();
  ctx.strokeStyle = FR.cream;
  ctx.lineWidth = 10 * s;
  ctx.beginPath();
  ctx.moveTo(ax, ay + ah);
  ctx.lineTo(ax, ay + aw / 2);
  ctx.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, 0, false);
  ctx.lineTo(ax + aw, ay + ah);
  ctx.stroke();
  ctx.restore();

  let y = ay + ah + 26 * s;
  const nameH = drawFit(ctx, c.account || "우리 가게", {
    x: W / 2,
    y,
    align: "center",
    maxWidth: cw,
    maxLines: 1,
    weight: 800,
    maxSize: 54 * s,
    minSize: 30 * s,
    lineHeight: 1.2,
    color: FR.sage,
  });
  y += nameH + 14 * s;
  const sumH = drawFit(ctx, c.summary, {
    x: W / 2,
    y,
    align: "center",
    maxWidth: cw - 50 * s,
    maxLines: 2,
    weight: 500,
    maxSize: 25 * s,
    minSize: 18 * s,
    lineHeight: 1.45,
    maxHeight: H * 0.12,
    color: FR.sub,
  });
  y += sumH + 28 * s;

  const ctaText = c.cta || "예약·문의는 DM·프로필 링크로";
  const f = fitText(ctx, ctaText, {
    maxWidth: cw - 130 * s,
    maxLines: 2,
    weight: 700,
    maxSize: 30 * s,
    minSize: 20 * s,
    lineHeight: 1.3,
  });
  const boxW = Math.min(cw - 20 * s, Math.max(W * 0.6, 460 * s));
  const boxH = Math.max(92 * s, f.height + 48 * s);
  const boxX = (W - boxW) / 2;
  ctx.fillStyle = FR.sage;
  ctx.beginPath();
  ctx.roundRect(boxX, y, boxW, boxH, 999);
  ctx.fill();
  drawFit(ctx, ctaText, {
    x: W / 2,
    y: y + 23 * s,
    align: "center",
    maxWidth: cw - 130 * s,
    maxLines: 2,
    weight: 700,
    maxSize: 30 * s,
    minSize: 20 * s,
    lineHeight: 1.3,
    color: "#FFFFFF",
  });
  ctx.font = `600 ${Math.round(20 * s)}px ${FONT}`;
  ctx.fillStyle = FR.sub;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("감사합니다. 편하게 들러 주세요.", W / 2, y + boxH + 24 * s);
}

// ── 공개 진입점 ─────────────────────────────────────────────────────

export interface CardDrawOptions {
  template: CardTemplateKey;
  ratio: CardRatioKey;
  index: number;
  content: CardSetContent;
  photo: Photo;
}

export function drawCard(
  ctx: CanvasRenderingContext2D,
  o: CardDrawOptions,
): void {
  const { width: W, height: H } = CARD_RATIOS[o.ratio];
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  if (o.template === "magazine") drawMagazine(ctx, W, H, o);
  else if (o.template === "dark") drawDark(ctx, W, H, o);
  else if (o.template === "frame") drawFrame(ctx, W, H, o);
  else drawEditorial(ctx, W, H, o);
  ctx.restore();
}

/** 카드 1장에 들어가는 내용(문구)을 고르는 도우미: 표지/포인트/CTA 역할별 기본값 */
export function cardTextsFor(): {
  index: number;
  role: string;
}[] {
  return CARD_ROLES.map((role, index) => ({ index, role }));
}

/** 파일 이름에 쓸 수 있게 안전하게 */
export function safeFileName(s: string): string {
  return (s || "우리가게").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 30) || "우리가게";
}
