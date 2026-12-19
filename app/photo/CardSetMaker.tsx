"use client";

import { useEffect, useRef, useState } from "react";
import {
  CARD_RATIOS,
  CARD_ROLES,
  CARD_TEMPLATES,
  drawCard,
  safeFileName,
  type CardRatioKey,
  type CardSetContent,
  type CardTemplateKey,
} from "@/lib/cardTemplates";

// 사진 1장 + 문구로 카드 이미지 4장을 브라우저 Canvas 에서 바로 그립니다.
// 템플릿 4종(사진 위치·비율·타이포가 각각 다름) × 비율 2종(인스타 4:5 / 블로그 4:3).
// 왼쪽/위 입력창에서 라벨·제목·요약·포인트·CTA·계정명을 고치면 카드에 바로 반영됩니다.
// AI 이미지 호출 없음 = 추가 과금 0원, 한글 오타 없음.

const field =
  "w-full rounded-lg border border-line bg-white px-3 py-2 text-[14px] focus:border-navy focus:outline-none focus:ring-2 focus:ring-mint/30";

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

export default function CardSetMaker({
  value,
  onChange,
  photo,
  className = "",
}: {
  value: CardSetContent;
  onChange: (patch: Partial<CardSetContent>) => void;
  photo: string | null;
  className?: string;
}) {
  const [template, setTemplate] = useState<CardTemplateKey>("editorial");
  const [ratio, setRatio] = useState<CardRatioKey>("story");
  const [img, setImg] = useState<{ src: string; el: HTMLImageElement } | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const { width: W, height: H } = CARD_RATIOS[ratio];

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
  const points = [0, 1, 2].map((i) => value.points[i] ?? "");

  // 입력·템플릿·비율이 바뀔 때마다 4장을 다시 그립니다(웹 글꼴이 늦게 오면 한 번 더).
  useEffect(() => {
    const render = () => {
      for (let i = 0; i < 4; i += 1) {
        const c = canvases.current[i];
        if (!c) continue;
        const ctx = c.getContext("2d");
        if (!ctx) continue;
        drawCard(ctx, {
          template,
          ratio,
          index: i,
          content: { ...value, points },
          photo: usePhoto,
        });
      }
    };
    render();
    document.fonts?.ready.then(render).catch(() => {});
  });

  const safeName = safeFileName(value.account || "우리가게");
  const ratioName = ratio === "story" ? "인스타4x5" : "블로그4x3";
  const save = (i: number) =>
    download(
      canvases.current[i],
      `${safeName}-${ratioName}-${i + 1}.png`,
      () => setFailed(true),
    );
  const saveAll = () => {
    setFailed(false);
    for (let i = 0; i < 4; i += 1) {
      setTimeout(() => save(i), i * 450);
    }
  };

  const setPoint = (i: number, text: string) => {
    const next = [...points];
    next[i] = text;
    onChange({ points: next });
  };

  const aspectClass = ratio === "story" ? "aspect-[4/5]" : "aspect-[4/3]";

  return (
    <section aria-label="카드 이미지 4장 만들기" className={className}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-soft text-[15px] font-bold text-mint-strong">
          2
        </span>
        <h2 className="text-[19px] font-bold">카드 이미지 4장 자동 만들기</h2>
        <span className="text-[13px] text-ink/50">
          브라우저에서 무료로 그림 · 한글 오타 없음
        </span>
      </div>
      <p className="mt-1 text-[14px] leading-relaxed text-ink/60">
        템플릿 4종은 색만 다른 게 아니라 사진 위치·비율·글자 배치가 각각 달라요.
        문구를 고치면 아래 카드에 바로 반영됩니다.
      </p>

      {/* 템플릿 4종 */}
      <fieldset className="mt-4">
        <legend className="text-[14px] font-bold">
          디자인 템플릿 (4가지)
        </legend>
        <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {CARD_TEMPLATES.map((t) => {
            const on = t.key === template;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={on}
                onClick={() => setTemplate(t.key)}
                className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left ${
                  on
                    ? "border-mint bg-mint-soft ring-2 ring-mint/30"
                    : "border-line bg-white hover:bg-bg"
                }`}
              >
                <span className="flex gap-1" aria-hidden>
                  {t.swatch.map((c) => (
                    <span
                      key={c}
                      className="h-5 w-5 rounded-full border border-black/10"
                      style={{ background: c }}
                    />
                  ))}
                </span>
                <span className="text-[14px] leading-snug font-bold">
                  {t.label}
                </span>
                <span className="text-[12px] leading-snug text-ink/55">
                  {t.desc}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 비율 2종 */}
      <fieldset className="mt-4">
        <legend className="text-[14px] font-bold">이미지 비율</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(Object.keys(CARD_RATIOS) as CardRatioKey[]).map((k) => {
            const r = CARD_RATIOS[k];
            const on = ratio === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => setRatio(k)}
                className={`flex flex-col rounded-xl border px-3 py-2.5 text-left ${
                  on
                    ? "border-navy bg-navy text-white"
                    : "border-line bg-white text-ink hover:bg-bg"
                }`}
              >
                <span className="text-[14px] font-bold">{r.label}</span>
                <span
                  className={`text-[12px] ${on ? "text-white/70" : "text-ink/50"}`}
                >
                  {r.note}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 문구 직접 수정 */}
      <div className="mt-4 rounded-2xl border border-line bg-bg p-4">
        <p className="text-[14px] font-bold">문구 직접 수정</p>
        <p className="mt-0.5 text-[12px] text-ink/55">
          라벨·메인 제목·본문 요약·핵심 포인트·하단 CTA·계정명을 고치면 카드가
          실시간으로 바뀝니다.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-ink/65">
              왼쪽 위 작은 라벨
            </span>
            <input
              value={value.label}
              maxLength={16}
              onChange={(e) => onChange({ label: e.target.value })}
              placeholder="예) 오늘의 추천"
              className={field}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-ink/65">
              계정명 · 가게 이름
            </span>
            <input
              value={value.account}
              maxLength={30}
              onChange={(e) => onChange({ account: e.target.value })}
              placeholder="예) 모퉁이 커피"
              className={field}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[12px] font-semibold text-ink/65">
              메인 제목 (표지 후킹)
            </span>
            <textarea
              value={value.title}
              maxLength={48}
              rows={2}
              onChange={(e) => onChange({ title: e.target.value })}
              placeholder="예) 출근길 3분이 아까운 분께"
              className={`${field} resize-none`}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[12px] font-semibold text-ink/65">
              본문 요약 (1~2문장)
            </span>
            <textarea
              value={value.summary}
              maxLength={140}
              rows={2}
              onChange={(e) => onChange({ summary: e.target.value })}
              placeholder="예) 모바일 주문 후 평균 3분 픽업. 바쁜 아침에도 줄 서지 마세요."
              className={`${field} resize-none`}
            />
          </label>
          {[0, 1, 2].map((i) => (
            <label key={i} className="block">
              <span className="mb-1 block text-[12px] font-semibold text-ink/65">
                핵심 포인트 {i + 1}
              </span>
              <input
                value={points[i]}
                maxLength={44}
                onChange={(e) => setPoint(i, e.target.value)}
                placeholder={
                  i === 0
                    ? "예) 모바일 주문 후 3분 픽업"
                    : i === 1
                      ? "예) 국내산 원두 매일 로스팅"
                      : "예) 출근길 7시 오픈"
                }
                className={field}
              />
            </label>
          ))}
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-ink/65">
              하단 CTA · 계정명
            </span>
            <input
              value={value.cta}
              maxLength={52}
              onChange={(e) => onChange({ cta: e.target.value })}
              placeholder="예) DM·예약: @모퉁이커피"
              className={field}
            />
          </label>
        </div>
      </div>

      {/* 미리보기 4장 */}
      <ol className="mt-5 grid gap-5 sm:grid-cols-2">
        {CARD_ROLES.map((role, i) => (
          <li key={role} className="flex flex-col gap-2">
            <canvas
              ref={(el) => {
                canvases.current[i] = el;
              }}
              width={W}
              height={H}
              role="img"
              aria-label={`${i + 1}번 카드(${role}) 미리보기 — ${CARD_TEMPLATES.find((t) => t.key === template)?.label ?? ""} ${CARD_RATIOS[ratio].label}`}
              className={`${aspectClass} w-full rounded-xl border border-line bg-white shadow-sm`}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-mint-strong">
                {i + 1}장 · {role}
              </span>
              <button
                type="button"
                onClick={() => save(i)}
                className="h-10 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold shadow-sm hover:bg-bg"
              >
                PNG 저장
              </button>
            </div>
          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={saveAll}
        className="mt-5 h-12 w-full rounded-xl bg-navy text-[16px] font-bold text-white shadow-sm hover:bg-slate-800"
      >
        4장 모두 PNG 저장 ({CARD_RATIOS[ratio].label})
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-[13px] text-red-700">
          이미지를 저장하지 못했어요. 다시 눌러 주세요.
        </p>
      )}
      <p className="mt-2 text-[12px] leading-relaxed text-ink/50">
        카드에 들어가는 문구는 위 입력창에서 언제든 고칠 수 있어요. 사진은 이
        기기에서만 쓰고 서버에 저장하지 않아요.
      </p>
    </section>
  );
}
