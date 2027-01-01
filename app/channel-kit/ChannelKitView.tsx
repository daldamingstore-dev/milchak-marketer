"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BeginnerKitGuide } from "@/components/BeginnerGuide";
import { PreviewBanner } from "@/components/Paywall";
import { STORAGE_KEYS } from "@/lib/brand";
import {
  KIT_CHANNELS,
  KIT_CHANNEL_MAP,
  KIT_FIELD_GUIDES,
  SEO_GEO_AEO_NOTE,
  buildFallbackKit,
  textLength,
} from "@/lib/channelKit";
import { copyText } from "@/lib/clipboard";
import { readSavedCompass, sectorInfoFor } from "@/lib/compass";
import { dnaTypeForAngle } from "@/lib/dna";
import {
  hasLeanCanvasSignal,
  leanCanvasAnswerText,
  leanCanvasRows,
} from "@/lib/leanCanvas";
import { readSavedLeanCanvas } from "@/lib/leanCanvasStore";
import { planCapability } from "@/lib/plans";
import { normalizeBrand } from "@/lib/questions";
import { SAMPLE_BRAND, sampleKit } from "@/lib/sample";
import { authHeader } from "@/lib/supabase/client";
import { announceRemaining } from "@/lib/usageEvents";
import { openPaywall, useEntitlement } from "@/lib/useEntitlement";
import type {
  ChannelKitInput,
  ChannelKitResult,
  CheckupLeanCanvas,
  KitChannelKey,
  SavedCompass,
} from "@/types";

// 만들기 › 5대 채널 최적화 세팅 (stitch _3)
// 플랫폼별 실제 입력 칸(소개글·대표 키워드·소식·예약 안내)에 맞춘 복붙 박스 + [복사] +
// 1줄 입력 위치 가이드 + 완료 체크박스. 모든 결과에 SEO · GEO · AEO 최적화를 반영합니다.
// 이용권이 잠겨 있으면 샘플 가게 '온기제과' 기준 맛보기만 보여 주고, 복사 버튼은 쿠폰 모달을 엽니다.

const inputClass = "mil-input";

interface SavedKit {
  input: Omit<ChannelKitInput, "channel">;
  result: ChannelKitResult;
  fallback: boolean;
  savedAt: string;
}
type SavedMap = Partial<Record<KitChannelKey, SavedKit>>;
type DoneMap = Partial<Record<KitChannelKey, Partial<Record<"intro" | "keywords" | "news" | "booking", boolean>>>>;

const DONE_KEY = "milchak:kit-done-v1";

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

function readDone(): DoneMap {
  try {
    const raw = localStorage.getItem(DONE_KEY);
    const obj = raw ? (JSON.parse(raw) as unknown) : {};
    return obj && typeof obj === "object" ? (obj as DoneMap) : {};
  } catch {
    return {};
  }
}

function writeDone(map: DoneMap) {
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify(map));
  } catch {
    // ignore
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
      className={`text-[11.5px] font-semibold tabular-nums ${over ? "text-red-700" : "text-ink/45"}`}
    >
      {n.toLocaleString("ko-KR")} / {max.toLocaleString("ko-KR")}자
      {over ? " · 규격보다 길어요" : ""}
    </span>
  );
}

function KitCopyButton({
  text,
  label,
  locked,
  block = false,
}: {
  text: string;
  label: string;
  locked: boolean;
  block?: boolean;
}) {
  const [done, setDone] = useState<"idle" | "ok" | "fail">("idle");
  useEffect(() => {
    if (done === "idle") return;
    const t = setTimeout(() => setDone("idle"), 1800);
    return () => clearTimeout(t);
  }, [done]);

  return (
    <span className={`inline-flex flex-col ${block ? "w-full" : ""}`}>
      <button
        type="button"
        onClick={async () => {
          if (locked) {
            openPaywall("복사는 초대 쿠폰으로 체험 중인 계정(또는 유료 구독자)만 쓸 수 있어요.");
            return;
          }
          setDone((await copyText(text)) ? "ok" : "fail");
        }}
        aria-label={`${label} 복사`}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold shadow-sm transition ${
          done === "ok"
            ? "border-mint bg-mint-soft text-mint-strong"
            : "border-line bg-white text-ink hover:bg-slate-50"
        } ${block ? "h-11 w-full text-[14px]" : "h-8"}`}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15V6a2 2 0 0 1 2-2h9" />
        </svg>
        {done === "ok" ? "복사했어요" : done === "fail" ? "다시 눌러 주세요" : "복사"}
      </button>
      {done === "fail" && (
        <span role="status" className="mt-1 text-[11px] text-red-700">
          복사가 안 됐어요. 글을 길게 눌러 복사해 주세요.
        </span>
      )}
    </span>
  );
}

function FieldBlock({
  title,
  guide,
  locked,
  checked,
  onToggle,
  copyTextValue,
  copyLabel,
  charCount,
  children,
}: {
  title: string;
  guide: string;
  locked: boolean;
  checked: boolean;
  onToggle: () => void;
  copyTextValue: string;
  copyLabel: string;
  charCount?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[13.5px] font-bold text-ink">{title}</label>
        <KitCopyButton text={copyTextValue} label={copyLabel} locked={locked} />
      </div>
      <p className="text-[12px] leading-snug text-mint-strong">{guide}</p>
      <div className="rounded-xl border border-line bg-slate-50 px-3.5 py-3 text-[13.5px] leading-relaxed whitespace-pre-wrap text-ink/85">
        {children}
      </div>
      <div className="flex items-center justify-between gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink/65">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => {
              if (locked) {
                openPaywall();
                return;
              }
              onToggle();
            }}
            className="h-4 w-4 accent-[#10B981]"
          />
          입력 칸에 붙여넣고 반영했어요
        </label>
        {charCount}
      </div>
    </div>
  );
}

export default function ChannelKitView() {
  const ent = useEntitlement();
  const locked = ent.status === "locked";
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
  const [leanCanvas, setLeanCanvas] = useState<CheckupLeanCanvas | null>(null);
  const [done, setDone] = useState<DoneMap>({});

  const cap = planCapability(ent.plan);
  const primaryKit: KitChannelKey = compass?.kitChannels[0] ?? "place";
  const restricted = !locked && cap.channels === "primary" && channel !== primaryKit;
  const isLightPlan = !locked && ent.plan === "light";

  const spec = KIT_CHANNEL_MAP[channel];
  const guides = KIT_FIELD_GUIDES[channel];

  // 잠금 상태면 샘플 가게의 재료·결과를 그대로 보여 줍니다(맛보기).
  const sampleInput: Omit<ChannelKitInput, "channel"> = {
    who: SAMPLE_BRAND.who,
    pain: SAMPLE_BRAND.pain,
    proof: SAMPLE_BRAND.proof,
    brandName: SAMPLE_BRAND.name,
    area: SAMPLE_BRAND.area,
  };
  const shownWho = locked ? sampleInput.who : who;
  const shownPain = locked ? sampleInput.pain : pain;
  const shownProof = locked ? sampleInput.proof : proof;
  const shownBrand = locked ? sampleInput.brandName : brandName;
  const shownArea = locked ? sampleInput.area : area;
  const shownResult: ChannelKitResult | null = locked ? sampleKit(channel) : result;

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

  useEffect(() => {
    const p = prefill();
    const saved = readSaved();
    const cm = readSavedCompass();
    const d = readDone();
    const lc = readSavedLeanCanvas();
    const leanPain = lc ? leanCanvasAnswerText(lc.pain) : "";
    const leanEdge = lc ? leanCanvasAnswerText(lc.edge) : "";
    let alive = true;
    Promise.resolve().then(() => {
      if (!alive) return;
      setCompass(cm);
      setDone(d);
      setLeanCanvas(lc);
      const startChannel: KitChannelKey = cm?.kitChannels[0] ?? "place";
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
      } else {
        // 비즈니스 캔버스의 '아픈 고민'과 '한 끗 차별점'을 재료 칸에 미리 채워 둡니다(수정 가능).
        if (leanPain) setPain((v) => v || leanPain);
        if (leanEdge) setProof((v) => v || leanEdge);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  function pickChannel(next: KitChannelKey) {
    setChannel(next);
    setNotice("");
    if (locked) return;
    if (planCapability(ent.plan).channels === "primary" && next !== primaryKit) {
      setResult(null);
      setFallback(false);
      return;
    }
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
    if (locked) {
      openPaywall("초대 쿠폰으로 내 가게 세팅 폼을 만들 수 있어요.");
      return;
    }
    const canRun = who.trim().length > 0 && pain.trim().length > 0 && proof.trim().length > 0;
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
      leanCanvas: leanCanvas && hasLeanCanvasSignal(leanCanvas) ? leanCanvas : null,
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
        locked?: boolean;
        result?: ChannelKitResult;
        fallback?: boolean;
        message?: string;
        remaining?: number;
      };
      announceRemaining(d.remaining);
      if (d.locked) {
        setNotice(d.message || "초대 쿠폰을 입력하면 바로 만들 수 있어요.");
        openPaywall(d.message);
        return;
      }
      if (!d.ok || !d.result) {
        setNotice(d.message || "문구를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.");
        return;
      }
      setResult(d.result);
      setFallback(!!d.fallback);
      setNotice(
        d.message ||
          (d.fallback ? "기본 문구 틀로 만들었어요. 문장을 다듬어 보세요." : ""),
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
      const fb = buildFallbackKit(input);
      setResult(fb);
      setFallback(true);
      setNotice("연결이 원활하지 않아 기본 문구 틀로 만들었어요. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  function toggleDone(field: "intro" | "keywords" | "news" | "booking") {
    setDone((prev) => {
      const cur = { ...(prev[channel] ?? {}) };
      cur[field] = !cur[field];
      const next: DoneMap = { ...prev, [channel]: cur };
      writeDone(next);
      return next;
    });
  }

  const canRun = who.trim().length > 0 && pain.trim().length > 0 && proof.trim().length > 0;
  const keywordText = shownResult
    ? channel === "instagram"
      ? shownResult.keywords.join(" ")
      : shownResult.keywords.join(", ")
    : "";
  const allText = shownResult
    ? [
        `[${spec.label}]`,
        `■ ${spec.introLabel}`,
        shownResult.intro,
        "",
        `■ ${spec.keywordsLabel}`,
        keywordText,
        "",
        `■ ${spec.newsLabel}`,
        shownResult.news,
        "",
        "■ 예약 안내 문구",
        shownResult.booking,
      ].join("\n")
    : "";
  const doneCount = ["intro", "keywords", "news", "booking"].filter(
    (k) => done[channel]?.[k as "intro"],
  ).length;
  const sector = compass ? sectorInfoFor(compass) : null;
  const dnaType = dnaTypeForAngle(compass?.angle ?? 315);
  const recPrimary =
    compass?.primaryChannel ?? sector?.primaryChannel ?? (locked ? "네이버 플레이스" : spec.label);
  const recSecond = compass?.channels?.[1] ?? sector?.channels[1] ?? "";
  const recZone = compass?.zoneLabel ?? sector?.shortLabel ?? (locked ? "동네×실력 (샘플)" : "");
  const recPrescription =
    compass?.prescription ?? sector?.prescription ?? "샘플 나침반 기준으로 추천 채널을 먼저 보여 드려요.";

  return (
    <div className="flex flex-col gap-4">
      {locked && <PreviewBanner sampleName={SAMPLE_BRAND.name} />}

      {/* 나침반 추천 */}
      {(compass || locked) && (
        <section className="flex flex-col gap-2 rounded-2xl bg-night p-4 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-[11.5px] font-bold">
              <span className="rounded-full bg-mint px-2.5 py-0.5 text-night">
                🧬 비즈니스 DNA · {dnaType.emoji} {dnaType.name}
              </span>
              <span className="text-white/70 tabular-nums">
                {(compass?.angle ?? 315) + "° "}
                {recZone}
              </span>
            </p>
            <p className="mt-1 text-[12px] font-semibold text-mint">
              {dnaType.tagline}
            </p>
            <p className="mt-1.5 text-[16px] leading-snug font-bold">
              추천 주력 채널: {recPrimary}{" "}
              <span className="text-white/40">·</span>{" "}
              {recSecond}
            </p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-white/65">
              {recPrescription}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-white/55">
              1순위 채널 전략 · {dnaType.strategy}
            </p>
          </div>
          <Link
            href="/checkup"
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-white/25 px-3 text-[12.5px] font-semibold text-white hover:bg-white/10"
          >
            나침반 보기 →
          </Link>
        </section>
      )}

      {/* 라이트 vs 프로/VIP 플랜 안내 */}
      {!locked && ent.status === "active" && (
        <section
          aria-label="플랜 안내"
          className="flex flex-col gap-2 rounded-2xl border border-line bg-white px-4 py-3 text-[12.5px] leading-snug shadow-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-ink/70">
            <b className="text-ink">
              {ent.plan === "light"
                ? "라이트 · 주력 채널 1곳 집중 최적화"
                : ent.plan === "vip"
                  ? "VIP 올인원 · 5대 채널 올(ALL) 최적화"
                  : ent.plan === "pro"
                    ? "프로 · 5대 채널 올(ALL) 최적화"
                    : "초대 쿠폰 체험 · 5대 채널 올(ALL) 최적화"}
            </b>
            {" · "}1순위 주력 채널{" "}
            <b className="text-mint-strong">{KIT_CHANNEL_MAP[primaryKit].label}</b>
          </p>
          {isLightPlan ? (
            <button
              type="button"
              onClick={() =>
                openPaywall(
                  "프로는 5대 채널 올(ALL) 최적화로 모든 채널을 동시에 최적화해요. 지금은 라이트(주력 채널 1곳 집중)로 1순위 채널에 집중하고 있어요.",
                )
              }
              className="h-9 shrink-0 rounded-xl bg-navy px-3 text-[12px] font-bold text-white shadow-sm hover:bg-slate-800"
            >
              프로에서 5대 채널 올(ALL) 최적화 →
            </button>
          ) : (
            <span className="shrink-0 rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint-strong">
              5대 채널 전체 최적화 중
            </span>
          )}
        </section>
      )}

      {/* 비즈니스 캔버스(Step 4) 반영 카드 */}
      {leanCanvas && hasLeanCanvasSignal(leanCanvas) && (
        <section aria-label="비즈니스 캔버스 반영" className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-bold text-ink">🧩 비즈니스 캔버스 · 고객 가치 설계 반영 중</p>
            <Link href="/checkup" className="text-[12px] font-bold text-mint-strong hover:underline">
              다시 설계 →
            </Link>
          </div>
          <dl className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {leanCanvasRows(leanCanvas).map((r) => (
              <div key={r.key} className="rounded-xl bg-slate-50 px-3 py-2 text-[12px] leading-snug">
                <dt className="font-bold text-mint-strong">
                  {r.no} {r.label}
                </dt>
                <dd className="mt-0.5 font-semibold text-ink/80">{r.text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[12px] leading-relaxed text-ink/55">
            비즈니스 캔버스의 ‘고객의 아픈 고민’과 ‘한 끗 차별점’은 아래 재료 칸에 미리 채워 두었어요.
            문구를 만들 때도 함께 반영돼요.
          </p>
        </section>
      )}

      {/* 1. 채널 선택 2×2 */}
      <section aria-label="채널 선택" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-bold">채널 선택</h2>
          <span className="text-[12px] text-ink/50">
            {(!locked || compass) ? "1순위부터 차례대로" : "1순위부터 차례대로"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {orderedChannels.map((c) => {
            const on = c.key === channel;
            const rank = compassRank(c.key);
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => pickChannel(c.key)}
                className={`flex flex-col justify-between gap-2 rounded-2xl border p-4 text-left transition ${
                  on
                    ? "border-2 border-navy bg-white shadow-sm"
                    : "border-line bg-white hover:border-navy/40"
                }`}
              >
                <span className="flex w-full items-center justify-between gap-1">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-mint-soft text-[17px]">
                    {c.emoji}
                  </span>
                  {rank >= 0 ? (
                    <span className="rounded-full bg-mint-soft px-2 py-0.5 text-[10px] font-bold text-mint-strong">
                      추천 {rank + 1}순위
                    </span>
                  ) : isLightPlan ? (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-ink/50">
                      프로 전용
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-ink/50">
                      {c.key === "place" ? "동네 검색" : c.key === "daangn" ? "동네 단골" : c.key === "instagram" ? "브랜딩" : "지도·검색"}
                    </span>
                  )}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-[14.5px] leading-snug font-bold">{c.label}</span>
                  <span className="text-[11.5px] leading-snug text-ink/55">{c.tagline}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {restricted ? (
        <section
          className="mil-card flex flex-col items-center gap-3 p-6 text-center"
          aria-label="프로·VIP 전용 채널"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-night text-[24px] text-mint">
            🔒
          </span>
          <div>
            <p className="text-[12px] font-bold text-mint-strong">라이트 · 주력 채널 1곳 집중 최적화</p>
            <h2 className="mt-1 text-[19px] leading-snug font-bold">
              {spec.emoji} {spec.label} 최적화는 프로의 ‘5대 채널 올(ALL) 최적화’에서 열려요
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink/60">
              라이트 플랜은 1순위 주력 채널{" "}
              <b className="text-ink">{KIT_CHANNEL_MAP[primaryKit].label}</b> 1곳에 집중해요. 나머지 3개
              채널을 동시에 최적화하고 채널별로 돌아가며 글을 쓰시려면 프로로 올려 주세요.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() =>
                openPaywall(
                  `라이트 플랜은 1순위 주력 채널 1곳 집중이에요. 프로는 ${spec.label}을 포함한 5대 채널 올(ALL) 최적화가 열려요.`,
                )
              }
              className="h-12 flex-1 rounded-xl bg-navy text-[15px] font-bold text-white shadow-sm hover:bg-slate-800"
            >
              프로 요금제 보기 →
            </button>
            <button
              type="button"
              onClick={() => pickChannel(primaryKit)}
              className="h-12 flex-1 rounded-xl border border-line bg-white text-[14px] font-semibold text-ink hover:bg-slate-50"
            >
              1순위 {KIT_CHANNEL_MAP[primaryKit].label}로 돌아가기
            </button>
          </div>
        </section>
      ) : (
        <>
      {/* 2. 가게 재료 입력 */}
      <section className="mil-card flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-bold">가게 핵심 재료 3칸</h2>
            <p className="mt-0.5 text-[12.5px] text-ink/55">
              {locked
                ? `맛보기 · 샘플 가게 ${SAMPLE_BRAND.name}의 재료로 채워져 있어요`
                : `세 칸만 채우면 ${spec.label}에 맞는 말투와 길이로 바꿔 드려요.`}
            </p>
          </div>
          <span className="rounded-full border border-line bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-ink/55">
            규격 · {spec.spec}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label htmlFor="kit-who" className="block">
            <span className="mb-1 block text-[13px] font-bold">
              <span className="mr-1 rounded-md bg-mint-soft px-1.5 py-0.5 text-[11px] text-mint-strong">누구</span>
              꼭 만나고 싶은 손님
            </span>
            <input
              id="kit-who"
              type="text"
              value={shownWho}
              readOnly={locked}
              maxLength={120}
              onChange={(e) => setWho(e.target.value)}
              placeholder={spec.placeholders.who}
              className={inputClass}
            />
          </label>
          <label htmlFor="kit-pain" className="block">
            <span className="mb-1 block text-[13px] font-bold">
              <span className="mr-1 rounded-md bg-mint-soft px-1.5 py-0.5 text-[11px] text-mint-strong">불편</span>
              손님의 불안·고민
            </span>
            <input
              id="kit-pain"
              type="text"
              value={shownPain}
              readOnly={locked}
              maxLength={120}
              onChange={(e) => setPain(e.target.value)}
              placeholder={spec.placeholders.pain}
              className={inputClass}
            />
          </label>
          <label htmlFor="kit-proof" className="block">
            <span className="mb-1 block text-[13px] font-bold">
              <span className="mr-1 rounded-md bg-mint-soft px-1.5 py-0.5 text-[11px] text-mint-strong">해결 숫자</span>
              우리 가게가 덜어 주는 방법·근거
            </span>
            <input
              id="kit-proof"
              type="text"
              value={shownProof}
              readOnly={locked}
              maxLength={120}
              onChange={(e) => setProof(e.target.value)}
              placeholder={spec.placeholders.proof}
              className={inputClass}
            />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label htmlFor="kit-brand" className="block">
            <span className="mb-1 block text-[13px] font-semibold">
              가게 이름 <span className="font-normal text-ink/45">(선택)</span>
            </span>
            <input
              id="kit-brand"
              type="text"
              value={shownBrand}
              readOnly={locked}
              maxLength={40}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="예) 온기제과"
              className={inputClass}
            />
          </label>
          <label htmlFor="kit-area" className="block">
            <span className="mb-1 block text-[13px] font-semibold">
              지역 <span className="font-normal text-ink/45">(선택)</span>
            </span>
            <input
              id="kit-area"
              type="text"
              value={shownArea}
              readOnly={locked}
              maxLength={30}
              onChange={(e) => setArea(e.target.value)}
              placeholder="예) 성수동"
              className={inputClass}
            />
          </label>
        </div>
        <p className="text-[12px] text-ink/50">
          없는 가격·후기·수상은 지어내지 않아요. 적어 주신 사실만 씁니다.
        </p>
        <button
          type="button"
          onClick={run}
          disabled={(!locked && !canRun) || busy}
          className="h-13 min-h-[52px] w-full rounded-xl bg-navy text-[15px] font-bold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99] disabled:bg-ink/15 disabled:text-ink/45"
        >
          {locked
            ? "초대 쿠폰으로 내 가게 세팅 폼 만들기 →"
            : busy
              ? `${spec.label} 문구 만드는 중…`
              : `✨ ${spec.label} 맞춤 세팅 문구 만들기`}
        </button>
        {!locked && !canRun && (
          <p className="text-center text-[12px] text-ink/50">
            누구 · 불편 · 해결 숫자 3칸을 모두 적으면 버튼이 열려요.
          </p>
        )}
      </section>

      {notice && (
        <p role="status" className="rounded-xl bg-mint-soft px-4 py-3 text-[13px] leading-relaxed text-ink/80">
          {notice}
        </p>
      )}

      {/* 3. 플랫폼 맞춤 세팅 폼 결과 */}
      {shownResult && (
        <section
          className="mil-card flex flex-col gap-5 p-5"
          aria-label="플랫폼 맞춤 세팅 폼"
          aria-live="polite"
        >
          <header className="flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint-strong">
                ✓ SEO · GEO · AEO 최적화 반영
              </span>
              <span className="rounded-full border border-line bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-ink/55">
                반영 완료 {doneCount}/4
              </span>
            </div>
            <h2 className="text-[19px] leading-snug font-extrabold">
              {spec.emoji} {spec.label} 맞춤 세팅 폼
            </h2>
            <p className="text-[12px] leading-relaxed text-ink/55">{SEO_GEO_AEO_NOTE}</p>
          </header>

          {fallback && !locked && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12.5px] leading-relaxed text-amber-900">
              지금은 기본 문구 틀로 만들었어요. 문장을 우리 가게 말투로 다듬어 쓰세요.
            </p>
          )}

          <FieldBlock
            title={`${spec.introLabel}`}
            guide={guides.intro}
            locked={locked}
            checked={!!done[channel]?.intro}
            onToggle={() => toggleDone("intro")}
            copyTextValue={shownResult.intro}
            copyLabel={spec.introLabel}
            charCount={<CharCount text={shownResult.intro} max={spec.introMax} />}
          >
            {shownResult.intro}
          </FieldBlock>

          <FieldBlock
            title={`${spec.keywordsLabel} (${shownResult.keywords.length}개)`}
            guide={guides.keywords}
            locked={locked}
            checked={!!done[channel]?.keywords}
            onToggle={() => toggleDone("keywords")}
            copyTextValue={keywordText}
            copyLabel={spec.keywordsLabel}
          >
            <ul className="flex flex-wrap gap-1.5">
              {shownResult.keywords.map((k) => (
                <li
                  key={k}
                  className="rounded-full border border-line bg-white px-2.5 py-1 text-[12.5px] font-semibold text-ink"
                >
                  {k}
                </li>
              ))}
            </ul>
          </FieldBlock>

          <FieldBlock
            title={spec.newsLabel}
            guide={guides.news}
            locked={locked}
            checked={!!done[channel]?.news}
            onToggle={() => toggleDone("news")}
            copyTextValue={shownResult.news}
            copyLabel={spec.newsLabel}
            charCount={<CharCount text={shownResult.news} max={spec.newsMax} />}
          >
            {shownResult.news}
          </FieldBlock>

          <FieldBlock
            title="예약 안내 문구"
            guide={guides.booking}
            locked={locked}
            checked={!!done[channel]?.booking}
            onToggle={() => toggleDone("booking")}
            copyTextValue={shownResult.booking}
            copyLabel="예약 안내 문구"
          >
            {shownResult.booking}
          </FieldBlock>

          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <KitCopyButton
              text={allText}
              label={`${spec.label} 전체 문구`}
              locked={locked}
              block
            />
            {!locked && (
              <button
                type="button"
                onClick={run}
                disabled={busy || !canRun}
                className="h-11 w-full rounded-xl border border-line bg-white text-[13.5px] font-semibold shadow-sm hover:bg-slate-50 disabled:opacity-50"
              >
                {busy ? "다시 만드는 중…" : "같은 재료로 다시 만들기"}
              </button>
            )}
          </div>
        </section>
      )}

      {/* 초보용 1-2-3 복붙 안내 — 각 채널 결과 아래 */}
      {shownResult && <BeginnerKitGuide channel={channel} />}

      {/* 채널 팁 */}
      <section className="mil-card p-5">
        <h2 className="text-[15px] font-bold">
          {spec.emoji} {spec.label}에 꼭 맞추는 팁
        </h2>
        <ul className="mt-2.5 flex flex-col gap-2">
          {spec.tips.map((t, i) => (
            <li key={t} className="flex gap-2 text-[13px] leading-relaxed text-ink/75">
              <span className="font-bold text-mint-strong">{i + 1}</span>
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </section>
        </>
      )}
    </div>
  );
}
