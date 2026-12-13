"use client";

import { useEffect, useRef, useState } from "react";
import type { CardSlide, WeeklyTopic } from "@/types";

// 카드뉴스 제작기: 표지 → 핵심 포인트 → 마지막 행동 유도, 1~5장 1080×1080 PNG.
// 브라우저 Canvas 만 씁니다(서버·AI 호출 없음). 배지·제목·본문은 직접 고칠 수 있어요.

const SIZE = 1080;
const FONT = `"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif`;

interface Colors {
  bg: string;
  text: string;
  accent: string;
}
type ThemeKey = "navy" | "white" | "mint" | "custom";
const THEMES: Record<
  Exclude<ThemeKey, "custom">,
  Colors & { label: string }
> = {
  navy: {
    label: "다크네이비",
    bg: "#0F172A",
    text: "#FFFFFF",
    accent: "#10B981",
  },
  white: { label: "화이트", bg: "#FFFFFF", text: "#0F172A", accent: "#10B981" },
  mint: { label: "민트", bg: "#10B981", text: "#FFFFFF", accent: "#0F172A" },
};
type PhotoMode = "none" | "background" | "thumb";
const PHOTO_MODES: { key: PhotoMode; label: string }[] = [
  { key: "none", label: "사진 없이" },
  { key: "background", label: "배경으로" },
  { key: "thumb", label: "썸네일로" },
];

/** 배경 밝기에 따라 읽히는 글자색 */
function readableOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lum =
    (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) /
    255;
  return lum > 0.6 ? "#0F172A" : "#FFFFFF";
}

/** 한글은 글자 단위, 영문·숫자는 단어 단위로 줄을 나눕니다. */
function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    const tokens = para.match(/[A-Za-z0-9#@%&.,'’!?-]+|\s+|./gu) ?? [];
    for (const t of tokens) {
      const next = line + t;
      if (ctx.measureText(next).width > maxWidth && line.trim()) {
        lines.push(line.trimEnd());
        line = t.trimStart();
      } else line = next;
    }
    if (line.trim()) lines.push(line.trim());
  }
  if (lines.length <= maxLines) return lines;
  const cut = lines.slice(0, maxLines);
  cut[maxLines - 1] = cut[maxLines - 1].replace(/.{1}$/u, "…");
  return cut;
}

/** 사진을 칸에 꽉 차게(가운데 기준으로 자름) */
function cover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(
    img,
    (img.width - sw) / 2,
    (img.height - sh) / 2,
    sw,
    sh,
    x,
    y,
    w,
    h,
  );
}

interface DrawOptions {
  colors: Colors;
  badge: string;
  slide: CardSlide;
  index: number;
  total: number;
  brandName: string;
  place: string;
  photo: HTMLImageElement | null;
  photoMode: PhotoMode;
}

function draw(canvas: HTMLCanvasElement, o: DrawOptions) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { colors } = o;
  const pad = 96;
  const isCover = o.index === 0;
  const isLast = o.total > 1 && o.index === o.total - 1;

  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, SIZE, SIZE);
  if (o.photo && o.photoMode === "background") {
    cover(ctx, o.photo, 0, 0, SIZE, SIZE);
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(40, 40, SIZE - 80, SIZE - 80);

  // 왼쪽 상단 배지
  if (o.badge.trim()) {
    ctx.font = `700 34px ${FONT}`;
    const label = wrap(ctx, o.badge, SIZE - pad * 2 - 200, 1)[0] ?? "";
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.roundRect(pad, pad + 10, ctx.measureText(label).width + 56, 68, 34);
    ctx.fill();
    ctx.fillStyle = readableOn(colors.accent);
    ctx.textBaseline = "middle";
    ctx.fillText(label, pad + 28, pad + 44);
  }
  ctx.textBaseline = "alphabetic";
  if (o.total > 1) {
    ctx.font = `700 32px ${FONT}`;
    ctx.fillStyle = colors.text;
    ctx.textAlign = "right";
    ctx.fillText(`${o.index + 1} / ${o.total}`, SIZE - pad, pad + 56);
    ctx.textAlign = "left";
  }

  // 썸네일 사진
  const thumb = o.photoMode === "thumb" ? o.photo : null;
  const top = thumb ? 650 : 260;
  if (thumb) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad, 230, SIZE - pad * 2, 380, 32);
    ctx.clip();
    cover(ctx, thumb, pad, 230, SIZE - pad * 2, 380);
    ctx.restore();
  }

  // 제목 + 본문: 남은 칸에 들어가도록 글자 크기를 줄입니다.
  const bottom = SIZE - pad - 120;
  let size = isCover ? (thumb ? 68 : 92) : thumb ? 56 : 72;
  let titleLines: string[] = [];
  let bodyLines: string[] = [];
  let bodySize = 40;
  let blockH = 0;
  for (;;) {
    bodySize = Math.max(28, Math.round(size * 0.55));
    ctx.font = `800 ${size}px ${FONT}`;
    titleLines = wrap(ctx, o.slide.title, SIZE - pad * 2, thumb ? 2 : 4);
    ctx.font = `500 ${bodySize}px ${FONT}`;
    bodyLines = o.slide.body.trim()
      ? wrap(ctx, o.slide.body, SIZE - pad * 2, thumb ? 3 : 6)
      : [];
    blockH =
      titleLines.length * size * 1.3 +
      (bodyLines.length ? 24 + bodyLines.length * bodySize * 1.5 : 0);
    if (blockH <= bottom - top || size <= 40) break;
    size -= 6;
  }
  let y = top + Math.max(0, (bottom - top - blockH) / 2) + size;

  if (!thumb) {
    ctx.fillStyle = colors.accent;
    ctx.fillRect(pad, y - size - 36, 120, 12);
  }
  ctx.fillStyle = colors.text;
  ctx.font = `800 ${size}px ${FONT}`;
  for (const l of titleLines) {
    ctx.fillText(l, pad, y);
    y += size * 1.3;
  }
  if (bodyLines.length) {
    y += 24 - size * 0.3 + bodySize * 0.3;
    ctx.font = `500 ${bodySize}px ${FONT}`;
    ctx.globalAlpha = 0.85;
    for (const l of bodyLines) {
      ctx.fillText(l, pad, y);
      y += bodySize * 1.5;
    }
    ctx.globalAlpha = 1;
  }

  // 하단: 가게 이름 · 지역 / 넘기기 표시
  ctx.fillStyle = colors.text;
  ctx.font = `800 46px ${FONT}`;
  ctx.fillText(o.brandName, pad, SIZE - pad - 40);
  if (o.place) {
    ctx.font = `500 30px ${FONT}`;
    ctx.globalAlpha = 0.7;
    ctx.fillText(o.place, pad, SIZE - pad + 4);
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = "right";
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(
    isLast || o.total === 1 ? "●" : "넘겨 보기 →",
    SIZE - pad,
    SIZE - pad + 4,
  );
  ctx.textAlign = "left";
}

/** 글감의 카드 문구(없으면 제목·이유·한 문장으로 만듭니다). 항상 5칸. */
function baseSlides(
  topic: WeeklyTopic | null,
  statement: string,
  brandName: string,
): CardSlide[] {
  if (topic?.cards && topic.cards.length >= 5) return topic.cards.slice(0, 5);
  return [
    { title: topic?.title ?? statement, body: topic?.why ?? "" },
    { title: "이런 고민, 있으셨나요?", body: "" },
    { title: "우리가 지키는 것", body: statement },
    { title: "직접 확인해 보세요", body: "" },
    { title: "저장해 두고 들러 주세요", body: `${brandName}에서 기다릴게요` },
  ];
}

/** n장: 표지 + 가운데 포인트 + 마지막(행동 유도) */
function pickIndexes(n: number): number[] {
  if (n === 1) return [0];
  return [0, ...[1, 2, 3].slice(0, n - 2), 4];
}

function download(
  canvas: HTMLCanvasElement | null,
  name: string,
  onFail: () => void,
) {
  canvas?.toBlob((blob) => {
    if (!blob) return onFail();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

const field =
  "w-full rounded-lg border border-line bg-white px-3 py-2 text-[14px] focus:border-navy focus:outline-none";
const chipBtn = (on: boolean) =>
  `flex h-10 items-center gap-2 rounded-lg border bg-white px-3 text-[14px] font-semibold shadow-sm ${on ? "border-navy ring-1 ring-navy" : "border-line"}`;

export default function BrandCardMaker({
  brandName,
  place,
  statement,
  topics,
  photo,
  className,
}: {
  brandName: string;
  place: string;
  statement: string;
  topics: WeeklyTopic[];
  photo: string | null;
  className: string;
}) {
  const sources = [
    ...topics.map((t, i) => ({
      key: `t${i}`,
      label: `글감 ${i + 1}: ${t.title}`,
      badge: "이번 주 이야기",
      topic: t,
    })),
    ...(statement
      ? [
          {
            key: "s",
            label: "우리 가게 한 문장",
            badge: "우리 가게 한 문장",
            topic: null,
          },
        ]
      : []),
  ];
  const [pick, setPick] = useState(sources[0]?.key ?? "s");
  const source = sources.find((s) => s.key === pick) ?? sources[0];
  const [count, setCount] = useState(3);
  const [theme, setTheme] = useState<ThemeKey>("navy");
  const [custom, setCustom] = useState({ bg: "#1e293b", accent: "#f59e0b" });
  const [mode, setMode] = useState<PhotoMode>("background");
  const [img, setImg] = useState<{ src: string; el: HTMLImageElement } | null>(
    null,
  );
  // 직접 고친 값만 따로 둡니다(글감별).
  const [badges, setBadges] = useState<Record<string, string>>({});
  const [edits, setEdits] = useState<Record<string, CardSlide>>({});
  const [failed, setFailed] = useState(false);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);

  useEffect(() => {
    if (!photo) return;
    let alive = true;
    const el = new Image();
    el.onload = () => {
      if (alive) setImg({ src: photo, el });
    };
    el.src = photo;
    return () => {
      alive = false;
    };
  }, [photo]);

  const colors: Colors =
    theme === "custom"
      ? { bg: custom.bg, accent: custom.accent, text: readableOn(custom.bg) }
      : THEMES[theme];
  const badge = badges[pick] ?? source?.badge ?? "";
  const base = baseSlides(source?.topic ?? null, statement, brandName);
  const indexes = pickIndexes(count);
  const slides = indexes.map((i) => edits[`${pick}:${i}`] ?? base[i]);
  const usePhoto = img && img.src === photo ? img.el : null;

  // 입력이 바뀔 때마다 모든 미리보기를 다시 그립니다(웹 글꼴이 늦게 오면 한 번 더).
  useEffect(() => {
    const render = () =>
      slides.forEach((slide, i) => {
        const c = canvases.current[i];
        if (!c) return;
        draw(c, {
          colors,
          badge,
          slide,
          index: i,
          total: slides.length,
          brandName,
          place,
          photo: usePhoto,
          photoMode: mode,
        });
      });
    render();
    document.fonts?.ready.then(render).catch(() => {});
  });

  const safeName = brandName.replace(/[\\/:*?"<>|\s]+/g, "_");
  const save = (i: number) =>
    download(canvases.current[i], `${safeName}-카드-${i + 1}.png`, () =>
      setFailed(true),
    );
  const saveAll = () =>
    slides.forEach((_, i) => setTimeout(() => save(i), i * 400));
  const editSlide = (i: number, patch: Partial<CardSlide>) =>
    setEdits((e) => ({
      ...e,
      [`${pick}:${indexes[i]}`]: { ...slides[i], ...patch },
    }));

  return (
    <section aria-label="브랜드 카드 이미지 제작기" className={className}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-soft text-[15px] font-bold text-mint-strong">
          2
        </span>
        <h2 className="text-[19px] font-bold">브랜드 카드뉴스 제작기</h2>
        <span className="text-[13px] text-ink/50">
          1080×1080 · 표지 → 핵심 → 행동 안내
        </span>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <label className="block">
          <span className="text-[14px] font-bold">문구 가져오기</span>
          <select
            value={pick}
            onChange={(e) => setPick(e.target.value)}
            className={`${field} mt-2 h-10`}
          >
            {sources.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[14px] font-bold">왼쪽 위 배지 글자</span>
          <input
            value={badge}
            maxLength={20}
            onChange={(e) =>
              setBadges((b) => ({ ...b, [pick]: e.target.value }))
            }
            className={`${field} mt-2 h-10`}
          />
        </label>
        <fieldset>
          <legend className="text-[14px] font-bold">장수</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={count === n}
                onClick={() => setCount(n)}
                className={chipBtn(count === n)}
              >
                {n}장
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-[14px] font-bold">올린 사진</legend>
          {photo ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {PHOTO_MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={mode === m.key}
                  onClick={() => setMode(m.key)}
                  className={chipBtn(mode === m.key)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[13px] text-ink/55">
              위에서 사진을 올리면 카드 배경이나 썸네일로 넣을 수 있어요.
            </p>
          )}
        </fieldset>
        <fieldset className="md:col-span-2">
          <legend className="text-[14px] font-bold">테마</legend>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {(Object.keys(THEMES) as (keyof typeof THEMES)[]).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={theme === k}
                onClick={() => setTheme(k)}
                className={chipBtn(theme === k)}
              >
                <span
                  className="h-4 w-4 rounded-full border border-line"
                  style={{ background: THEMES[k].bg }}
                />
                {THEMES[k].label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={theme === "custom"}
              onClick={() => setTheme("custom")}
              className={chipBtn(theme === "custom")}
            >
              직접 색 고르기
            </button>
            {theme === "custom" &&
              (["bg", "accent"] as const).map((k) => (
                <label
                  key={k}
                  className="flex items-center gap-2 text-[13px] font-semibold"
                >
                  {k === "bg" ? "배경색" : "포인트색"}
                  <input
                    type="color"
                    value={custom[k]}
                    onChange={(e) =>
                      setCustom((c) => ({ ...c, [k]: e.target.value }))
                    }
                    className="h-10 w-12 cursor-pointer rounded border border-line bg-white p-1"
                  />
                </label>
              ))}
          </div>
        </fieldset>
      </div>

      <ol className="mt-6 grid gap-5 sm:grid-cols-2">
        {slides.map((slide, i) => {
          const role =
            i === 0
              ? "표지"
              : i === slides.length - 1
                ? "마지막 안내"
                : `핵심 ${i}`;
          return (
            <li key={`${pick}-${indexes[i]}`} className="flex flex-col gap-2">
              <canvas
                ref={(el) => {
                  canvases.current[i] = el;
                }}
                width={SIZE}
                height={SIZE}
                role="img"
                aria-label={`${i + 1}번 카드 미리보기: ${slide.title} ${slide.body}`}
                className="aspect-square w-full rounded-xl border border-line shadow-sm"
              />
              <span className="text-[12px] font-semibold text-mint-strong">
                {i + 1}장 · {role}
              </span>
              <input
                aria-label={`${i + 1}장 제목`}
                value={slide.title}
                maxLength={60}
                onChange={(e) => editSlide(i, { title: e.target.value })}
                className={field}
              />
              <textarea
                aria-label={`${i + 1}장 본문`}
                value={slide.body}
                maxLength={160}
                rows={3}
                placeholder="본문(선택)"
                onChange={(e) => editSlide(i, { body: e.target.value })}
                className={`${field} resize-none`}
              />
              <button
                type="button"
                onClick={() => save(i)}
                className="h-10 rounded-lg border border-line bg-white text-[14px] font-semibold shadow-sm hover:bg-bg"
              >
                {i + 1}장 PNG 저장
              </button>
            </li>
          );
        })}
      </ol>

      {slides.length > 1 && (
        <button
          type="button"
          onClick={saveAll}
          className="mt-5 h-12 w-full rounded-xl bg-navy text-[16px] font-bold text-white shadow-sm hover:bg-slate-800"
        >
          {slides.length}장 모두 PNG 저장
        </button>
      )}
      {failed && (
        <p className="mt-2 text-[13px] text-red-700">
          이미지를 만들지 못했어요. 다시 눌러 주세요.
        </p>
      )}
    </section>
  );
}
