"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CARD_INDUSTRIES,
  CARD_LAYOUTS,
  CARD_MOODS,
  CARD_SEASONS,
  QUICK_MOODS,
  TOTAL_CARD_TEMPLATES,
  drawTemplateCard,
  sampleContentFor,
  type CardIndustryKey,
  type CardLayoutKey,
  type CardMoodKey,
  type CardSeasonKey,
} from "@/lib/cardNewsEngine";
import {
  CARD_RATIOS,
  CARD_ROLES,
  safeFileName,
  type CardRatioKey,
  type CardSetContent,
} from "@/lib/cardTemplates";
import { openPaywall } from "@/lib/useEntitlement";
import { recommendCardIndustry } from "@/lib/designMapping";
import { readStoreMemory } from "@/lib/storeMemory";

// 카드뉴스 템플릿 500종 모듈형 Canvas 엔진 (만들기 › 사진→6대 채널 원고·카드)
// 레이아웃 골격 10종 × 계절·시즌 5종 × 분위기·팔레트 10종 = 500종.
// 업종 필터(외식·카페 / 뷰티·시술 / 강사·전문가 / 쇼핑몰) + 계절·시즌 + 분위기를 고르고,
// 문구·브랜드 색상을 실시간 편집해 4장(표지→포인트→CTA)을 PNG 로 일괄 저장합니다.
// 잠긴 계정(맛보기)에서는 샘플 '온기제과'로만 미리보고 PNG 저장·복사는 쿠폰 모달을 엽니다.

const field =
  "w-full rounded-lg border border-line bg-white px-3 py-2 text-[13.5px] focus:border-navy focus:outline-none focus:ring-2 focus:ring-mint/30 disabled:bg-slate-50 disabled:text-ink/60";

const ACCENTS: { name: string; color: string | null }[] = [
  { name: "업종 기본", color: null },
  { name: "에메랄드", color: "#10B981" },
  { name: "오렌지", color: "#EA580C" },
  { name: "핑크", color: "#DB2777" },
  { name: "블루", color: "#2563EB" },
  { name: "퍼플", color: "#7C3AED" },
  { name: "레드", color: "#DC2626" },
  { name: "골드", color: "#B45309" },
];

function download(
  canvas: HTMLCanvasElement | null,
  name: string,
  onFail: () => void,
) {
  canvas?.toBlob((blob) => {
    if (!blob) {
      onFail();
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, "image/png");
}

function LayoutGlyph({ k }: { k: CardLayoutKey }) {
  // 레이아웃 골격을 나타내는 미니 도형 (캔버스 대신 가벼운 CSS)
  switch (k) {
    case "editorial":
      return (
        <span className="flex h-full w-full flex-col gap-0.5">
          <span className="h-1/2 w-full rounded-sm bg-current opacity-25" />
          <span className="h-1.5 w-3/4 rounded-sm bg-current" />
          <span className="h-1 w-1/2 rounded-sm bg-current opacity-50" />
        </span>
      );
    case "band":
      return (
        <span className="flex h-full w-full flex-col gap-0.5">
          <span className="h-1/3 w-full rounded-sm bg-current" />
          <span className="mt-0.5 h-1.5 w-2/3 rounded-sm bg-current opacity-60" />
          <span className="h-1/2 w-full rounded-sm bg-current opacity-20" />
        </span>
      );
    case "frame":
      return (
        <span className="flex h-full w-full items-center justify-center rounded-sm border-2 border-current">
          <span className="h-1/2 w-1/2 rounded-t-full bg-current opacity-40" />
        </span>
      );
    case "split":
      return (
        <span className="flex h-full w-full flex-col gap-0.5">
          <span className="h-1.5 w-2/3 rounded-sm bg-current" />
          <span className="h-1 w-1/2 rounded-sm bg-current opacity-50" />
          <span className="mt-auto h-1/2 w-full rounded-sm bg-current opacity-25" />
        </span>
      );
    case "stack":
      return (
        <span className="flex h-full w-full flex-col justify-center gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-sm bg-current" />
              <span className="h-1 flex-1 rounded-sm bg-current opacity-40" />
            </span>
          ))}
        </span>
      );
    case "quote":
      return (
        <span className="flex h-full w-full flex-col items-center justify-center gap-0.5">
          <span className="text-[14px] leading-none font-black">“</span>
          <span className="h-1.5 w-3/4 rounded-sm bg-current opacity-60" />
          <span className="h-1 w-1/2 rounded-sm bg-current opacity-40" />
          <span className="mt-1 h-3 w-3 rounded-full bg-current opacity-50" />
        </span>
      );
    case "magazine":
      return (
        <span className="relative flex h-full w-full flex-col justify-end rounded-sm bg-current p-1 opacity-80">
          <span className="h-1.5 w-3/4 rounded-sm bg-white" />
          <span className="mt-0.5 h-1 w-1/2 rounded-sm bg-white/70" />
        </span>
      );
    case "grid":
      return (
        <span className="grid h-full w-full grid-cols-2 gap-0.5">
          <span className="rounded-sm bg-current opacity-70" />
          <span className="rounded-sm bg-current opacity-30" />
          <span className="rounded-sm bg-current opacity-30" />
          <span className="rounded-sm bg-current opacity-70" />
        </span>
      );
    case "minimal":
      return (
        <span className="flex h-full w-full flex-col gap-1 pt-1">
          <span className="h-0.5 w-1/4 rounded-sm bg-current" />
          <span className="h-1.5 w-3/4 rounded-sm bg-current" />
          <span className="h-1 w-1/2 rounded-sm bg-current opacity-45" />
          <span className="mt-auto ml-auto h-1/3 w-1/3 rounded-sm bg-current opacity-25" />
        </span>
      );
    default:
      return (
        <span className="flex h-full w-full items-center justify-center rounded-sm border border-dashed border-current">
          <span className="h-2 w-2/3 rounded-sm bg-current opacity-60" />
        </span>
      );
  }
}

export default function CardSetMaker({
  value,
  onChange,
  photo,
  locked = false,
  className = "",
}: {
  value: CardSetContent;
  onChange: (patch: Partial<CardSetContent>) => void;
  photo: string | null;
  /** 맛보기 잠금: 샘플 문구·워터마크로만 미리보고 PNG 저장 불가 */
  locked?: boolean;
  className?: string;
}) {
  const [industry, setIndustry] = useState<CardIndustryKey>("food");
  // 내 가게 기억 카드 업종에서 자동으로 고른 값 (수동으로 바꾸면 배지가 사라집니다)
  const [industryAuto, setIndustryAuto] = useState<{ key: CardIndustryKey; from: string } | null>(null);
  const [season, setSeason] = useState<CardSeasonKey>("spring");
  const [mood, setMood] = useState<CardMoodKey>("clean");
  const [layout, setLayout] = useState<CardLayoutKey>("editorial");
  const [accent, setAccent] = useState<string | null>(null);
  const [ratio, setRatio] = useState<CardRatioKey>("story");
  const [img, setImg] = useState<{ src: string; el: HTMLImageElement } | null>(null);
  const [failed, setFailed] = useState(false);
  const [savedFlash, setSavedFlash] = useState("");
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const { width: W, height: H } = CARD_RATIOS[ratio];

  // 업종 기본값: 기억 카드의 업종 글(카페·뷰티·공방·교육·헬스 등)에서 자동 선택합니다.
  useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => {
      if (!alive) return;
      const rec = recommendCardIndustry(readStoreMemory().industry);
      if (rec) {
        setIndustry(rec.key);
        setIndustryAuto(rec);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  // 잠긴 맛보기는 업종·시즌 기본 샘플 문구로 보여 줍니다.
  const shownContent = useMemo<CardSetContent>(() => {
    if (!locked) return value;
    return sampleContentFor(industry, season, value.account || "온기제과");
  }, [locked, value, industry, season]);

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

  const usePhoto = img && img.src === photo ? img.el : null;
  const points = [0, 1, 2].map((i) => shownContent.points[i] ?? "");

  // 문구·템플릿·비율·색이 바뀔 때마다 4장을 다시 그립니다(웹 글꼴 늦게 오면 한 번 더).
  useEffect(() => {
    const render = () => {
      for (let i = 0; i < 4; i += 1) {
        const c = canvases.current[i];
        if (!c) continue;
        const ctx = c.getContext("2d");
        if (!ctx) continue;
        drawTemplateCard(ctx, {
          layout,
          season,
          mood,
          industry,
          ratio,
          index: i,
          content: { ...shownContent, points },
          photo: usePhoto,
          accentOverride: accent,
          locked,
        });
      }
    };
    render();
    document.fonts?.ready.then(render).catch(() => {});
  });

  const layoutMeta = CARD_LAYOUTS.find((l) => l.key === layout)!;
  const seasonMeta = CARD_SEASONS.find((s) => s.key === season)!;
  const moodMeta = CARD_MOODS.find((m) => m.key === mood)!;
  const safeName = safeFileName(shownContent.account || "우리가게");
  const ratioName = ratio === "story" ? "인스타4x5" : "블로그4x3";

  const save = (i: number) => {
    if (locked) {
      openPaywall("카드뉴스 PNG 저장은 초대 쿠폰으로 체험 중인 계정(또는 유료 구독자)만 쓸 수 있어요.");
      return;
    }
    download(
      canvases.current[i],
      `${safeName}-${layout}-${season}-${mood}-${ratioName}-${i + 1}.png`,
      () => setFailed(true),
    );
  };
  const saveAll = () => {
    if (locked) {
      openPaywall("카드뉴스 PNG 4장 일괄 저장은 초대 쿠폰으로 체험 중인 계정만 쓸 수 있어요.");
      return;
    }
    setFailed(false);
    setSavedFlash("4장 PNG 를 저장하는 중…");
    for (let i = 0; i < 4; i += 1) setTimeout(() => save(i), i * 450);
    setTimeout(() => setSavedFlash(""), 2600);
  };

  const setPoint = (i: number, text: string) => {
    if (locked) return;
    const next = [...points];
    next[i] = text;
    onChange({ points: next });
  };

  const aspectClass = ratio === "story" ? "aspect-[4/5]" : "aspect-[4/3]";
  const filterCount = 10; // 선택한 계절·분위기 조합에서 레이아웃 10종

  return (
    <section aria-label="카드뉴스 템플릿 500종 만들기" className={className}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-soft text-[14px] font-bold text-mint-strong">
          2
        </span>
        <h2 className="text-[19px] font-extrabold">카드뉴스 템플릿 500종 자동 만들기</h2>
        <span className="rounded-full bg-night px-2.5 py-0.5 text-[11px] font-bold text-mint tabular-nums">
          10 레이아웃 × 5 시즌 × 10 무드 = {TOTAL_CARD_TEMPLATES}종
        </span>
      </div>
      <p className="mt-1 text-[13px] leading-relaxed text-ink/60">
        업종·계절·분위기를 고르면 그 조합의 레이아웃 10종이 나와요. 분위기 10종은 배경·대비·포인트 색·제목
        굵기가 실제로 달라요. 문구와 브랜드 색을 고치면 아래 카드에 바로 반영되고, 4장(표지 → 포인트 → CTA)을
        PNG 로 저장합니다.
      </p>
      {locked && (
        <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-900">
          맛보기 · 샘플 가게 문구로 미리 보는 중이에요. 내 문구로 편집하고 PNG 로 저장하려면
          초대 쿠폰을 입력하세요.
        </p>
      )}

      {/* 필터 1: 업종 */}
      <fieldset className="mt-4">
        <legend className="flex flex-wrap items-center gap-2 text-[12.5px] font-bold text-ink/70">
          업종
          {industryAuto && (
            <span className="rounded-full bg-mint-soft px-2 py-0.5 text-[10.5px] font-bold text-mint-strong">
              내 가게 업종 자동 선택 · {industryAuto.from}
            </span>
          )}
        </legend>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {CARD_INDUSTRIES.map((i) => {
            const on = i.key === industry;
            return (
              <button
                key={i.key}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setIndustry(i.key);
                  setIndustryAuto(null);
                }}
                className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border px-2 text-[12.5px] font-semibold transition ${
                  on ? "border-navy bg-navy text-white shadow-sm" : "border-line bg-white text-ink/65 hover:bg-slate-50"
                }`}
              >
                <span aria-hidden>{i.emoji}</span>
                {i.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 필터 2: 계절·시즌 */}
      <fieldset className="mt-3">
        <legend className="text-[12.5px] font-bold text-ink/70">계절 · 시즌</legend>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {CARD_SEASONS.map((s) => {
            const on = s.key === season;
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={on}
                onClick={() => setSeason(s.key)}
                className={`inline-flex h-9 items-center gap-1 rounded-full border px-3.5 text-[12.5px] font-semibold transition ${
                  on ? "border-navy bg-navy text-white shadow-sm" : "border-line bg-white text-ink/65 hover:bg-slate-50"
                }`}
              >
                <span aria-hidden>{s.emoji}</span>
                {s.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 필터 3: 분위기 · 오늘 분위기는? 빠른 4버튼 + 10종 팔레트 */}
      <fieldset className="mt-3">
        <legend className="text-[12.5px] font-bold text-ink/70">분위기 · 팔레트 10종</legend>
        <p className="mt-2 text-[12px] font-bold text-ink/65">
          오늘 분위기는? <span className="font-semibold text-ink/45">빠른 선택 4가지</span>
        </p>
        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
          {QUICK_MOODS.map((key) => {
            const m = CARD_MOODS.find((x) => x.key === key);
            if (!m) return null;
            const on = m.key === mood;
            return (
              <button
                key={m.key}
                type="button"
                aria-pressed={on}
                onClick={() => setMood(m.key)}
                className={`h-10 rounded-xl border text-[13px] font-bold transition ${
                  on ? "border-rose bg-rose text-white shadow-sm" : "border-line bg-white text-ink hover:bg-slate-50"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {CARD_MOODS.map((m) => {
            const on = m.key === mood;
            return (
              <button
                key={m.key}
                type="button"
                aria-pressed={on}
                onClick={() => setMood(m.key)}
                className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                  on ? "border-navy bg-navy text-white shadow-sm" : "border-line bg-white text-ink hover:bg-slate-50"
                }`}
              >
                <span className="text-[12.5px] font-bold">{m.label}</span>
                <span className={`text-[10.5px] leading-snug ${on ? "text-white/65" : "text-ink/45"}`}>
                  {m.desc}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 레이아웃 10종 (현재 조합) */}
      <fieldset className="mt-3">
        <legend className="flex flex-wrap items-center gap-2 text-[12.5px] font-bold text-ink/70">
          레이아웃 골격 10종
          <span className="rounded-full bg-mint-soft px-2 py-0.5 text-[10.5px] font-bold text-mint-strong tabular-nums">
            현재 조건 {filterCount}종 · 전체 {TOTAL_CARD_TEMPLATES}종
          </span>
        </legend>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
          {CARD_LAYOUTS.map((l) => {
            const on = l.key === layout;
            return (
              <button
                key={l.key}
                type="button"
                aria-pressed={on}
                onClick={() => setLayout(l.key)}
                className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                  on ? "border-navy bg-navy text-white shadow-sm" : "border-line bg-white text-ink hover:bg-slate-50"
                }`}
              >
                <span
                  className={`block h-10 w-8 shrink-0 rounded-md border p-1 ${
                    on ? "border-white/25 bg-white/10 text-mint" : "border-line bg-slate-50 text-ink/70"
                  }`}
                  aria-hidden
                >
                  <LayoutGlyph k={l.key} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] leading-tight font-bold">{l.label}</span>
                  <span className={`block text-[10px] leading-snug ${on ? "text-white/60" : "text-ink/45"}`}>
                    {l.desc}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 포인트 색상 + 내 가게 브랜드 색 1클릭 커스텀 */}
      <fieldset className="mt-3">
        <legend className="flex flex-wrap items-center gap-2 text-[12.5px] font-bold text-ink/70">
          포인트 색상 (실시간)
          <span className="font-semibold text-ink/45">내 가게 브랜드 색 1클릭 커스텀</span>
        </legend>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-navy bg-white px-2.5 text-[11.5px] font-bold text-ink">
            <input
              type="color"
              value={accent ?? CARD_INDUSTRIES.find((i) => i.key === industry)?.accent ?? "#10B981"}
              onChange={(e) => setAccent(e.target.value)}
              aria-label="내 가게 브랜드 색 고르기"
              className="h-5 w-5 cursor-pointer rounded-full border border-black/10 bg-transparent p-0"
            />
            내 브랜드 색
            <span className="font-mono text-[10.5px] font-semibold text-ink/55">{accent ?? "업종 기본"}</span>
          </label>
          <button
            type="button"
            onClick={() => setAccent(null)}
            disabled={accent === null}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-line bg-white px-2.5 text-[11.5px] font-semibold text-ink/65 transition hover:bg-slate-50 disabled:opacity-40"
          >
            ↺ 초기화
          </button>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {ACCENTS.map((a) => {
            const on = a.color === accent;
            return (
              <button
                key={a.name}
                type="button"
                aria-pressed={on}
                onClick={() => setAccent(a.color)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-semibold transition ${
                  on ? "border-navy bg-navy text-white" : "border-line bg-white text-ink/65 hover:bg-slate-50"
                }`}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-black/10"
                  style={{
                    background:
                      a.color ??
                      (CARD_INDUSTRIES.find((i) => i.key === industry)?.accent ?? "#10B981"),
                  }}
                  aria-hidden
                />
                {a.name}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 비율 2종 */}
      <fieldset className="mt-3">
        <legend className="text-[12.5px] font-bold text-ink/70">이미지 비율</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          {(Object.keys(CARD_RATIOS) as CardRatioKey[]).map((k) => {
            const r = CARD_RATIOS[k];
            const on = ratio === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => setRatio(k)}
                className={`flex flex-col rounded-xl border px-3 py-2 text-left ${
                  on ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:bg-slate-50"
                }`}
              >
                <span className="text-[12.5px] font-bold">{r.label}</span>
                <span className={`text-[10.5px] ${on ? "text-white/65" : "text-ink/45"}`}>
                  {r.note}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 문구 직접 수정 */}
      <div className="mt-4 rounded-2xl border border-line bg-slate-50 p-4">
        <p className="text-[13px] font-bold">문구 직접 수정 (실시간)</p>
        <p className="mt-0.5 text-[11.5px] text-ink/55">
          라벨·메인 제목·본문 요약·핵심 포인트·하단 CTA·계정명을 고치면 카드가 바로
          바뀝니다.
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/65">
              왼쪽 위 작은 라벨
            </span>
            <input
              value={shownContent.label}
              disabled={locked}
              maxLength={16}
              onChange={(e) => onChange({ label: e.target.value })}
              placeholder="예) 오늘의 추천"
              className={field}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/65">
              계정명 · 가게 이름
            </span>
            <input
              value={shownContent.account}
              disabled={locked}
              maxLength={30}
              onChange={(e) => onChange({ account: e.target.value })}
              placeholder="예) 온기제과"
              className={field}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/65">
              메인 제목 (표지 후킹)
            </span>
            <textarea
              value={shownContent.title}
              disabled={locked}
              maxLength={48}
              rows={2}
              onChange={(e) => onChange({ title: e.target.value })}
              placeholder="예) 출근길 3분이 아까운 분께"
              className={`${field} resize-none`}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/65">
              본문 요약 (1~2문장)
            </span>
            <textarea
              value={shownContent.summary}
              disabled={locked}
              maxLength={140}
              rows={2}
              onChange={(e) => onChange({ summary: e.target.value })}
              placeholder="예) 모바일 주문 후 평균 3분 픽업. 바쁜 아침에도 줄 서지 마세요."
              className={`${field} resize-none`}
            />
          </label>
          {[0, 1, 2].map((i) => (
            <label key={i} className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-ink/65">
                핵심 포인트 {i + 1}
              </span>
              <input
                value={shownContent.points[i] ?? ""}
                disabled={locked}
                maxLength={44}
                onChange={(e) => setPoint(i, e.target.value)}
                placeholder={
                  i === 0
                    ? "예) 모바일 주문 후 3분 픽업"
                    : i === 1
                      ? "예) 매일 아침 직접 굽는 소금빵"
                      : "예) 출근길 7시 오픈"
                }
                className={field}
              />
            </label>
          ))}
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/65">
              하단 CTA · 예약 안내
            </span>
            <input
              value={shownContent.cta}
              disabled={locked}
              maxLength={52}
              onChange={(e) => onChange({ cta: e.target.value })}
              placeholder="예) DM·예약: @온기제과"
              className={field}
            />
          </label>
        </div>
      </div>

      {/* 현재 템플릿 표시 */}
      <p className="mt-3 flex flex-wrap items-center gap-2 text-[11.5px] text-ink/50">
        <span className="rounded-full bg-mint-soft px-2.5 py-0.5 font-bold text-mint-strong">
          선택한 템플릿
        </span>
        <span className="font-mono">
          {layout}-{season}-{mood}
        </span>
        <span>
          · {layoutMeta.label} × {seasonMeta.label} × {moodMeta.label} ·{" "}
          {CARD_INDUSTRIES.find((i) => i.key === industry)?.label}
        </span>
      </p>

      {/* 미리보기 4장 */}
      <ol className="mt-4 grid gap-4 sm:grid-cols-2">
        {CARD_ROLES.map((role, i) => (
          <li key={role} className="flex flex-col gap-1.5">
            <canvas
              ref={(el) => {
                canvases.current[i] = el;
              }}
              width={W}
              height={H}
              role="img"
              aria-label={`${i + 1}번 카드(${role}) 미리보기 — ${layoutMeta.label} ${seasonMeta.label} ${moodMeta.label} ${CARD_RATIOS[ratio].label}`}
              className={`${aspectClass} w-full rounded-xl border border-line bg-white shadow-sm`}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-mint-strong">
                {i + 1}장 · {role}
              </span>
              <button
                type="button"
                onClick={() => save(i)}
                className="h-9 rounded-lg border border-line bg-white px-3 text-[12px] font-semibold shadow-sm hover:bg-slate-50"
              >
                {locked ? "🔒 PNG 저장" : "PNG 저장"}
              </button>
            </div>
          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={saveAll}
        className="mt-4 h-12 w-full rounded-xl bg-navy text-[15px] font-bold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
      >
        {locked
          ? "🔒 초대 쿠폰으로 4장 PNG 저장하기"
          : `4장 모두 PNG 저장 (${CARD_RATIOS[ratio].label})`}
      </button>
      {savedFlash && (
        <p role="status" className="mt-2 text-center text-[12px] font-semibold text-mint-strong">
          {savedFlash}
        </p>
      )}
      {failed && (
        <p role="alert" className="mt-2 text-[12.5px] text-red-700">
          이미지를 저장하지 못했어요. 다시 눌러 주세요.
        </p>
      )}
      <p className="mt-2 text-[11.5px] leading-relaxed text-ink/45">
        카드에 들어가는 문구는 위 입력창에서 언제든 고칠 수 있어요. 사진은 이 기기에서만
        쓰고 서버에 저장하지 않아요.
      </p>
    </section>
  );
}
