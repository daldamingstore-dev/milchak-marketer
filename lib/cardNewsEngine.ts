// 카드뉴스 템플릿 500종 모듈형 Canvas 엔진
// = 레이아웃 골격 10종 × 계절·시즌 5종(봄·여름·가을·겨울·이벤트) × 분위기·팔레트 10종
//   (깔끔·따뜻·시크·활기·감성·다크·임팩트·흑백·네이처·럭셔리) = 500종
// 업종 필터(외식·카페 / 뷰티·시술 / 강사·전문가 / 쇼핑몰)가 색감과 기본 문구를 맞춰 줍니다.
// 무드마다 배경·대비·포인트 색·제목 굵기(headingWeight)가 실제로 달라 500종이 겹치지 않습니다.
// 서버·AI 호출 없이 브라우저 Canvas 로 100% 무료로 그립니다.

import { CARD_RATIOS, type CardRatioKey, type CardSetContent } from "@/lib/cardTemplates";

export type CardIndustryKey = "food" | "beauty" | "expert" | "shop";
export type CardSeasonKey = "spring" | "summer" | "autumn" | "winter" | "event";
export type CardMoodKey =
  | "clean"
  | "warm"
  | "chic"
  | "vivid"
  | "soft"
  | "dark"
  | "impact"
  | "mono"
  | "forest"
  | "luxury";
export type CardLayoutKey =
  | "editorial"
  | "band"
  | "frame"
  | "split"
  | "stack"
  | "quote"
  | "magazine"
  | "grid"
  | "minimal"
  | "ticket";

type Photo = (HTMLImageElement & { width: number; height: number }) | null;

export interface CardPalette {
  bg: string;
  surface: string;
  fg: string;
  sub: string;
  accent: string;
  accent2: string;
  dark: boolean;
  /** 포인트 색(accent) 위에 얹는 글자 색 · 밝은 포인트에는 짙게, 어두운 포인트에는 흰색 */
  onAccent: string;
  /** 제목 굵기(700~900) · 무드마다 폰트 느낌을 다르게 합니다 */
  headingWeight: number;
}

export const CARD_INDUSTRIES: {
  key: CardIndustryKey;
  label: string;
  emoji: string;
  accent: string;
  labelDefault: string;
  titleDefault: string;
  pointDefault: string[];
}[] = [
  {
    key: "food",
    label: "외식·카페",
    emoji: "🍽️",
    accent: "#EA580C",
    labelDefault: "오늘의 추천",
    titleDefault: "오늘 꼭 먹어야 할 메뉴",
    pointDefault: ["대표 메뉴의 맛 포인트", "매일 아침 직접 준비", "오늘 방문 혜택 안내"],
  },
  {
    key: "beauty",
    label: "뷰티·시술",
    emoji: "✨",
    accent: "#DB2777",
    labelDefault: "시술 안내",
    titleDefault: "지금 가장 인기 있는 시술",
    pointDefault: ["상담부터 꼼꼼하게", "전용 제품만 사용", "예약 고객 혜택"],
  },
  {
    key: "expert",
    label: "강사·전문가",
    emoji: "🎓",
    accent: "#2563EB",
    labelDefault: "전문가 칼럼",
    titleDefault: "이번 주 꼭 기억할 핵심",
    pointDefault: ["현장에서 자주 보는 실수", "오늘부터 써먹는 체크리스트", "1:1 상담 신청 방법"],
  },
  {
    key: "shop",
    label: "쇼핑몰",
    emoji: "🛍️",
    accent: "#7C3AED",
    labelDefault: "신상품 입고",
    titleDefault: "새로 나온 신상품 미리보기",
    pointDefault: ["한정 수량 입고", "오늘 주문 시 혜택", "상세 정보 확인하기"],
  },
];

export const CARD_SEASONS: {
  key: CardSeasonKey;
  label: string;
  emoji: string;
  accent: string;
  softBg: string;
  titleDefault: string;
}[] = [
  { key: "spring", label: "봄", emoji: "🌸", accent: "#EC4899", softBg: "#FDF2F8", titleDefault: "봄에 가장 어울리는 선택" },
  { key: "summer", label: "여름", emoji: "☀️", accent: "#0284C7", softBg: "#F0F9FF", titleDefault: "시원하게 즐기는 여름 시그니처" },
  { key: "autumn", label: "가을", emoji: "🍂", accent: "#C2410C", softBg: "#FBF5EC", titleDefault: "가을의 온기를 담은 추천" },
  { key: "winter", label: "겨울", emoji: "❄️", accent: "#0369A1", softBg: "#F0F9FF", titleDefault: "겨울 한정 특별한 구성" },
  { key: "event", label: "이벤트", emoji: "🎉", accent: "#E11D48", softBg: "#FFF1F2", titleDefault: "지금만 받는 특별 혜택" },
];

export const CARD_MOODS: { key: CardMoodKey; label: string; desc: string }[] = [
  { key: "clean", label: "깔끔", desc: "화이트 여백 · 잉크 타이포" },
  { key: "warm", label: "따뜻", desc: "크림 베이지 · 코랄 포인트" },
  { key: "chic", label: "시크", desc: "차콜 블랙 · 실버 라인 · 얇은 제목" },
  { key: "vivid", label: "활기", desc: "비비드 컬러 · 큰 제목" },
  { key: "soft", label: "감성", desc: "시즌 파스텔 · 부드러운 인상" },
  { key: "dark", label: "다크", desc: "딥 네이비 · 에메랄드 포인트" },
  { key: "impact", label: "임팩트", desc: "강한 업종 컬러 · 큰 타이포" },
  { key: "mono", label: "흑백", desc: "모노크롬 · 신문 지면 느낌" },
  { key: "forest", label: "네이처", desc: "딥 그린 · 크림 포인트" },
  { key: "luxury", label: "럭셔리", desc: "딥 플럼 · 골드 포인트" },
];

/** '오늘 분위기는?' 빠른 4버튼 · 깔끔 · 따뜻 · 시크 · 활기 */
export const QUICK_MOODS: CardMoodKey[] = ["clean", "warm", "chic", "vivid"];

export const CARD_LAYOUTS: {
  key: CardLayoutKey;
  label: string;
  desc: string;
}[] = [
  { key: "editorial", label: "에디토리얼", desc: "상단 라운드 사진 + 잡지형 제목" },
  { key: "band", label: "컬러 밴드", desc: "상단 컬러 띠 + 카드 사진" },
  { key: "frame", label: "아치 프레임", desc: "테두리 프레임 + 아치 사진" },
  { key: "split", label: "스플릿", desc: "제목 블록 + 하단 분할 사진" },
  { key: "stack", label: "넘버 스택", desc: "01·02·03 큰 숫자 포인트" },
  { key: "quote", label: "빅 카피", desc: "큰 따옴표 + 한 문장 카피" },
  { key: "magazine", label: "매거진 풀블리드", desc: "사진 전체 배경 + 하단 제목" },
  { key: "grid", label: "타일 그리드", desc: "2×2 타일 카드 구성" },
  { key: "minimal", label: "미니멀", desc: "여백 중심 + 얇은 구분선" },
  { key: "ticket", label: "티켓", desc: "점선 쿠폰·티켓 프레임" },
];

export const TOTAL_CARD_TEMPLATES =
  CARD_LAYOUTS.length * CARD_SEASONS.length * CARD_MOODS.length; // 10 × 5 × 10 = 500

export interface CardTemplateId {
  layout: CardLayoutKey;
  season: CardSeasonKey;
  mood: CardMoodKey;
}

export function templateId(t: CardTemplateId): string {
  return `${t.layout}-${t.season}-${t.mood}`;
}

export function parseTemplateId(id: string): CardTemplateId | null {
  const [layout, season, mood] = id.split("-");
  if (
    CARD_LAYOUTS.some((l) => l.key === layout) &&
    CARD_SEASONS.some((s) => s.key === season) &&
    CARD_MOODS.some((m) => m.key === mood)
  ) {
    return { layout: layout as CardLayoutKey, season: season as CardSeasonKey, mood: mood as CardMoodKey };
  }
  return null;
}

// ── 색 계산 ─────────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const v = parseInt(n, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("")}`;
}
function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function paletteFor(
  industry: CardIndustryKey,
  season: CardSeasonKey,
  mood: CardMoodKey,
  accentOverride?: string | null,
): CardPalette {
  const ind = CARD_INDUSTRIES.find((i) => i.key === industry) ?? CARD_INDUSTRIES[0];
  const sea = CARD_SEASONS.find((s) => s.key === season) ?? CARD_SEASONS[0];
  const ia = accentOverride || ind.accent;
  const sa = sea.accent;
  if (mood === "warm") {
    // 따뜻 · 크림빛 종이 배경 · 코랄로 따뜻하게 기운 포인트
    return {
      bg: "#FBF3EA",
      surface: "#FFF9F3",
      fg: "#3B2A20",
      sub: "#8A6A58",
      accent: mix(ia, "#C2410C", 0.35),
      accent2: mix(sa, "#C96A4A", 0.5),
      dark: false,
      onAccent: "#FFF8F2",
      headingWeight: 800,
    };
  }
  if (mood === "chic") {
    // 시크 · 차콜 블랙 · 실버 라인 · 얇은 제목(600)
    return {
      bg: "#121216",
      surface: "#1D1D24",
      fg: "#F5F5F7",
      sub: "#A1A1AA",
      accent: mix(ia, "#C9CBD3", 0.72),
      accent2: "#E4E4E7",
      dark: true,
      onAccent: "#121216",
      headingWeight: 600,
    };
  }
  if (mood === "vivid") {
    // 활기 · 밝고 쨍한 업종 컬러 배경 · 가장 굵은 제목(900)
    return {
      bg: mix(ia, "#FFFFFF", 0.32),
      surface: "#FFFFFF",
      fg: "#1E1145",
      sub: mix(ia, "#334155", 0.55),
      accent: ia,
      accent2: mix(sa, "#F59E0B", 0.4),
      dark: false,
      onAccent: "#FFFFFF",
      headingWeight: 900,
    };
  }
  if (mood === "mono") {
    // 흑백 · 모노크롬 · 신문 지면 느낌
    return {
      bg: "#F4F4F5",
      surface: "#FFFFFF",
      fg: "#111113",
      sub: "#52525B",
      accent: "#111113",
      accent2: "#71717A",
      dark: false,
      onAccent: "#FFFFFF",
      headingWeight: 800,
    };
  }
  if (mood === "forest") {
    // 네이처 · 딥 그린 · 크림 포인트 · 차분한 제목(700)
    return {
      bg: "#0E2A22",
      surface: "#16382C",
      fg: "#F4F8F3",
      sub: "#A3C4B3",
      accent: "#E7D8BC",
      accent2: mix(sa, "#8FD3B6", 0.5),
      dark: true,
      onAccent: "#0E2A22",
      headingWeight: 700,
    };
  }
  if (mood === "luxury") {
    // 럭셔리 · 딥 플럼 · 골드 포인트 · 차분한 제목(700)
    return {
      bg: "#1B0E2A",
      surface: "#2A1840",
      fg: "#FBF1E2",
      sub: "#C9B6C9",
      accent: "#E3BE86",
      accent2: mix(sa, "#F2A6BE", 0.5),
      dark: true,
      onAccent: "#1B0E2A",
      headingWeight: 700,
    };
  }
  if (mood === "dark") {
    return {
      bg: "#0A1120",
      surface: "#151F36",
      fg: "#F8FAFC",
      sub: "#94A3B8",
      accent: mix(ia, "#FFFFFF", 0.18),
      accent2: mix(sa, "#FFFFFF", 0.25),
      dark: true,
      onAccent: "#0F172A",
      headingWeight: 800,
    };
  }
  if (mood === "soft") {
    return {
      bg: sea.softBg,
      surface: "#FFFFFF",
      fg: mix(sa, "#0F172A", 0.72),
      sub: mix(sa, "#64748B", 0.5),
      accent: sa,
      accent2: ia,
      dark: false,
      onAccent: "#FFFFFF",
      headingWeight: 800,
    };
  }
  if (mood === "impact") {
    return {
      bg: mix(ia, "#000000", 0.08),
      surface: "rgba(255,255,255,0.16)",
      fg: "#FFFFFF",
      sub: "rgba(255,255,255,0.85)",
      accent: "#FFFFFF",
      accent2: mix(sa, "#FFFFFF", 0.35),
      dark: true,
      onAccent: "#0F172A",
      headingWeight: 900,
    };
  }
  // clean
  return {
    bg: "#FFFFFF",
    surface: "#F6F8FB",
    fg: "#0F172A",
    sub: "#64748B",
    accent: ia,
    accent2: sa,
    dark: false,
    onAccent: "#FFFFFF",
    headingWeight: 800,
  };
}

// ── 그리기 도우미 ───────────────────────────────────────────────────

const FONT = `"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    const tokens = para.match(/[A-Za-z0-9#@%&.,'’!?()+\-~]+|\s+|./gu) ?? [];
    for (const t of tokens) {
      const next = line + t;
      if (ctx.measureText(next).width > maxWidth && line.trim()) {
        out.push(line.trimEnd());
        line = t.trimStart();
      } else line = next;
    }
    if (line.trim()) out.push(line.trim());
  }
  return out;
}

function clampLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines = wrapLines(ctx, text, maxWidth);
  if (lines.length <= maxLines) return lines;
  const cut = lines.slice(0, maxLines);
  let last = cut[maxLines - 1];
  while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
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

// 무드별 제목 굵기 · drawTemplateCard 가 레이아웃을 그리는 동안(동기)만 잠깐 바꿔 끼웁니다.
// 700 이상(제목·강조)만 무드의 headingWeight 로 바뀌고 본문 굵기는 그대로입니다.
let headingWeightNow: number | null = null;
function weightFor(weight: number | string): number | string {
  if (headingWeightNow === null) return weight;
  const n = Number(weight);
  if (!Number.isFinite(n) || n < 700) return weight;
  return headingWeightNow;
}

function fitText(ctx: CanvasRenderingContext2D, raw: string, o: FitOpts) {
  const text = (raw ?? "").trim();
  const maxSize = Math.max(o.minSize, Math.round(o.maxSize));
  const minSize = Math.max(10, Math.round(o.minSize));
  const mul = o.lineHeight ?? 1.28;
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = `${weightFor(o.weight)} ${size}px ${FONT}`;
    const lines = text ? clampLines(ctx, text, o.maxWidth, o.maxLines) : [];
    const lh = size * mul;
    if (!o.maxHeight || lines.length * lh <= o.maxHeight || size - 2 < minSize) {
      return { size, lines, lh, height: lines.length * lh };
    }
  }
  return { size: minSize, lines: [] as string[], lh: minSize * mul, height: 0 };
}

function drawFit(
  ctx: CanvasRenderingContext2D,
  raw: string,
  o: FitOpts & { x: number; y: number; color: string; align?: CanvasTextAlign },
): number {
  const f = fitText(ctx, raw, o);
  ctx.font = `${weightFor(o.weight)} ${f.size}px ${FONT}`;
  ctx.fillStyle = o.color;
  ctx.textAlign = o.align ?? "left";
  ctx.textBaseline = "top";
  for (let i = 0; i < f.lines.length; i += 1) ctx.fillText(f.lines[i], o.x, o.y + i * f.lh);
  ctx.textAlign = "left";
  return f.height;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

function fillRR(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string) {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function strokeRR(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string, lw: number) {
  rr(ctx, x, y, w, h, r);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
}

function drawPhotoCover(
  ctx: CanvasRenderingContext2D,
  photo: Photo,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fallback: { from: string; to: string; emoji: string; label: string },
) {
  ctx.save();
  rr(ctx, x, y, w, h, radius);
  ctx.clip();
  if (photo && photo.width > 0 && photo.height > 0) {
    const ir = photo.width / photo.height;
    const br = w / h;
    let sw = photo.width;
    let sh = photo.height;
    let sx = 0;
    let sy = 0;
    if (ir > br) {
      sw = photo.height * br;
      sx = (photo.width - sw) / 2;
    } else {
      sh = photo.width / br;
      sy = (photo.height - sh) / 2;
    }
    ctx.drawImage(photo, sx, sy, sw, sh, x, y, w, h);
  } else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, fallback.from);
    g.addColorStop(1, fallback.to);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(x + w * 0.8, y + h * 0.25, Math.min(w, h) * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = `${Math.round(Math.min(w, h) * 0.28)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillText(fallback.emoji, x + w / 2, y + h / 2 - Math.min(w, h) * 0.03);
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.055)}px ${FONT}`;
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText(fallback.label, x + w / 2, y + h / 2 + Math.min(w, h) * 0.14);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
  }
  ctx.restore();
}

/** 계절 모티프 장식 (연한 도형만) */
function seasonMotif(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  s: number,
  season: CardSeasonKey,
  color: string,
) {
  ctx.save();
  const rnd = (seed: number) => {
    const x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  if (season === "spring") {
    for (let i = 0; i < 9; i += 1) {
      const x = rnd(i + 1) * W;
      const y = rnd(i + 21) * H * 0.9;
      ctx.globalAlpha = 0.2 + rnd(i + 5) * 0.18;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, 16 * s, 9 * s, rnd(i) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (season === "summer") {
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(W * 0.86, H * 0.12, 120 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 8 * s;
    ctx.beginPath();
    ctx.arc(W * 0.86, H * 0.12, 170 * s, 0, Math.PI * 2);
    ctx.stroke();
  } else if (season === "autumn") {
    for (let i = 0; i < 7; i += 1) {
      const x = rnd(i + 11) * W;
      const y = rnd(i + 31) * H * 0.9;
      ctx.globalAlpha = 0.16 + rnd(i + 2) * 0.14;
      ctx.fillStyle = color;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd(i + 3) * Math.PI);
      ctx.beginPath();
      ctx.ellipse(0, 0, 20 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (season === "winter") {
    for (let i = 0; i < 16; i += 1) {
      const x = rnd(i + 7) * W;
      const y = rnd(i + 17) * H * 0.9;
      ctx.globalAlpha = 0.25 + rnd(i) * 0.25;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, (3 + rnd(i + 4) * 5) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // event: confetti
    const cols = [color, "#FBBF24", "#34D399", "#60A5FA"];
    for (let i = 0; i < 14; i += 1) {
      const x = rnd(i + 3) * W;
      const y = rnd(i + 13) * H * 0.55;
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = cols[i % cols.length];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd(i + 6) * Math.PI);
      ctx.fillRect(-9 * s, -4 * s, 18 * s, 8 * s);
      ctx.restore();
    }
  }
  ctx.restore();
}

function labelChip(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  s: number,
  bg: string,
  fg: string,
  padX = 22,
) {
  const size = Math.round(22 * s);
  ctx.font = `700 ${size}px ${FONT}`;
  const w = ctx.measureText(text).width + padX * 2 * s;
  const h = 48 * s;
  fillRR(ctx, x, y, w, h, h / 2, bg);
  ctx.fillStyle = fg;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(text, x + padX * s, y + h / 2 + 1);
  ctx.textBaseline = "top";
  return w;
}

function pageMark(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, s: number, color: string, align: CanvasTextAlign = "right") {
  ctx.font = `700 ${Math.round(20 * s)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  ctx.fillText(text, x, y);
  ctx.textAlign = "left";
}

function footerAccount(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, s: number, color: string, align: CanvasTextAlign = "left") {
  ctx.font = `700 ${Math.round(24 * s)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  ctx.fillText(text, x, y);
  ctx.textAlign = "left";
}

function roleTexts(c: CardSetContent, index: number, seasonTitle: string) {
  const title = (c.title || "").trim() || seasonTitle;
  const points = [0, 1, 2].map((i) => (c.points[i] || "").trim()).filter(Boolean);
  const summary = (c.summary || "").trim();
  const cta = (c.cta || "").trim() || "예약·문의는 DM·프로필 링크로";
  const account = (c.account || "").trim() || "우리 가게";
  const label = (c.label || "").trim() || "오늘의 소식";
  if (index === 0) return { kicker: label, headline: title, body: summary, bullets: [] as string[], cta };
  if (index === 1) return { kicker: label, headline: points[0] || title, body: summary, bullets: points.slice(1), cta };
  if (index === 2) return { kicker: label, headline: points[1] || title, body: points[2] || summary, bullets: points.slice(0, 2), cta };
  return { kicker: label, headline: "지금 바로 확인하세요", body: summary, bullets: points.slice(0, 3), cta };
}

// ── 레이아웃 10종 ───────────────────────────────────────────────────

interface DrawCtx {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  s: number;
  p: CardPalette;
  index: number;
  c: CardSetContent;
  photo: Photo;
  seasonKey: CardSeasonKey;
  industryKey: CardIndustryKey;
  t: ReturnType<typeof roleTexts>;
  seasonLabel: string;
}

function photoFallback(d: DrawCtx) {
  const ind = CARD_INDUSTRIES.find((i) => i.key === d.industryKey) ?? CARD_INDUSTRIES[0];
  const sea = CARD_SEASONS.find((x) => x.key === d.seasonKey) ?? CARD_SEASONS[0];
  return {
    from: mix(sea.accent, "#FFFFFF", 0.35),
    to: mix(ind.accent, "#0F172A", 0.25),
    emoji: ind.emoji,
    label: `${sea.label} · ${ind.label}`,
  };
}

function pageText(d: DrawCtx) {
  return `${d.index + 1} / 4`;
}

function drawEditorial(d: DrawCtx) {
  const { ctx, W, H, s, p, t, index } = d;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  const pad = 72 * s;
  const cw = W - pad * 2;
  fillRR(ctx, pad, 56 * s, 150 * s, 12 * s, 6 * s, p.accent);
  pageMark(ctx, pageText(d), W - pad, 50 * s, s, p.sub);
  footerAccount(ctx, d.c.account || "우리 가게", pad, 56 * s, s, p.sub);
  ctx.fillStyle = p.fg;
  ctx.font = `700 ${Math.round(20 * s)}px ${FONT}`;
  ctx.fillText(`${d.seasonLabel} · ${t.kicker}`, pad, 124 * s);

  const photoH = Math.round(H * 0.36);
  drawPhotoCover(ctx, d.photo, pad, 178 * s, cw, photoH, 36 * s, photoFallback(d));

  let y = 178 * s + photoH + 44 * s;
  if (index === 0) {
    y += drawFit(ctx, t.headline, { x: pad, y, maxWidth: cw, maxLines: 3, weight: 800, maxSize: 92 * s, minSize: 52 * s, lineHeight: 1.18, maxHeight: H * 0.3, color: p.fg });
    y += 22 * s;
    drawFit(ctx, t.body, { x: pad, y, maxWidth: cw, maxLines: 3, weight: 500, maxSize: 36 * s, minSize: 26 * s, lineHeight: 1.45, maxHeight: H - y - 120 * s, color: p.sub });
  } else if (index === 1) {
    y += drawFit(ctx, t.headline, { x: pad, y, maxWidth: cw, maxLines: 3, weight: 800, maxSize: 78 * s, minSize: 46 * s, lineHeight: 1.2, maxHeight: H * 0.28, color: p.fg });
    y += 20 * s;
    drawFit(ctx, t.body, { x: pad, y, maxWidth: cw, maxLines: 4, weight: 500, maxSize: 34 * s, minSize: 24 * s, lineHeight: 1.5, maxHeight: H - y - 130 * s, color: p.sub });
  } else if (index === 2) {
    const p2 = (d.c.points[1] || "").trim() || "핵심 포인트";
    const p3 = (d.c.points[2] || "").trim() || d.c.summary || "";
    y += drawFit(ctx, p2, { x: pad, y, maxWidth: cw, maxLines: 2, weight: 800, maxSize: 64 * s, minSize: 40 * s, lineHeight: 1.22, maxHeight: H * 0.2, color: p.fg });
    y += 26 * s;
    ctx.fillStyle = p.accent;
    ctx.fillRect(pad, y, 70 * s, 6 * s);
    y += 30 * s;
    drawFit(ctx, p3, { x: pad, y, maxWidth: cw, maxLines: 4, weight: 500, maxSize: 36 * s, minSize: 24 * s, lineHeight: 1.5, maxHeight: H - y - 230 * s, color: p.sub });
  } else {
    y += drawFit(ctx, (d.c.summary || "지금 바로 확인해 보세요.").trim(), { x: pad, y, maxWidth: cw, maxLines: 3, weight: 700, maxSize: 54 * s, minSize: 34 * s, lineHeight: 1.3, maxHeight: H * 0.26, color: p.fg });
  }

  // 하단 CTA 밴드
  const bandH = 118 * s;
  const bandY = H - pad - bandH;
  fillRR(ctx, pad, bandY, cw, bandH, 28 * s, index === 3 ? p.accent : p.surface);
  drawFit(ctx, t.cta, {
    x: pad + 32 * s,
    y: bandY + bandH * 0.24,
    maxWidth: cw - 64 * s,
    maxLines: 2,
    weight: 700,
    maxSize: 34 * s,
    minSize: 22 * s,
    lineHeight: 1.3,
    maxHeight: bandH * 0.8,
    color: index === 3 ? p.onAccent : p.fg,
  });
}

function drawBand(d: DrawCtx) {
  const { ctx, W, H, s, p, t, index } = d;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  const pad = 64 * s;
  const bandH = Math.round(H * (index === 0 ? 0.42 : 0.34));
  ctx.fillStyle = p.accent;
  ctx.fillRect(0, 0, W, bandH);
  seasonMotif(ctx, W, bandH, s, d.seasonKey, "#FFFFFF");
  ctx.fillStyle = p.onAccent;
  ctx.font = `700 ${Math.round(20 * s)}px ${FONT}`;
  ctx.fillText(`${d.seasonLabel} · ${t.kicker}`, pad, 58 * s);
  pageMark(ctx, pageText(d), W - pad, 58 * s, s, p.dark ? "rgba(15,23,42,0.7)" : "rgba(255,255,255,0.8)");
  drawFit(ctx, index === 0 ? t.headline : index === 3 ? "지금 바로 확인하세요" : t.headline, {
    x: pad,
    y: 112 * s,
    maxWidth: W - pad * 2,
    maxLines: 3,
    weight: 800,
    maxSize: 88 * s,
    minSize: 46 * s,
    lineHeight: 1.18,
    maxHeight: bandH - 150 * s,
    color: p.onAccent,
  });
  // 본문
  let y = bandH + 46 * s;
  if (index === 1 || index === 2) {
    const bullets = index === 1 ? t.bullets : [d.c.points[1], d.c.points[2]].filter(Boolean);
    ctx.font = `700 ${Math.round(34 * s)}px ${FONT}`;
    let by = y;
    for (let i = 0; i < 2; i += 1) {
      const txt = bullets[i] || (i === 0 ? t.headline : t.body);
      fillRR(ctx, pad, by + 6 * s, 14 * s, 14 * s, 7 * s, p.accent);
      drawFit(ctx, txt, { x: pad + 32 * s, y: by, maxWidth: W - pad * 2 - 32 * s, maxLines: 2, weight: 600, maxSize: 34 * s, minSize: 24 * s, lineHeight: 1.35, color: p.fg });
      by += 100 * s;
    }
    drawPhotoCover(ctx, d.photo, pad, H - 64 * s - 360 * s, W - pad * 2, 360 * s, 30 * s, photoFallback(d));
  } else {
    drawFit(ctx, t.body, { x: pad, y, maxWidth: W - pad * 2, maxLines: 3, weight: 500, maxSize: 34 * s, minSize: 24 * s, lineHeight: 1.5, maxHeight: 150 * s, color: p.sub });
    drawPhotoCover(ctx, d.photo, pad, H - 64 * s - 380 * s, W - pad * 2, 380 * s, 30 * s, photoFallback(d));
  }
  footerAccount(ctx, d.c.account || "우리 가게", pad, H - 58 * s, s, p.sub);
  drawFit(ctx, t.cta, { x: W - pad, y: H - 66 * s, maxWidth: W * 0.55, maxLines: 1, weight: 700, maxSize: 24 * s, minSize: 18 * s, color: p.accent, align: "right" });
}

function drawFrame(d: DrawCtx) {
  const { ctx, W, H, s, p, t, index } = d;
  const pad = 56 * s;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  seasonMotif(ctx, W, H, s, d.seasonKey, p.accent);
  strokeRR(ctx, pad, pad, W - pad * 2, H - pad * 2, 36 * s, p.accent, 4 * s);
  const inner = pad + 34 * s;
  const cw = W - inner * 2;
  labelChip(ctx, `${d.seasonLabel} · ${t.kicker}`, inner, pad + 38 * s, s, p.accent, p.onAccent);
  pageMark(ctx, pageText(d), W - inner, pad + 48 * s, s, p.sub);

  // 아치형 사진
  const aw = Math.min(cw * 0.62, 560 * s);
  const ah = Math.min(H * 0.34, aw * 1.08);
  const ax = (W - aw) / 2;
  const ay = pad + 110 * s;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ax, ay + ah);
  ctx.lineTo(ax, ay + aw / 2);
  ctx.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, 0, false);
  ctx.lineTo(ax + aw, ay + ah);
  ctx.closePath();
  ctx.clip();
  if (d.photo && d.photo.width > 0) {
    const ir = d.photo.width / d.photo.height;
    const br = aw / ah;
    let sw = d.photo.width;
    let sh = d.photo.height;
    let sx = 0;
    let sy = 0;
    if (ir > br) {
      sw = d.photo.height * br;
      sx = (d.photo.width - sw) / 2;
    } else {
      sh = d.photo.width / br;
      sy = (d.photo.height - sh) / 2;
    }
    ctx.drawImage(d.photo, sx, sy, sw, sh, ax, ay, aw, ah);
  } else {
    const fb = photoFallback(d);
    const g = ctx.createLinearGradient(ax, ay, ax + aw, ay + ah);
    g.addColorStop(0, fb.from);
    g.addColorStop(1, fb.to);
    ctx.fillStyle = g;
    ctx.fillRect(ax, ay, aw, ah);
    ctx.font = `${Math.round(aw * 0.3)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fb.emoji, ax + aw / 2, ay + ah * 0.55);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
  }
  ctx.restore();

  let y = ay + ah + 40 * s;
  y += drawFit(ctx, index === 2 ? (d.c.points[1] || t.headline) : t.headline, {
    x: W / 2,
    y,
    maxWidth: cw,
    maxLines: 2,
    weight: 800,
    maxSize: 66 * s,
    minSize: 38 * s,
    lineHeight: 1.2,
    maxHeight: H * 0.2,
    color: p.fg,
    align: "center",
  });
  y += 18 * s;
  const body = index === 2 ? (d.c.points[2] || t.body) : t.body;
  drawFit(ctx, body, {
    x: W / 2,
    y,
    maxWidth: cw - 40 * s,
    maxLines: 3,
    weight: 500,
    maxSize: 32 * s,
    minSize: 22 * s,
    lineHeight: 1.5,
    maxHeight: H - y - 170 * s,
    color: p.sub,
    align: "center",
  });
  footerAccount(ctx, d.c.account || "우리 가게", inner, H - pad - 62 * s, s, p.sub);
  drawFit(ctx, t.cta, { x: W - inner, y: H - pad - 68 * s, maxWidth: cw * 0.55, maxLines: 1, weight: 700, maxSize: 24 * s, minSize: 18 * s, color: p.accent, align: "right" });
}

function drawSplit(d: DrawCtx) {
  const { ctx, W, H, s, p, t, index } = d;
  const pad = 68 * s;
  const cw = W - pad * 2;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  // 상단 타이틀 블록 + 우측 포인트 바
  fillRR(ctx, W - pad - 22 * s, pad, 22 * s, H * 0.28, 11 * s, p.accent);
  ctx.font = `700 ${Math.round(20 * s)}px ${FONT}`;
  ctx.fillStyle = p.accent;
  ctx.fillText(`${d.seasonLabel} · ${t.kicker}`, pad, pad + 8 * s);
  pageMark(ctx, pageText(d), W - pad - 40 * s, pad + 8 * s, s, p.sub);
  let y = pad + 62 * s;
  y += drawFit(ctx, index === 2 ? (d.c.points[1] || t.headline) : t.headline, {
    x: pad,
    y,
    maxWidth: cw - 60 * s,
    maxLines: 3,
    weight: 800,
    maxSize: 82 * s,
    minSize: 44 * s,
    lineHeight: 1.16,
    maxHeight: H * 0.28,
    color: p.fg,
  });
  y += 20 * s;
  drawFit(ctx, index === 1 ? (d.c.points[0] || t.body) : index === 2 ? (d.c.points[2] || t.body) : t.body, {
    x: pad,
    y,
    maxWidth: cw - 40 * s,
    maxLines: 2,
    weight: 500,
    maxSize: 32 * s,
    minSize: 22 * s,
    lineHeight: 1.45,
    maxHeight: 100 * s,
    color: p.sub,
  });
  // 하단 분할 사진 + 오버레이 CTA
  const ph = Math.round(H * 0.4);
  const py = H - pad - ph;
  drawPhotoCover(ctx, d.photo, pad, py, cw, ph, 34 * s, photoFallback(d));
  fillRR(ctx, pad + 24 * s, py + ph - 118 * s, cw - 48 * s, 94 * s, 22 * s, "rgba(10,17,32,0.72)");
  drawFit(ctx, t.cta, { x: pad + 50 * s, y: py + ph - 94 * s, maxWidth: cw - 100 * s, maxLines: 1, weight: 700, maxSize: 32 * s, minSize: 20 * s, color: "#FFFFFF" });
  footerAccount(ctx, d.c.account || "우리 가게", pad, H - pad + 4 * s, s, p.sub);
}

function drawStack(d: DrawCtx) {
  const { ctx, W, H, s, p, t, index } = d;
  const pad = 72 * s;
  const cw = W - pad * 2;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  seasonMotif(ctx, W, H, s, d.seasonKey, p.accent);
  labelChip(ctx, `${d.seasonLabel} · ${t.kicker}`, pad, 60 * s, s, p.accent, p.onAccent);
  pageMark(ctx, pageText(d), W - pad, 68 * s, s, p.sub);
  drawFit(ctx, index === 0 ? t.headline : index === 3 ? "지금 바로 확인하세요" : "핵심 포인트", {
    x: pad,
    y: 150 * s,
    maxWidth: cw,
    maxLines: 2,
    weight: 800,
    maxSize: 72 * s,
    minSize: 40 * s,
    lineHeight: 1.2,
    maxHeight: H * 0.2,
    color: p.fg,
  });
  const items = index === 0 ? (d.c.summary ? [d.c.summary] : [t.headline]) : index === 1 ? [t.headline, t.body] : index === 2 ? [d.c.points[1] || t.headline, d.c.points[2] || t.body] : [d.c.points[0], d.c.points[1], d.c.points[2]].filter(Boolean);
  let y = 150 * s + H * 0.2 + 24 * s;
  const rowH = Math.min(190 * s, (H - y - 190 * s) / Math.max(1, items.length));
  items.slice(0, 3).forEach((txt, i) => {
    ctx.font = `800 ${Math.round(64 * s)}px ${FONT}`;
    ctx.fillStyle = p.accent;
    ctx.fillText(`0${i + 1}`, pad, y + 4 * s);
    drawFit(ctx, txt || "", {
      x: pad + 120 * s,
      y: y + 10 * s,
      maxWidth: cw - 120 * s,
      maxLines: 2,
      weight: 600,
      maxSize: 36 * s,
      minSize: 24 * s,
      lineHeight: 1.4,
      maxHeight: rowH - 24 * s,
      color: p.fg,
    });
    y += rowH;
  });
  drawPhotoCover(ctx, d.photo, pad, H - 84 * s - 210 * s, cw, 210 * s, 28 * s, photoFallback(d));
  footerAccount(ctx, d.c.account || "우리 가게", pad, H - 64 * s, s, p.sub);
  drawFit(ctx, t.cta, { x: W - pad, y: H - 68 * s, maxWidth: cw * 0.55, maxLines: 1, weight: 700, maxSize: 24 * s, minSize: 18 * s, color: p.accent, align: "right" });
}

function drawQuote(d: DrawCtx) {
  const { ctx, W, H, s, p, t, index } = d;
  const pad = 78 * s;
  const cw = W - pad * 2;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  fillRR(ctx, pad, pad, W - pad * 2, H - pad * 2, 42 * s, p.surface);
  seasonMotif(ctx, W, H, s, d.seasonKey, p.accent);
  ctx.font = `800 ${Math.round(150 * s)}px ${FONT}`;
  ctx.fillStyle = p.accent;
  ctx.globalAlpha = 0.85;
  ctx.fillText("“", pad + 44 * s, 110 * s);
  ctx.globalAlpha = 1;
  ctx.font = `700 ${Math.round(20 * s)}px ${FONT}`;
  ctx.fillStyle = p.sub;
  ctx.fillText(`${d.seasonLabel} · ${t.kicker}`, pad + 60 * s, pad + 44 * s);
  pageMark(ctx, pageText(d), W - pad - 60 * s, pad + 44 * s, s, p.sub);

  const quote = index === 0 ? (t.body || t.headline) : index === 1 ? (t.headline || t.body) : index === 2 ? (d.c.points[1] || d.c.points[2] || t.headline) : t.cta;
  drawFit(ctx, quote, {
    x: W / 2,
    y: H * 0.3,
    maxWidth: cw - 90 * s,
    maxLines: 4,
    weight: 800,
    maxSize: 66 * s,
    minSize: 36 * s,
    lineHeight: 1.32,
    maxHeight: H * 0.36,
    color: p.fg,
    align: "center",
  });
  drawFit(ctx, index === 0 ? t.headline : d.c.account || "우리 가게", {
    x: W / 2,
    y: H * 0.3 + H * 0.37,
    maxWidth: cw - 120 * s,
    maxLines: 1,
    weight: 700,
    maxSize: 30 * s,
    minSize: 20 * s,
    color: p.accent,
    align: "center",
  });
  // 작은 원형 사진
  const r = 66 * s;
  const cx = W / 2;
  const cy = H - pad - 150 * s;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (d.photo && d.photo.width > 0) {
    const dim = Math.min(d.photo.width, d.photo.height);
    ctx.drawImage(d.photo, (d.photo.width - dim) / 2, (d.photo.height - dim) / 2, dim, dim, cx - r, cy - r, r * 2, r * 2);
  } else {
    const fb = photoFallback(d);
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, fb.from);
    g.addColorStop(1, fb.to);
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.font = `${Math.round(r)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fb.emoji, cx, cy);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
  }
  ctx.restore();
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  footerAccount(ctx, d.c.account || "우리 가게", W / 2, H - pad - 62 * s, s, p.sub, "center");
}

function drawMagazine(d: DrawCtx) {
  const { ctx, W, H, s, p, t, index } = d;
  const pad = 64 * s;
  // 전체 배경 사진
  const fb = photoFallback(d);
  ctx.save();
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  if (d.photo && d.photo.width > 0) {
    const ir = d.photo.width / d.photo.height;
    const br = W / H;
    let sw = d.photo.width;
    let sh = d.photo.height;
    let sx = 0;
    let sy = 0;
    if (ir > br) {
      sw = d.photo.height * br;
      sx = (d.photo.width - sw) / 2;
    } else {
      sh = d.photo.width / br;
      sy = (d.photo.height - sh) / 2;
    }
    ctx.drawImage(d.photo, sx, sy, sw, sh, 0, 0, W, H);
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, fb.from);
    g.addColorStop(0.55, fb.to);
    g.addColorStop(1, p.dark ? p.bg : mix(fb.to, "#000000", 0.4));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    seasonMotif(ctx, W, H, s, d.seasonKey, "#FFFFFF");
  }
  const g = ctx.createLinearGradient(0, H * 0.42, 0, H);
  g.addColorStop(0, "rgba(10,17,32,0)");
  g.addColorStop(0.55, "rgba(10,17,32,0.72)");
  g.addColorStop(1, "rgba(10,17,32,0.94)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  labelChip(ctx, `${d.seasonLabel} · ${t.kicker}`, pad, pad, s, "rgba(255,255,255,0.92)", "#0F172A");
  pageMark(ctx, pageText(d), W - pad, pad + 12 * s, s, "rgba(255,255,255,0.85)");
  let y = H * 0.52;
  if (index === 2) {
    // 포인트 2·3 두 줄
    for (let i = 0; i < 2; i += 1) {
      const txt = [d.c.points[1], d.c.points[2]][i] || t.headline;
      fillRR(ctx, pad, y + 10 * s, 14 * s, 14 * s, 7 * s, p.accent2);
      const h = drawFit(ctx, txt, { x: pad + 34 * s, y, maxWidth: W - pad * 2 - 34 * s, maxLines: 2, weight: 700, maxSize: 44 * s, minSize: 28 * s, lineHeight: 1.3, maxHeight: 150 * s, color: "#FFFFFF" });
      y += Math.max(h, 60 * s) + 28 * s;
    }
  } else {
    y += drawFit(ctx, index === 3 ? "지금 바로 확인하세요" : t.headline, {
      x: pad,
      y,
      maxWidth: W - pad * 2,
      maxLines: 3,
      weight: 800,
      maxSize: 96 * s,
      minSize: 48 * s,
      lineHeight: 1.12,
      maxHeight: H * 0.3,
      color: "#FFFFFF",
    });
    y += 20 * s;
    drawFit(ctx, index === 1 ? (t.headline !== t.body ? t.body : d.c.summary) : t.body, {
      x: pad,
      y,
      maxWidth: W - pad * 2,
      maxLines: 3,
      weight: 500,
      maxSize: 34 * s,
      minSize: 22 * s,
      lineHeight: 1.45,
      maxHeight: H - y - 170 * s,
      color: "rgba(255,255,255,0.82)",
    });
  }
  footerAccount(ctx, d.c.account || "우리 가게", pad, H - 70 * s, s, "rgba(255,255,255,0.85)");
  drawFit(ctx, t.cta, { x: W - pad, y: H - 76 * s, maxWidth: W * 0.56, maxLines: 1, weight: 700, maxSize: 24 * s, minSize: 18 * s, color: p.accent2, align: "right" });
}

function drawGrid(d: DrawCtx) {
  const { ctx, W, H, s, p, t, index } = d;
  const pad = 64 * s;
  const gap = 20 * s;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  const cw = W - pad * 2;
  const topH = 130 * s;
  labelChip(ctx, `${d.seasonLabel} · ${t.kicker}`, pad, 56 * s, s, p.accent, p.onAccent);
  pageMark(ctx, pageText(d), W - pad, 64 * s, s, p.sub);
  const cellW = (cw - gap) / 2;
  const cellH = (H - pad * 2 - topH - gap * 2) / 2;
  const cells = [
    { x: pad, y: 140 * s },
    { x: pad + cellW + gap, y: 140 * s },
    { x: pad, y: 140 * s + cellH + gap },
    { x: pad + cellW + gap, y: 140 * s + cellH + gap },
  ];
  // 타일 1: 타이틀
  fillRR(ctx, cells[0].x, cells[0].y, cellW, cellH, 30 * s, p.surface);
  drawFit(ctx, index === 2 ? (d.c.points[1] || t.headline) : t.headline, {
    x: cells[0].x + 30 * s,
    y: cells[0].y + 34 * s,
    maxWidth: cellW - 60 * s,
    maxLines: 4,
    weight: 800,
    maxSize: 56 * s,
    minSize: 30 * s,
    lineHeight: 1.24,
    maxHeight: cellH - 70 * s,
    color: p.fg,
  });
  // 타일 2: 사진
  drawPhotoCover(ctx, d.photo, cells[1].x, cells[1].y, cellW, cellH, 30 * s, photoFallback(d));
  // 타일 3: 포인트 1
  fillRR(ctx, cells[2].x, cells[2].y, cellW, cellH, 30 * s, p.accent);
  drawFit(ctx, d.c.points[0] || t.body || t.headline, {
    x: cells[2].x + 28 * s,
    y: cells[2].y + 34 * s,
    maxWidth: cellW - 56 * s,
    maxLines: 4,
    weight: 800,
    maxSize: 42 * s,
    minSize: 24 * s,
    lineHeight: 1.3,
    maxHeight: cellH - 70 * s,
    color: p.onAccent,
  });
  // 타일 4: 포인트 2·3 + CTA
  fillRR(ctx, cells[3].x, cells[3].y, cellW, cellH, 30 * s, p.surface);
  let ty = cells[3].y + 30 * s;
  const lines = index === 3 ? [d.c.points[0], d.c.points[1], d.c.points[2]] : [d.c.points[1] || t.body, d.c.points[2] || t.cta];
  lines.filter(Boolean).slice(0, 3).forEach((line) => {
    const h = drawFit(ctx, line || "", { x: cells[3].x + 26 * s, y: ty, maxWidth: cellW - 52 * s, maxLines: 2, weight: 600, maxSize: 30 * s, minSize: 19 * s, lineHeight: 1.35, maxHeight: cellH * 0.36, color: p.fg });
    ty += Math.max(h, 44 * s) + 14 * s;
  });
  footerAccount(ctx, d.c.account || "우리 가게", pad, H - 52 * s, s, p.sub);
  drawFit(ctx, t.cta, { x: W - pad, y: H - 56 * s, maxWidth: cw * 0.55, maxLines: 1, weight: 700, maxSize: 22 * s, minSize: 16 * s, color: p.accent, align: "right" });
}

function drawMinimal(d: DrawCtx) {
  const { ctx, W, H, s, p, t, index } = d;
  const pad = 88 * s;
  const cw = W - pad * 2;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  seasonMotif(ctx, W, H, s, d.seasonKey, p.accent);
  ctx.font = `600 ${Math.round(20 * s)}px ${FONT}`;
  ctx.fillStyle = p.accent;
  ctx.fillText(`${d.seasonLabel.toUpperCase()} · ${t.kicker}`, pad, pad + 6 * s);
  pageMark(ctx, pageText(d), W - pad, pad + 6 * s, s, p.sub);
  ctx.fillStyle = p.accent;
  ctx.fillRect(pad, pad + 54 * s, 56 * s, 4 * s);
  let y = pad + 130 * s;
  y += drawFit(ctx, index === 2 ? (d.c.points[1] || t.headline) : t.headline, {
    x: pad,
    y,
    maxWidth: cw,
    maxLines: 3,
    weight: 800,
    maxSize: 84 * s,
    minSize: 44 * s,
    lineHeight: 1.2,
    maxHeight: H * 0.3,
    color: p.fg,
  });
  y += 28 * s;
  const body = index === 2 ? (d.c.points[2] || t.body) : index === 1 ? (d.c.points[0] || t.body) : t.body;
  drawFit(ctx, body, { x: pad, y, maxWidth: cw - 60 * s, maxLines: 3, weight: 400, maxSize: 34 * s, minSize: 24 * s, lineHeight: 1.55, maxHeight: 170 * s, color: p.sub });
  // 작은 사진 오른쪽 아래
  const pw = 210 * s;
  const ph = 260 * s;
  drawPhotoCover(ctx, d.photo, W - pad - pw, H - pad - ph - 70 * s, pw, ph, 16 * s, photoFallback(d));
  footerAccount(ctx, d.c.account || "우리 가게", pad, H - pad - 60 * s, s, p.fg);
  drawFit(ctx, t.cta, { x: pad, y: H - pad - 28 * s, maxWidth: cw * 0.55, maxLines: 1, weight: 600, maxSize: 22 * s, minSize: 16 * s, color: p.sub });
}

function drawTicket(d: DrawCtx) {
  const { ctx, W, H, s, p, t, index } = d;
  const pad = 68 * s;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  seasonMotif(ctx, W, H, s, d.seasonKey, p.accent);
  const cardX = pad;
  const cardY = pad + 20 * s;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2 - 40 * s;
  fillRR(ctx, cardX, cardY, cardW, cardH, 40 * s, p.surface);
  // 점선
  ctx.save();
  ctx.setLineDash([14 * s, 12 * s]);
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 3 * s;
  rr(ctx, cardX + 18 * s, cardY + 18 * s, cardW - 36 * s, cardH - 36 * s, 30 * s);
  ctx.stroke();
  ctx.restore();
  // 티켓 노치
  for (const nx of [cardX, cardX + cardW]) {
    ctx.fillStyle = p.bg;
    ctx.beginPath();
    ctx.arc(nx, cardY + cardH * 0.68, 24 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  labelChip(ctx, `${d.seasonLabel} · ${t.kicker}`, cardX + 54 * s, cardY + 58 * s, s, p.accent, p.onAccent);
  pageMark(ctx, pageText(d), cardX + cardW - 54 * s, cardY + 68 * s, s, p.sub);
  drawFit(ctx, index === 0 ? t.headline : index === 3 ? "지금 바로 확인하세요" : t.headline, {
    x: W / 2,
    y: cardY + 170 * s,
    maxWidth: cardW - 120 * s,
    maxLines: 3,
    weight: 800,
    maxSize: 80 * s,
    minSize: 42 * s,
    lineHeight: 1.18,
    maxHeight: cardH * 0.3,
    color: p.fg,
    align: "center",
  });
  drawFit(ctx, index === 2 ? (d.c.points[1] || t.body) + (d.c.points[2] ? `\n${d.c.points[2]}` : "") : t.body, {
    x: W / 2,
    y: cardY + 170 * s + cardH * 0.3 + 24 * s,
    maxWidth: cardW - 160 * s,
    maxLines: 4,
    weight: 500,
    maxSize: 32 * s,
    minSize: 22 * s,
    lineHeight: 1.5,
    maxHeight: cardH * 0.28,
    color: p.sub,
    align: "center",
  });
  // 하단 CTA 박스
  const bx = cardX + 70 * s;
  const bw = cardW - 140 * s;
  const bh = 104 * s;
  const by = cardY + cardH - bh - 64 * s;
  fillRR(ctx, bx, by, bw, bh, 22 * s, p.accent);
  drawFit(ctx, t.cta, { x: W / 2, y: by + 34 * s, maxWidth: bw - 40 * s, maxLines: 1, weight: 700, maxSize: 30 * s, minSize: 18 * s, color: p.onAccent, align: "center" });
  footerAccount(ctx, d.c.account || "우리 가게", W / 2, by - 46 * s, s, p.sub, "center");
}

const LAYOUT_FN: Record<CardLayoutKey, (d: DrawCtx) => void> = {
  editorial: drawEditorial,
  band: drawBand,
  frame: drawFrame,
  split: drawSplit,
  stack: drawStack,
  quote: drawQuote,
  magazine: drawMagazine,
  grid: drawGrid,
  minimal: drawMinimal,
  ticket: drawTicket,
};

// ── 공개 진입점 ─────────────────────────────────────────────────────


export interface EngineDrawOptions {
  layout: CardLayoutKey;
  season: CardSeasonKey;
  mood: CardMoodKey;
  industry: CardIndustryKey;
  ratio: CardRatioKey;
  index: number;
  content: CardSetContent;
  photo: Photo;
  accentOverride?: string | null;
  /** 맛보기 잠금 상태면 우하단에 '맛보기' 워터마크 */
  locked?: boolean;
}

export function drawTemplateCard(ctx: CanvasRenderingContext2D, o: EngineDrawOptions): void {
  const { width: W, height: H } = CARD_RATIOS[o.ratio];
  const p = paletteFor(o.industry, o.season, o.mood, o.accentOverride);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  // 기준 스케일: 1080×1350(4:5) → s=1, 1200×900(4:3) → 폭 기준으로 맞춤
  const s = W / 1080;
  const sea = CARD_SEASONS.find((x) => x.key === o.season) ?? CARD_SEASONS[0];
  const t = roleTexts(o.content, o.index, sea.titleDefault);
  // 무드별 제목 굵기(600~900)를 이 카드에만 적용했다가 원래대로 돌립니다.
  headingWeightNow = p.headingWeight;
  LAYOUT_FN[o.layout]({
    ctx,
    W,
    H,
    s,
    p,
    index: o.index,
    c: o.content,
    photo: o.photo,
    seasonKey: o.season,
    industryKey: o.industry,
    t,
    seasonLabel: sea.label,
  });
  headingWeightNow = null;
  if (o.locked) {
    ctx.fillStyle = "rgba(15,23,42,0.55)";
    rr(ctx, W - 190 * s, H - 62 * s, 150 * s, 40 * s, 20 * s);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${20 * s}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("맛보기", W - 115 * s, H - 41 * s);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
  }
  ctx.restore();
}

/** 업종별 기본 샘플 문구(빈 칸을 채워 미리보기에 씁니다) */
export function sampleContentFor(
  industry: CardIndustryKey,
  season: CardSeasonKey,
  account = "온기제과",
): CardSetContent {
  const ind = CARD_INDUSTRIES.find((i) => i.key === industry) ?? CARD_INDUSTRIES[0];
  const sea = CARD_SEASONS.find((s) => s.key === season) ?? CARD_SEASONS[0];
  return {
    label: ind.labelDefault,
    title: sea.titleDefault,
    summary: `${account}가 ${sea.label} 시즌에 가장 자신 있게 권하는 한 가지. 사진과 함께 짧고 선명하게 전해 보세요.`,
    points: ind.pointDefault,
    cta: "DM·예약: @ongi_bakery",
    account,
  };
}
