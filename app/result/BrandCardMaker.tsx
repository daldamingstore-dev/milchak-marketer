"use client";

import { useEffect, useRef, useState } from "react";

// 6) 브랜드 카드 이미지 제작기: 가게 이름 + 추천 글감(또는 한 문장)으로 1080×1080 PNG 를 그립니다.
// 브라우저 Canvas 만 씁니다(서버·AI 호출 없음).

const SIZE = 1080;
const FONT = `"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif`;

type ThemeKey = "navy" | "white" | "mint";
const THEMES: Record<
  ThemeKey,
  {
    label: string;
    bg: string;
    text: string;
    sub: string;
    accent: string;
    chip: string;
    chipText: string;
  }
> = {
  navy: {
    label: "다크네이비",
    bg: "#0F172A",
    text: "#FFFFFF",
    sub: "rgba(255,255,255,0.65)",
    accent: "#10B981",
    chip: "#10B981",
    chipText: "#0F172A",
  },
  white: {
    label: "화이트",
    bg: "#FFFFFF",
    text: "#0F172A",
    sub: "#64748B",
    accent: "#10B981",
    chip: "#0F172A",
    chipText: "#FFFFFF",
  },
  mint: {
    label: "민트",
    bg: "#10B981",
    text: "#FFFFFF",
    sub: "rgba(255,255,255,0.8)",
    accent: "#0F172A",
    chip: "#0F172A",
    chipText: "#FFFFFF",
  },
};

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
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].replace(/.{1}$/u, "…");
    return cut;
  }
  return lines;
}

function draw(
  canvas: HTMLCanvasElement,
  opts: {
    theme: ThemeKey;
    brandName: string;
    place: string;
    headline: string;
    label: string;
  },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const t = THEMES[opts.theme];
  const pad = 96;

  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // 테두리 장식
  ctx.strokeStyle = t.accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(40, 40, SIZE - 80, SIZE - 80);

  // 상단: 라벨 칩
  ctx.font = `700 34px ${FONT}`;
  const chipW = ctx.measureText(opts.label).width + 56;
  ctx.fillStyle = t.chip;
  ctx.beginPath();
  ctx.roundRect(pad, pad + 10, chipW, 68, 34);
  ctx.fill();
  ctx.fillStyle = t.chipText;
  ctx.textBaseline = "middle";
  ctx.fillText(opts.label, pad + 28, pad + 44);

  // 본문: 추천 문구
  ctx.fillStyle = t.text;
  ctx.textBaseline = "alphabetic";
  let fontSize = 92;
  let lines: string[] = [];
  for (; fontSize >= 60; fontSize -= 8) {
    ctx.font = `800 ${fontSize}px ${FONT}`;
    lines = wrap(ctx, opts.headline, SIZE - pad * 2, 5);
    if (lines.length <= 4) break;
  }
  const lineH = fontSize * 1.32;
  const blockH = lines.length * lineH;
  let y = SIZE / 2 - blockH / 2 + fontSize * 0.4;
  // 강조 막대
  ctx.fillStyle = t.accent;
  ctx.fillRect(pad, y - fontSize - 34, 120, 12);
  ctx.fillStyle = t.text;
  for (const l of lines) {
    ctx.fillText(l, pad, y);
    y += lineH;
  }

  // 하단: 가게 이름 · 지역
  ctx.font = `800 56px ${FONT}`;
  ctx.fillStyle = t.text;
  ctx.fillText(opts.brandName, pad, SIZE - pad - 54);
  if (opts.place) {
    ctx.font = `500 34px ${FONT}`;
    ctx.fillStyle = t.sub;
    ctx.fillText(opts.place, pad, SIZE - pad);
  }
  // 오른쪽 아래 점
  ctx.fillStyle = t.accent;
  ctx.beginPath();
  ctx.arc(SIZE - pad - 18, SIZE - pad - 12, 18, 0, Math.PI * 2);
  ctx.fill();
}

export default function BrandCardMaker({
  brandName,
  place,
  statement,
  topics,
  className,
}: {
  brandName: string;
  place: string;
  statement: string;
  topics: string[];
  className: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [theme, setTheme] = useState<ThemeKey>("navy");
  const options = [
    ...topics.map((t, i) => ({
      key: `t${i}`,
      label: `글감 ${i + 1}`,
      chip: "이번 주 이야기",
      text: t,
    })),
    ...(statement
      ? [
          {
            key: "s",
            label: "한 문장",
            chip: "우리 가게 한 문장",
            text: statement,
          },
        ]
      : []),
  ];
  const [pick, setPick] = useState(options[0]?.key ?? "s");
  const chosen = options.find((o) => o.key === pick) ?? options[0];
  const [saved, setSaved] = useState<"idle" | "fail">("idle");

  const headline = chosen?.text ?? "";
  const chip = chosen?.chip ?? "";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !headline) return;
    // 웹 글꼴이 늦게 오면 한 번 더 그립니다.
    const render = () =>
      draw(canvas, { theme, brandName, place, headline, label: chip });
    render();
    document.fonts?.ready.then(render).catch(() => {});
  }, [theme, brandName, place, headline, chip]);

  function save() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setSaved("fail");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${brandName.replace(/[\\/:*?"<>|\s]+/g, "_")}-브랜드카드-${theme}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSaved("idle");
    }, "image/png");
  }

  return (
    <section aria-label="브랜드 카드 이미지 제작기" className={className}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-soft text-[15px] font-bold text-mint-strong">
          6
        </span>
        <h2 className="text-[19px] font-bold">브랜드 카드 이미지 제작기</h2>
        <span className="text-[13px] text-ink/50">
          1080×1080 · 인스타그램 피드용
        </span>
      </div>

      <div className="mt-5 grid items-start gap-6 md:grid-cols-[minmax(0,420px)_1fr]">
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          className="aspect-square w-full rounded-xl border border-line shadow-sm"
          role="img"
          aria-label={`${brandName} 브랜드 카드 미리보기: ${chosen?.text ?? ""}`}
        />
        <div className="flex flex-col gap-5">
          <fieldset>
            <legend className="text-[14px] font-bold">문구</legend>
            <div className="mt-2 flex flex-col gap-2">
              {options.map((o) => (
                <label
                  key={o.key}
                  className={`flex cursor-pointer gap-3 rounded-xl border p-3 shadow-sm ${pick === o.key ? "border-navy ring-1 ring-navy" : "border-line"} bg-white`}
                >
                  <input
                    type="radio"
                    name="card-text"
                    checked={pick === o.key}
                    onChange={() => setPick(o.key)}
                    className="mt-1 accent-[#0f172a]"
                  />
                  <span>
                    <span className="block text-[12px] font-semibold text-mint-strong">
                      {o.label}
                    </span>
                    <span className="block text-[14px] font-semibold">
                      {o.text}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-[14px] font-bold">테마</legend>
            <div className="mt-2 flex gap-2">
              {(Object.keys(THEMES) as ThemeKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={theme === k}
                  onClick={() => setTheme(k)}
                  className={`flex h-10 items-center gap-2 rounded-lg border px-3 text-[14px] font-semibold shadow-sm ${theme === k ? "border-navy ring-1 ring-navy" : "border-line"} bg-white`}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-line"
                    style={{ background: THEMES[k].bg }}
                  />
                  {THEMES[k].label}
                </button>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            onClick={save}
            className="h-12 rounded-xl bg-navy text-[16px] font-bold text-white shadow-sm hover:bg-slate-800"
          >
            PNG 이미지 저장
          </button>
          {saved === "fail" && (
            <p className="text-[13px] text-red-700">
              이미지를 만들지 못했어요. 다시 눌러 주세요.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
