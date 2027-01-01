"use client";

import { useEffect, useState } from "react";
import CopyButton from "@/components/CopyButton";
import { PreviewBanner } from "@/components/Paywall";
import PhotoButton from "@/components/PhotoButton";
import { STORAGE_KEYS } from "@/lib/brand";
import type { CardSetContent } from "@/lib/cardTemplates";
import { fileToDataUrl } from "@/lib/photo";
import {
  BLOG_MIN_CHARS,
  buildFallbackCards,
  buildFallbackImagePrompt,
  buildFallbackPhotoCopy,
  charLen,
  type PhotoCopyInput,
} from "@/lib/photoCopy";
import { normalizeBrand } from "@/lib/questions";
import {
  SAMPLE_BRAND,
  SAMPLE_PHOTO_CARDS,
  SAMPLE_PHOTO_COPY,
  SAMPLE_PHOTO_INPUT,
} from "@/lib/sample";
import { openPaywall, useEntitlement } from "@/lib/useEntitlement";
import { authHeader } from "@/lib/supabase/client";
import { announceRemaining } from "@/lib/usageEvents";
import type { PhotoCardCopy, PhotoChannelCopy } from "@/types";
import CardSetMaker from "./CardSetMaker";
import CardNewsStudio from "@/components/CardNewsStudio";
import { readSavedCompass } from "@/lib/compass";
import { dnaTypeForAngle } from "@/lib/dna";
import { readMetrics, metricsPromptText } from "@/lib/metrics";
import { currentMatrixSummaryText } from "@/lib/matrixChecks";
import { localRedesignBlock } from "@/lib/redesignLocal";
import {
  addMemoryNote,
  memoryPromptText,
  readStoreMemory,
} from "@/lib/storeMemory";

// 사진 1장(또는 한 줄 메모) → 6대 채널 원고 + 카드뉴스 문구.
// 아래 '카드 이미지 4장 자동 만들기'(CardSetMaker)가 문구를 받아 브라우저 Canvas 로 PNG 4장을 그립니다.

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";
const inputClass =
  "w-full rounded-xl border border-line bg-white px-3.5 py-3 text-[16px] leading-relaxed placeholder:text-ink/35 focus:border-navy focus:outline-none focus:ring-2 focus:ring-mint/30";

interface PhotoResult {
  copy: PhotoChannelCopy;
  cards: PhotoCardCopy;
  imagePrompt: string;
  fallback: boolean;
  notices: string[];
}

interface SavedPhoto extends PhotoResult {
  input: PhotoCopyInput;
  savedAt: string;
}

function toCardContent(c: PhotoCardCopy, fallbackAccount: string): CardSetContent {
  return {
    label: c.label || "오늘의 소식",
    title: c.title || "",
    summary: c.summary || "",
    points: [c.points[0] ?? "", c.points[1] ?? "", c.points[2] ?? ""],
    cta: c.cta || "",
    account: c.account || fallbackAccount || "우리 가게",
  };
}

function readSaved(): SavedPhoto | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.photoLast);
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<SavedPhoto>;
    if (!o || !o.copy || !o.cards || typeof o.copy.blog !== "string") return null;
    return o as SavedPhoto;
  } catch {
    return null;
  }
}

function prefill() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    if (!raw) return { brandName: "", place: "" };
    const b = normalizeBrand(JSON.parse(raw));
    return {
      brandName: b.name,
      place: [b.area, b.industry].filter(Boolean).join(" · "),
    };
  } catch {
    return { brandName: "", place: "" };
  }
}

function BlogCount({ text }: { text: string }) {
  const n = charLen(text);
  const ok = n >= BLOG_MIN_CHARS;
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold tabular-nums ${
        ok ? "bg-mint-soft text-mint-strong" : "bg-amber-100 text-amber-800"
      }`}
    >
      {n.toLocaleString("ko-KR")}자 {ok ? "· 1,200자 이상 OK" : "· 1,200자 이상 필요"}
    </span>
  );
}

export default function PhotoView() {
  const ent = useEntitlement();
  const locked = ent.status === "locked";
  const [photo, setPhoto] = useState<string | null>(null);
  const [memo, setMemo] = useState("");
  const [brandName, setBrandName] = useState("");
  const [place, setPlace] = useState("");
  const [contact, setContact] = useState("");
  const [todayNote, setTodayNote] = useState("");
  const [tab, setTab] = useState<string>("instagram");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<PhotoResult | null>(null);
  const [cards, setCards] = useState<CardSetContent | null>(null);

  useEffect(() => {
    const p = prefill();
    const saved = readSaved();
    let alive = true;
    Promise.resolve().then(() => {
      if (!alive) return;
      setBrandName(p.brandName);
      setPlace(p.place);
      if (saved) {
        setMemo(saved.input.memo);
        if (saved.input.brandName) setBrandName(saved.input.brandName);
        if (saved.input.place) setPlace(saved.input.place);
        if (saved.input.contact) setContact(saved.input.contact);
        setResult({
          copy: saved.copy,
          cards: saved.cards,
          imagePrompt: saved.imagePrompt,
          fallback: saved.fallback,
          notices: saved.notices ?? [],
        });
        setCards(
          toCardContent(
            saved.cards,
            saved.input.brandName || saved.cards.account || "우리 가게",
          ),
        );
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  async function pickPhoto(file: File) {
    setError("");
    try {
      // 카드(1080~1200px)에도 쓰이므로 긴 변 1400px 로 줄여 둡니다.
      setPhoto(await fileToDataUrl(file, 1400));
    } catch {
      setError("사진 파일을 열 수 없어요. JPG·PNG·WEBP 사진을 올려 주세요.");
    }
  }

  const canRun = (!!photo || memo.trim().length >= 2) && !busy;

  async function run() {
    if (locked) {
      openPaywall("초대 쿠폰을 입력하면 내 사진으로 6대 채널 원고와 카드뉴스를 만들 수 있어요.");
      return;
    }
    if (!canRun) return;
    setBusy(true);
    setError("");
    const input: PhotoCopyInput = {
      memo: memo.trim(),
      brandName: brandName.trim(),
      place: place.trim(),
      contact: contact.trim(),
    };
    // v1 프롬프트 슬롯: 내 가게 기억 카드 · 최근 캡처 수치 · 비즈니스 DNA · 오늘 재료 · 재설계 · 매트릭스 체크
    const mem = readStoreMemory();
    const compass = readSavedCompass();
    const dna = compass ? dnaTypeForAngle(compass.angle) : null;
    const note = todayNote.trim();
    const promptCtx = {
      storeMemory: memoryPromptText(mem),
      recentMetrics: metricsPromptText(readMetrics()),
      businessDna: dna
        ? `${dna.emoji} ${dna.name} · ${dna.tagline} · 1순위 주력 채널: ${compass?.primaryChannel ?? compass?.channels?.[0] ?? ""}`
        : "",
      todayInput: note,
      redesign: localRedesignBlock(),
      matrixCheckSummary: currentMatrixSummaryText(),
    };
    try {
      const res = await fetch("/api/photo-copy", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ ...input, image: photo, ...promptCtx }),
        signal: AbortSignal.timeout(120_000),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        copy?: PhotoChannelCopy;
        cards?: PhotoCardCopy;
        imagePrompt?: string;
        fallback?: boolean;
        notices?: string[];
        message?: string;
        remaining?: number;
      };
      announceRemaining(d.remaining);
      if (!d.ok || !d.copy || !d.cards) {
        setError(d.message || "원고를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.");
        return;
      }
      const next: PhotoResult = {
        copy: d.copy,
        cards: d.cards,
        imagePrompt: d.imagePrompt || "",
        fallback: !!d.fallback,
        notices: d.notices ?? [],
      };
      setResult(next);
      setCards(toCardContent(d.cards, input.brandName || "우리 가게"));
      // 오늘 새 후기·칭찬·손님 질문 1줄은 내 가게 기억 카드에 자동 누적
      if (note) addMemoryNote(note, "manual");
      try {
        localStorage.setItem(
          STORAGE_KEYS.photoLast,
          JSON.stringify({ ...next, input, savedAt: new Date().toISOString() }),
        );
      } catch {
        // 저장 실패해도 화면은 그대로
      }
      requestAnimationFrame(() => {
        document
          .getElementById("photo-result")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } catch {
      // 연결 실패 → 기본 틀로라도 화면 열기
      const fbCopy = buildFallbackPhotoCopy(input);
      const fbCards = buildFallbackCards(input);
      const fb: PhotoResult = {
        copy: fbCopy,
        cards: fbCards,
        imagePrompt: buildFallbackImagePrompt(input),
        fallback: true,
        notices: [
          "연결이 원활하지 않아 기본 틀로 만들었어요. 잠시 뒤 다시 시도해 주세요.",
        ],
      };
      setResult(fb);
      setCards(toCardContent(fbCards, input.brandName || "우리 가게"));
    } finally {
      setBusy(false);
    }
  }

  function patchCards(patch: Partial<CardSetContent>) {
    setCards((c) => (c ? { ...c, ...patch } : c));
  }

  const shownResult: PhotoResult | null = locked
    ? {
        copy: { ...buildFallbackPhotoCopy(SAMPLE_PHOTO_INPUT), ...SAMPLE_PHOTO_COPY },
        cards: SAMPLE_PHOTO_CARDS,
        imagePrompt: buildFallbackImagePrompt(SAMPLE_PHOTO_INPUT),
        fallback: false,
        notices: [],
      }
    : result;
  const shownCards: CardSetContent = locked
    ? toCardContent(SAMPLE_PHOTO_CARDS, SAMPLE_BRAND.name)
    : (cards ?? toCardContent(SAMPLE_PHOTO_CARDS, SAMPLE_BRAND.name));
  const copy = shownResult?.copy;
  const instaFull = copy
    ? `${copy.instagram}${copy.hashtags.length ? `\n\n${copy.hashtags.join(" ")}` : ""}`
    : "";
  const cardNewsSlides = copy?.cardNews?.length
    ? copy.cardNews
    : shownCards
      ? [
          { title: shownCards.title, body: shownCards.summary },
          ...shownCards.points.map((p, i) => ({ title: `포인트 ${i + 1}`, body: p })),
          { title: "지금 행동 1개", body: shownCards.cta },
        ]
      : [];
  const allCopy =
    shownResult && copy && shownCards
      ? [
          ...(copy.learned ? ["■ 지난주 반응 반영", copy.learned, ""] : []),
          "■ 인스타그램 캡션",
          instaFull,
          "",
          "■ 스레드",
          copy.threads ?? "",
          "",
          "■ 네이버 플레이스 소식",
          copy.place,
          "",
          "■ 당근 비즈프로필 소식",
          copy.daangn,
          "",
          "■ 구글 비즈니스 프로필",
          copy.google ?? "",
          "",
          "■ 릴스 촬영 큐시트",
          copy.reels ?? "",
          "",
          "■ 블로그 제목",
          copy.blogTitle,
          "",
          "■ 블로그 본문",
          copy.blog,
          "",
          "■ 카드뉴스 7장",
          ...cardNewsSlides.flatMap((s, i) => [`${i + 1}장. ${s.title}`, s.body, ""]),
        ].join("\n")
      : "";

  const RESULT_TABS: { key: string; label: string; show: boolean }[] = copy
    ? [
        { key: "instagram", label: "인스타그램", show: true },
        { key: "threads", label: "스레드", show: !!copy.threads },
        { key: "place", label: "네이버 플레이스", show: true },
        { key: "daangn", label: "당근 비즈프로필", show: true },
        { key: "google", label: "구글 비즈니스", show: !!copy.google },
        { key: "reels", label: "릴스 큐시트", show: !!copy.reels },
        { key: "blog", label: "네이버 블로그", show: true },
        { key: "cardnews", label: "카드뉴스 7장", show: cardNewsSlides.length > 0 },
      ]
    : [];
  const visibleTabs = RESULT_TABS.filter((t) => t.show);
  const activeTab = visibleTabs.some((t) => t.key === tab) ? tab : "instagram";

  return (
    <div className="flex flex-col gap-5">
      {locked && <PreviewBanner sampleName={SAMPLE_BRAND.name} />}

      {/* 1. 사진·메모 입력 */}
      <section className={card}>
        <h2 className="text-[17px] font-bold">1. 사진 1장 또는 한 줄 메모</h2>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {photo && (
            // 방금 고른 사진의 미리보기(data URL)라 next/image 를 쓰지 않습니다.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo}
              alt="올린 매장·메뉴·제품 사진"
              className="h-28 w-24 rounded-xl border border-line object-cover shadow-sm"
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              {!locked && (
                <PhotoButton
                  label={photo ? "사진 바꾸기" : "사진 1장 올리기"}
                  busyLabel="사진 준비 중…"
                  onPick={pickPhoto}
                />
              )}
              {locked && (
                <span className="inline-flex h-11 items-center rounded-xl border border-dashed border-line bg-slate-50 px-3 text-[13px] font-semibold text-ink/55">
                  🔒 맛보기 · 샘플({SAMPLE_BRAND.name})로 미리 보는 중
                </span>
              )}
              {photo && !locked && (
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  className="h-11 rounded-xl border border-line bg-white px-3 text-[14px] font-semibold"
                >
                  사진 빼기
                </button>
              )}
            </div>
            <p className="text-[13px] leading-relaxed text-ink/55">
              매장·메뉴·제품 사진 1장이면 충분해요. 사람 얼굴·개인정보가 보이는
              사진은 피해 주세요. 사진은 AI에 보낼 때만 쓰고 저장하지 않아요.
            </p>
          </div>
        </div>

        <label htmlFor="photo-memo" className="mt-4 block">
          <span className="mb-1.5 block text-[15px] font-semibold">
            한 줄 메모{" "}
            <span className="font-normal text-ink/50">
              (사진이 없으면 꼭 적어 주세요 · 사진이 있으면 더 정확해져요)
            </span>
          </span>
          <textarea
            id="photo-memo"
            rows={2}
            value={locked ? SAMPLE_PHOTO_INPUT.memo : memo}
            readOnly={locked}
            maxLength={500}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="예) 오늘 나온 딸기 라떼, 국내산 생딸기 듬뿍 / 주말 한정 20잔"
            className={`${inputClass} resize-none`}
          />
        </label>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label htmlFor="photo-brand" className="block">
            <span className="mb-1.5 block text-[15px] font-semibold">
              가게 이름{" "}
              <span className="font-normal text-ink/50">(선택)</span>
            </span>
            <input
              id="photo-brand"
              type="text"
              value={locked ? SAMPLE_BRAND.name : brandName}
              readOnly={locked}
              maxLength={40}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="예) 모퉁이 커피"
              className={inputClass}
            />
          </label>
          <label htmlFor="photo-place" className="block">
            <span className="mb-1.5 block text-[15px] font-semibold">
              지역·업종{" "}
              <span className="font-normal text-ink/50">(선택)</span>
            </span>
            <input
              id="photo-place"
              type="text"
              value={locked ? "성수동 · 베이커리·카페" : place}
              readOnly={locked}
              maxLength={60}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="예) 구미 신평동 · 카페"
              className={inputClass}
            />
          </label>
          <label htmlFor="photo-contact" className="block">
            <span className="mb-1.5 block text-[15px] font-semibold">
              예약·문의 방법{" "}
              <span className="font-normal text-ink/50">(선택)</span>
            </span>
            <input
              id="photo-contact"
              type="text"
              value={locked ? SAMPLE_BRAND.contact : contact}
              readOnly={locked}
              maxLength={60}
              onChange={(e) => setContact(e.target.value)}
              placeholder="예) DM @morning_coffee / 054-000-0000"
              className={inputClass}
            />
          </label>
        </div>

        <label htmlFor="photo-today-note" className="mt-4 block">
          <span className="mb-1.5 block text-[15px] font-semibold">
            오늘 새 후기 / 들은 칭찬 / 손님 질문 1줄{" "}
            <span className="font-normal text-ink/50">(선택 · 내 가게 기억 카드에 자동 저장)</span>
          </span>
          <input
            id="photo-today-note"
            type="text"
            value={locked ? "" : todayNote}
            readOnly={locked}
            maxLength={120}
            onChange={(e) => setTodayNote(e.target.value)}
            placeholder="예) 오늘 손님이 '딸기가 진짜 많이 들어 있다'고 하셨어요"
            className={inputClass}
          />
        </label>

        <button
          type="button"
          onClick={run}
          disabled={!canRun}
          className="mt-4 h-14 w-full rounded-2xl bg-navy text-[17px] font-bold text-white shadow-sm hover:bg-slate-800 disabled:bg-ink/15 disabled:text-ink/45"
        >
          {locked
            ? "초대 쿠폰으로 내 사진 6대 채널 원고 만들기 →"
            : busy
              ? "사진과 메모를 읽고 6대 채널 원고를 쓰는 중… (최대 1분)"
              : "📸 6대 채널 원고 + 릴스·카드뉴스 만들기"}
        </button>
        {!locked && !canRun && !busy && (
          <p className="mt-2 text-center text-[13px] text-ink/55">
            사진 1장을 올리거나, 한 줄 메모를 2자 이상 적으면 버튼이 열려요.
          </p>
        )}
        <p className="mt-2 text-center text-[12px] leading-relaxed text-ink/55">
          <span className="mr-1.5 inline-flex items-center gap-1 rounded-full bg-mint-soft px-2 py-0.5 text-[11px] font-bold text-mint-strong">✓ SEO · GEO · AEO 최적화 반영</span>
          플랫폼별 글 내용·글자 수·말투를 완전히 분리해 씁니다 (인스타 · 스레드 · 네이버 플레이스 · 네이버 블로그(1,200자+) · 당근 · 구글)
        </p>
        <p className="mt-2 text-center text-[13px] text-ink/50">
          인스타그램 · 스레드 · 네이버 플레이스 · 네이버 블로그(1,200자+) · 당근 비즈프로필 · 구글 비즈니스 · 릴스 큐시트 · 카드뉴스 7장
        </p>
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[14px] text-red-800"
        >
          {error}
        </p>
      )}

      {shownResult && copy && shownCards && (
        <div
          id="photo-result"
          className="flex scroll-mt-20 flex-col gap-5"
          aria-live="polite"
        >
          {shownResult.notices.length > 0 && (
            <ul className="flex flex-col gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              {shownResult.notices.map((n) => (
                <li key={n} className="text-[13px] leading-relaxed text-amber-900">
                  · {n}
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[20px] font-extrabold">6대 채널 원고가 나왔어요</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint-strong">
                ✓ SEO · GEO · AEO 최적화 반영
              </span>
            </div>
            <CopyButton
              text={allCopy}
              label="6대 채널 원고 전체"
              locked={locked}
              className=""
            />
          </div>

          {copy.learned && (
            <p className="rounded-xl border border-[#F2DFE8] bg-[#FDF2F8] px-3.5 py-2.5 text-[13px] leading-snug font-semibold text-[#A82A66]">
              📈 {copy.learned}
            </p>
          )}

          {/* 6대 채널 · 릴스 · 카드뉴스 탭 */}
          <div
            role="tablist"
            aria-label="채널별 원고"
            className="flex flex-wrap gap-1 rounded-xl bg-bg p-1"
          >
            {visibleTabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={activeTab === t.key}
                onClick={() => setTab(t.key)}
                className={`h-9 shrink-0 rounded-lg px-3 text-[12.5px] font-bold whitespace-nowrap transition ${
                  activeTab === t.key
                    ? "bg-navy text-white shadow-sm"
                    : "text-ink/60 hover:bg-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "instagram" && (
            <section className={card} role="tabpanel" aria-label="인스타그램 캡션">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[18px] font-bold">📸 인스타그램 캡션</h3>
                <span className="text-[12px] font-semibold text-ink/45 tabular-nums">
                  {charLen(copy.instagram)}자
                </span>
              </div>
              <p className="mt-3 rounded-xl bg-bg px-4 py-4 text-[16px] leading-relaxed whitespace-pre-wrap">
                {copy.instagram}
              </p>
              {copy.hashtags.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {copy.hashtags.map((h) => (
                    <li
                      key={h}
                      className="rounded-full border border-mint bg-mint-soft px-2.5 py-1 text-[13px] font-semibold text-mint-strong"
                    >
                      {h}
                    </li>
                  ))}
                </ul>
              )}
              <CopyButton
                locked={locked}
                text={instaFull}
                label="인스타그램 캡션"
                block
                className="mt-3"
              />
            </section>
          )}

          {activeTab === "threads" && copy.threads && (
            <section className={card} role="tabpanel" aria-label="스레드">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[18px] font-bold">🧵 스레드</h3>
                <span className="text-[12px] font-semibold text-ink/45">
                  짧은 구어체 · 가벼운 질문 1줄
                </span>
              </div>
              <p className="mt-3 rounded-xl bg-bg px-4 py-4 text-[16px] leading-relaxed whitespace-pre-wrap">
                {copy.threads}
              </p>
              <CopyButton
                locked={locked}
                text={copy.threads}
                label="스레드"
                block
                className="mt-3"
              />
            </section>
          )}

          {activeTab === "place" && (
            <section className={card} role="tabpanel" aria-label="네이버 플레이스 소식">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[18px] font-bold">📍 네이버 플레이스 소식</h3>
                <span className="text-[12px] font-semibold text-ink/45 tabular-nums">
                  {charLen(copy.place)}자
                </span>
              </div>
              <p className="mt-3 rounded-xl bg-bg px-4 py-4 text-[16px] leading-relaxed whitespace-pre-wrap">
                {copy.place}
              </p>
              <CopyButton
                locked={locked}
                text={copy.place}
                label="네이버 플레이스 소식"
                block
                className="mt-3"
              />
            </section>
          )}

          {activeTab === "daangn" && (
            <section className={card} role="tabpanel" aria-label="당근 비즈프로필 소식">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[18px] font-bold">🥕 당근 비즈프로필 소식</h3>
                <span className="text-[12px] font-semibold text-ink/45 tabular-nums">
                  {charLen(copy.daangn)}자
                </span>
              </div>
              <p className="mt-3 rounded-xl bg-bg px-4 py-4 text-[16px] leading-relaxed whitespace-pre-wrap">
                {copy.daangn}
              </p>
              <CopyButton
                locked={locked}
                text={copy.daangn}
                label="당근 비즈프로필 소식"
                block
                className="mt-3"
              />
            </section>
          )}

          {activeTab === "google" && copy.google && (
            <section className={card} role="tabpanel" aria-label="구글 비즈니스 프로필">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[18px] font-bold">🗺️ 구글 비즈니스 프로필</h3>
                <span className="text-[12px] font-semibold text-ink/45">
                  담백한 강점 · 영업시간 · 예약/전화 CTA
                </span>
              </div>
              <p className="mt-3 rounded-xl bg-bg px-4 py-4 text-[16px] leading-relaxed whitespace-pre-wrap">
                {copy.google}
              </p>
              <CopyButton
                locked={locked}
                text={copy.google}
                label="구글 비즈니스 프로필"
                block
                className="mt-3"
              />
            </section>
          )}

          {activeTab === "reels" && copy.reels && (
            <section className={card} role="tabpanel" aria-label="릴스 촬영 큐시트">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[18px] font-bold">🎬 릴스 촬영 큐시트</h3>
                <span className="text-[12px] font-semibold text-ink/45">
                  0~2초 훅 · 3~8초 공감 · 9~15초 근거 · 끝 2초 CTA
                </span>
              </div>
              <p className="mt-3 rounded-xl bg-bg px-4 py-4 text-[15px] leading-relaxed whitespace-pre-wrap">
                {copy.reels}
              </p>
              <CopyButton
                locked={locked}
                text={copy.reels}
                label="릴스 촬영 큐시트"
                block
                className="mt-3"
              />
            </section>
          )}

          {activeTab === "blog" && (
            <section className={card} role="tabpanel" aria-label="네이버 블로그">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[18px] font-bold">📝 네이버 블로그</h3>
                <BlogCount text={copy.blog} />
              </div>
              <p className="mt-3 rounded-xl border border-line bg-bg px-4 py-3 text-[16px] font-bold">
                {copy.blogTitle}
              </p>
              <p className="mt-2 rounded-xl bg-bg px-4 py-4 text-[16px] leading-relaxed whitespace-pre-wrap">
                {copy.blog}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyButton
                  locked={locked}
                  text={`${copy.blogTitle}\n\n${copy.blog}`}
                  label="블로그 제목과 본문"
                  block
                  className="flex-1"
                />
              </div>
            </section>
          )}

          {activeTab === "cardnews" && (
            <section className={card} role="tabpanel" aria-label="카드뉴스 7장 문구">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[18px] font-bold">🃏 카드뉴스 7장 문구</h3>
                <span className="text-[12px] font-semibold text-ink/45">
                  1장 표지 → 공감 → 핵심 3장 → 체크 → CTA
                </span>
              </div>
              <ol className="mt-3 flex flex-col gap-2">
                {cardNewsSlides.map((sl, i) => (
                  <li
                    key={i}
                    className="rounded-xl border border-line bg-bg px-3.5 py-3"
                  >
                    <p className="text-[12px] font-bold text-mint-strong tabular-nums">
                      {i + 1}장
                    </p>
                    <p className="mt-0.5 text-[15.5px] leading-snug font-extrabold">
                      {sl.title}
                    </p>
                    <p className="mt-0.5 text-[14px] leading-relaxed text-ink/70">
                      {sl.body}
                    </p>
                  </li>
                ))}
              </ol>
              <CopyButton
                locked={locked}
                text={cardNewsSlides
                  .map((s, i) => `${i + 1}장. ${s.title}\n${s.body}`)
                  .join("\n\n")}
                label="카드뉴스 7장 문구"
                block
                className="mt-3"
              />
            </section>
          )}

          {/* 보조 이미지 프롬프트 */}
          <section className={card}>
            <h3 className="text-[18px] font-bold">
              🪄 다른 컷 사진이 필요할 때 (보조 이미지 프롬프트 1줄)
            </h3>
            <p className="mt-1 text-[13px] text-ink/55">
              ChatGPT 이미지 생성 등에 그대로 붙여넣으면 다른 구도의 사진을 만들 수
              있어요. (선택)
            </p>
            <p className="mt-3 rounded-xl bg-bg px-4 py-3 text-[15px] leading-relaxed">
              {shownResult.imagePrompt}
            </p>
            <CopyButton
              locked={locked}
              text={shownResult.imagePrompt}
              label="보조 이미지 생성 프롬프트"
              block
              className="mt-3"
            />
          </section>

          {/* 카드뉴스 업종별 맞춤 디자인 3안 (브라우저 Canvas · 서버 비용 0원) */}
          <CardNewsStudio
            title={shownCards.title}
            subtitle={shownCards.summary}
            points={shownCards.points}
            cta={shownCards.cta}
            label={shownCards.label}
            account={shownCards.account}
            slides={cardNewsSlides}
            className={card}
          />

          {/* 카드 이미지 4장 */}
          <CardSetMaker
            value={shownCards}
            onChange={patchCards}
            photo={locked ? null : photo}
            locked={locked}
            className={card}
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={run}
              disabled={!locked && !canRun}
              className="h-12 flex-1 rounded-2xl border border-line bg-white px-4 text-[15px] font-semibold shadow-sm hover:bg-bg disabled:opacity-50"
            >
              {busy ? "다시 만드는 중…" : "같은 사진·메모로 다시 만들기"}
            </button>
            <a
              href="/studio"
              className="inline-flex h-12 items-center rounded-2xl bg-navy px-4 text-[15px] font-semibold text-white shadow-sm hover:bg-slate-800"
            >
              콘텐츠 스튜디오로 →
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
