"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import CopyButton from "@/components/CopyButton";
import { STORAGE_KEYS } from "@/lib/brand";
import {
  KIT_CHANNELS,
  KIT_CHANNEL_MAP,
  buildFallbackKit,
  textLength,
} from "@/lib/channelKit";
import { readSavedCompass } from "@/lib/compass";
import { normalizeBrand } from "@/lib/questions";
import { authHeader } from "@/lib/supabase/client";
import { announceRemaining } from "@/lib/usageEvents";
import type {
  ChannelKitInput,
  ChannelKitResult,
  KitChannelKey,
  SavedCompass,
} from "@/types";

// 채널을 고르고 재료 3칸(누구·불편·해결 숫자)을 넣으면,
// 그 채널 규격에 맞는 3초 소개글·대표 키워드·소식글·예약 안내 문구를 만들어 1클릭으로 복사합니다.

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";
const inputClass =
  "w-full rounded-xl border border-line bg-white px-3.5 py-3 text-[16px] leading-relaxed placeholder:text-ink/35 focus:border-navy focus:outline-none focus:ring-2 focus:ring-mint/30";

interface SavedKit {
  input: Omit<ChannelKitInput, "channel">;
  result: ChannelKitResult;
  fallback: boolean;
  savedAt: string;
}
type SavedMap = Partial<Record<KitChannelKey, SavedKit>>;

function readSaved(): SavedMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.channelKit);
    const obj = raw ? (JSON.parse(raw) as unknown) : {};
    return obj && typeof obj === "object" ? (obj as SavedMap) : {};
  } catch {
    return {};
  }
}

function writeSaved(map: SavedMap) {
  try {
    localStorage.setItem(STORAGE_KEYS.channelKit, JSON.stringify(map));
  } catch {
    // 저장 실패해도 화면은 그대로
  }
}

function prefill() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    if (!raw) return { brandName: "", area: "" };
    const b = normalizeBrand(JSON.parse(raw));
    return { brandName: b.name, area: b.area };
  } catch {
    return { brandName: "", area: "" };
  }
}

function CharCount({ text, max }: { text: string; max: number }) {
  const n = textLength(text);
  const over = n > max;
  return (
    <span
      className={`text-[12px] font-semibold tabular-nums ${over ? "text-red-700" : "text-ink/45"}`}
    >
      {n.toLocaleString("ko-KR")} / {max.toLocaleString("ko-KR")}자
      {over ? " · 규격보다 길어요" : ""}
    </span>
  );
}

export default function ChannelKitView() {
  const [channel, setChannel] = useState<KitChannelKey>("place");
  const [who, setWho] = useState("");
  const [pain, setPain] = useState("");
  const [proof, setProof] = useState("");
  const [brandName, setBrandName] = useState("");
  const [area, setArea] = useState("");
  const [result, setResult] = useState<ChannelKitResult | null>(null);
  const [fallback, setFallback] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [compass, setCompass] = useState<SavedCompass | null>(null);

  const spec = KIT_CHANNEL_MAP[channel];
  const canRun = who.trim().length > 0 && pain.trim().length > 0 && proof.trim().length > 0;

  // 4방향 고객 나침반 추천 주력 채널을 먼저 보여 줍니다.
  const compassRank = (key: KitChannelKey): number => {
    if (!compass) return -1;
    const i = compass.kitChannels.indexOf(key);
    return i >= 0 ? i : -1;
  };
  const orderedChannels = compass
    ? [...KIT_CHANNELS].sort((a, b) => {
        const ra = compassRank(a.key);
        const rb = compassRank(b.key);
        return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
      })
    : KIT_CHANNELS;

  // 인터뷰 초안의 가게 이름·지역을 미리 채우고, 지난 결과·나침반 추천 채널이 있으면 보여 줍니다.
  useEffect(() => {
    const p = prefill();
    const saved = readSaved();
    const cm = readSavedCompass();
    let alive = true;
    Promise.resolve().then(() => {
      if (!alive) return;
      setCompass(cm);
      const startChannel: KitChannelKey = cm?.kitChannels[0] ?? channel;
      setChannel(startChannel);
      setBrandName(p.brandName);
      setArea(p.area);
      const s = saved[startChannel];
      if (s && s.result) {
        setWho(s.input.who);
        setPain(s.input.pain);
        setProof(s.input.proof);
        if (s.input.brandName) setBrandName(s.input.brandName);
        if (s.input.area) setArea(s.input.area);
        setResult(s.result);
        setFallback(!!s.fallback);
      }
    });
    return () => {
      alive = false;
    };
    // 첫 진입 때 한 번만 채웁니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pickChannel(next: KitChannelKey) {
    setChannel(next);
    setNotice("");
    const s = readSaved()[next];
    if (s && s.result) {
      setWho(s.input.who);
      setPain(s.input.pain);
      setProof(s.input.proof);
      setBrandName(s.input.brandName);
      setArea(s.input.area);
      setResult(s.result);
      setFallback(!!s.fallback);
    } else {
      setResult(null);
      setFallback(false);
    }
  }

  async function run() {
    if (!canRun || busy) return;
    setBusy(true);
    setNotice("");
    const input: ChannelKitInput = {
      channel,
      who: who.trim(),
      pain: pain.trim(),
      proof: proof.trim(),
      brandName: brandName.trim(),
      area: area.trim(),
    };
    try {
      const res = await fetch("/api/channel-kit", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(60_000),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        result?: ChannelKitResult;
        fallback?: boolean;
        message?: string;
        remaining?: number;
      };
      announceRemaining(d.remaining);
      if (!d.ok || !d.result) {
        setNotice(d.message || "문구를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.");
        return;
      }
      setResult(d.result);
      setFallback(!!d.fallback);
      setNotice(
        d.message ||
          (d.fallback
            ? "기본 문구 틀로 만들었어요. 문장을 다듬어 보세요."
            : ""),
      );
      const saved = readSaved();
      saved[channel] = {
        input: {
          who: input.who,
          pain: input.pain,
          proof: input.proof,
          brandName: input.brandName,
          area: input.area,
        },
        result: d.result,
        fallback: !!d.fallback,
        savedAt: new Date().toISOString(),
      };
      writeSaved(saved);
    } catch {
      // 연결 실패해도 기본 틀로 화면이 열리게
      const fb = buildFallbackKit(input);
      setResult(fb);
      setFallback(true);
      setNotice(
        "연결이 원활하지 않아 기본 문구 틀로 만들었어요. 잠시 뒤 다시 시도해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  }

  const keywordText = result
    ? channel === "instagram"
      ? result.keywords.join(" ")
      : result.keywords.join(", ")
    : "";
  const allText = result
    ? [
        `[${spec.label}]`,
        `■ ${spec.introLabel}`,
        result.intro,
        "",
        `■ ${spec.keywordsLabel}`,
        keywordText,
        "",
        `■ ${spec.newsLabel}`,
        result.news,
        "",
        "■ 예약 안내 문구",
        result.booking,
      ].join("\n")
    : "";

  return (
    <div className="flex flex-col gap-5">
      {compass && (
        <section className="rounded-2xl border border-navy bg-navy p-4 text-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-mint px-2.5 py-1 text-[11px] font-bold text-navy">
              🧭 4방향 고객 나침반 추천
            </span>
            <span className="text-[12px] font-bold text-white/80 tabular-nums">
              {compass.bearing}
            </span>
          </div>
          <p className="mt-2 text-[17px] leading-snug font-bold">
            추천 주력 채널: {compass.channels[0]}{" "}
            <span className="text-white/40">·</span> {compass.channels[1]}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-white/70">
            {compass.summary}. 아래 채널 목록에서 추천 채널을 먼저 보여 드려요.
          </p>
          <Link
            href="/checkup"
            className="mt-3 inline-flex min-h-9 items-center rounded-xl border border-white/30 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-white/10"
          >
            나침반 위치 다시 보기 →
          </Link>
        </section>
      )}

      {/* 1. 채널 고르기 */}
      <section className={card}>
        <h2 className="text-[17px] font-bold">1. 어느 채널을 고칠까요?</h2>
        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {orderedChannels.map((c) => {
            const on = c.key === channel;
            const rank = compassRank(c.key);
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => pickChannel(c.key)}
                className={`flex min-h-[92px] flex-col items-start gap-1 rounded-xl border p-3 text-left ${
                  on
                    ? "border-mint bg-mint-soft ring-2 ring-mint/30"
                    : "border-line bg-white hover:bg-bg"
                }`}
              >
                <span className="flex w-full items-center justify-between gap-1">
                  <span className="text-[22px] leading-none" aria-hidden>
                    {c.emoji}
                  </span>
                  {rank >= 0 && (
                    <span className="rounded-full bg-navy px-2 py-0.5 text-[10px] leading-tight font-bold text-white">
                      추천 {rank + 1}순위
                    </span>
                  )}
                </span>
                <span className="text-[15px] leading-snug font-bold">
                  {c.label}
                </span>
                <span className="text-[12px] leading-snug text-ink/55">
                  {c.tagline}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 rounded-xl bg-bg px-4 py-3 text-[13px] leading-relaxed text-ink/70">
          <b className="text-ink">규격</b> · {spec.spec}
          <br />
          <b className="text-ink">붙여 넣는 곳</b> · {spec.where}
        </div>
      </section>

      {/* 2. 재료 3칸 */}
      <section className={card}>
        <h2 className="text-[17px] font-bold">2. 가게 핵심 재료 3칸</h2>
        <p className="mt-1 text-[14px] text-ink/60">
          세 칸만 채우면 됩니다. {spec.label}에 맞는 말투와 길이로 바꿔 드려요.
        </p>
        <div className="mt-4 flex flex-col gap-4">
          <label htmlFor="kit-who" className="block">
            <span className="mb-1.5 flex flex-wrap items-baseline gap-2">
              <b className="rounded-md bg-mint-soft px-2 py-0.5 text-[13px] text-mint-strong">
                누구
              </b>
              <span className="text-[15px] font-semibold">
                꼭 만나고 싶은 손님
              </span>
            </span>
            <input
              id="kit-who"
              type="text"
              value={who}
              maxLength={120}
              onChange={(e) => setWho(e.target.value)}
              placeholder={spec.placeholders.who}
              className={inputClass}
            />
          </label>
          <label htmlFor="kit-pain" className="block">
            <span className="mb-1.5 flex flex-wrap items-baseline gap-2">
              <b className="rounded-md bg-mint-soft px-2 py-0.5 text-[13px] text-mint-strong">
                불편
              </b>
              <span className="text-[15px] font-semibold">
                손님이 겪는 불편·고민
              </span>
            </span>
            <input
              id="kit-pain"
              type="text"
              value={pain}
              maxLength={120}
              onChange={(e) => setPain(e.target.value)}
              placeholder={spec.placeholders.pain}
              className={inputClass}
            />
          </label>
          <label htmlFor="kit-proof" className="block">
            <span className="mb-1.5 flex flex-wrap items-baseline gap-2">
              <b className="rounded-md bg-mint-soft px-2 py-0.5 text-[13px] text-mint-strong">
                해결 숫자
              </b>
              <span className="text-[15px] font-semibold">
                우리 가게가 덜어 주는 방법·근거
              </span>
            </span>
            <input
              id="kit-proof"
              type="text"
              value={proof}
              maxLength={120}
              onChange={(e) => setProof(e.target.value)}
              placeholder={spec.placeholders.proof}
              className={inputClass}
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label htmlFor="kit-brand" className="block">
              <span className="mb-1.5 block text-[15px] font-semibold">
                가게 이름{" "}
                <span className="font-normal text-ink/50">(선택)</span>
              </span>
              <input
                id="kit-brand"
                type="text"
                value={brandName}
                maxLength={40}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="예) 모퉁이 커피"
                className={inputClass}
              />
            </label>
            <label htmlFor="kit-area" className="block">
              <span className="mb-1.5 block text-[15px] font-semibold">
                지역{" "}
                <span className="font-normal text-ink/50">(선택)</span>
              </span>
              <input
                id="kit-area"
                type="text"
                value={area}
                maxLength={30}
                onChange={(e) => setArea(e.target.value)}
                placeholder="예) 구미 신평동"
                className={inputClass}
              />
            </label>
          </div>
        </div>
        <p className="mt-3 text-[13px] text-ink/50">
          없는 가격·후기·수상은 지어내지 않아요. 적어 주신 사실만 씁니다.
        </p>
        <button
          type="button"
          onClick={run}
          disabled={!canRun || busy}
          className="mt-4 h-14 w-full rounded-2xl bg-navy text-[17px] font-bold text-white shadow-sm hover:bg-slate-800 disabled:bg-ink/15 disabled:text-ink/45"
        >
          {busy
            ? `${spec.label} 문구 만드는 중…`
            : `✨ ${spec.label} 3초 최적화 문구 만들기`}
        </button>
        {!canRun && (
          <p className="mt-2 text-center text-[13px] text-ink/55">
            누구 · 불편 · 해결 숫자 3칸을 모두 적으면 버튼이 열려요.
          </p>
        )}
      </section>

      {notice && (
        <p
          role="status"
          className="rounded-xl bg-mint-soft px-4 py-3 text-[14px] leading-relaxed text-ink/80"
        >
          {notice}
        </p>
      )}

      {/* 3. 결과 */}
      {result && (
        <div className="flex flex-col gap-5" aria-live="polite">
          {fallback && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
              지금은 기본 문구 틀로 만들었어요. 문장을 우리 가게 말투로 다듬어
              쓰세요.
            </p>
          )}

          <section className={card}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[18px] font-bold">
                {spec.emoji} {spec.introLabel}
              </h2>
              <CharCount text={result.intro} max={spec.introMax} />
            </div>
            <p className="mt-3 rounded-xl bg-bg px-4 py-4 text-[16px] leading-relaxed whitespace-pre-wrap">
              {result.intro}
            </p>
            <CopyButton
              text={result.intro}
              label={spec.introLabel}
              block
              className="mt-3"
            />
          </section>

          <section className={card}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[18px] font-bold">
                {spec.keywordsLabel}{" "}
                <span className="text-[13px] font-semibold text-ink/45">
                  {result.keywords.length}개
                </span>
              </h2>
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {result.keywords.map((k) => (
                <li
                  key={k}
                  className="rounded-full border border-mint bg-mint-soft px-3 py-1.5 text-[14px] font-semibold text-mint-strong"
                >
                  {k}
                </li>
              ))}
            </ul>
            <CopyButton
              text={keywordText}
              label={spec.keywordsLabel}
              block
              className="mt-3"
            />
          </section>

          <section className={card}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[18px] font-bold">{spec.newsLabel}</h2>
              <CharCount text={result.news} max={spec.newsMax} />
            </div>
            <p className="mt-3 rounded-xl bg-bg px-4 py-4 text-[16px] leading-relaxed whitespace-pre-wrap">
              {result.news}
            </p>
            <CopyButton
              text={result.news}
              label={spec.newsLabel}
              block
              className="mt-3"
            />
          </section>

          <section className={card}>
            <h2 className="text-[18px] font-bold">예약 안내 문구</h2>
            <p className="mt-3 rounded-xl bg-bg px-4 py-4 text-[16px] leading-relaxed whitespace-pre-wrap">
              {result.booking}
            </p>
            <CopyButton
              text={result.booking}
              label="예약 안내 문구"
              block
              className="mt-3"
            />
          </section>

          <CopyButton
            text={allText}
            label={`${spec.label} 전체 문구`}
            block
            className=""
          />
          <button
            type="button"
            onClick={run}
            disabled={busy || !canRun}
            className="h-12 w-full rounded-2xl border border-line bg-white text-[15px] font-semibold shadow-sm hover:bg-bg disabled:opacity-50"
          >
            {busy ? "다시 만드는 중…" : "같은 재료로 다시 만들기"}
          </button>
        </div>
      )}

      {/* 채널 팁 */}
      <section className={card}>
        <h2 className="text-[17px] font-bold">
          {spec.emoji} {spec.label}에 꼭 맞추는 팁
        </h2>
        <ul className="mt-3 flex flex-col gap-2">
          {spec.tips.map((t, i) => (
            <li key={t} className="flex gap-2 text-[14px] leading-relaxed text-ink/75">
              <span className="font-bold text-mint-strong">{i + 1}</span>
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
