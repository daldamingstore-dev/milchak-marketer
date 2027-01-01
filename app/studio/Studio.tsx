"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WeeklySection } from "@/app/result/ResultSections";
import PhotoButton from "@/components/PhotoButton";
import { STORAGE_KEYS } from "@/lib/brand";
import { readSavedCompass } from "@/lib/compass";
import { dnaTypeForAngle } from "@/lib/dna";
import {
  loadSnapshot,
  saveWeeklyOverride,
  type DiagnosisSnapshot,
} from "@/lib/lastDiagnosis";
import { fileToDataUrl } from "@/lib/photo";
import { hasLeanCanvasSignal, leanCanvasRows } from "@/lib/leanCanvas";
import { readSavedLeanCanvas } from "@/lib/leanCanvasStore";
import { normalizeBrand } from "@/lib/questions";
import { metricsPromptText, readMetrics } from "@/lib/metrics";
import { currentMatrixSummaryText } from "@/lib/matrixChecks";
import { localRedesignBlock } from "@/lib/redesignLocal";
import {
  addMemoryNote,
  memoryPromptText,
  readStoreMemory,
} from "@/lib/storeMemory";
import { authHeader } from "@/lib/supabase/client";
import { useEntitlement } from "@/lib/useEntitlement";
import {
  WEEKLY_TREND_EMOJI,
  WEEKLY_TREND_LABEL,
  latestWeeklyFeedback,
} from "@/lib/weeklyFeedback";
import type { CheckupLeanCanvas, SavedCompass, WeeklyFeedback, WeeklyTopic } from "@/types";
import BrandCardMaker from "./BrandCardMaker";

// 콘텐츠 스튜디오: 사진 올리기 → 이번 주 글감(6대 채널) → 카드뉴스 제작기.

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";

type State =
  | { status: "loading" }
  | { status: "none" }
  | { status: "ready"; snap: DiagnosisSnapshot };

function draftBrand() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    return raw ? normalizeBrand(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export default function Studio() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  // 지금까지 본 글감 제목(겹치지 않게 서버에 보냄)
  const [seen, setSeen] = useState<string[]>([]);
  const [round, setRound] = useState(0);
  // 4방향 밀착 나침반 추천 주력 채널 (진단 결과에서 저장된 위치)
  const [compass, setCompass] = useState<SavedCompass | null>(null);
  // /checkup Step 4 비즈니스 캔버스 · 기록 탭 성과 피드백 (다음 글감 추천에 반영)
  const [leanCanvas, setLeanCanvas] = useState<CheckupLeanCanvas | null>(null);
  const [feedback, setFeedback] = useState<WeeklyFeedback | null>(null);
  const [todayNote, setTodayNote] = useState("");
  const ent = useEntitlement();

  useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => {
      if (!alive) return;
      setCompass(readSavedCompass());
      setLeanCanvas(readSavedLeanCanvas());
      setFeedback(latestWeeklyFeedback());
    });
    loadSnapshot().then((snap) => {
      if (!alive) return;
      setState(
        snap && snap.weekly.length > 0
          ? { status: "ready", snap }
          : { status: "none" },
      );
    });
    return () => {
      alive = false;
    };
  }, []);

  if (state.status === "loading") {
    return <p className={`${card} text-ink/60`}>최근 진단을 불러오는 중…</p>;
  }
  if (state.status === "none") {
    return (
      <div className={`${card} text-[16px] leading-relaxed text-ink/75`}>
        아직 글감이 없어요. 진단을 받으면 이번 주 글감 3개가 이곳에 채워져요.
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/result"
            className="inline-flex h-11 items-center rounded-xl bg-navy px-4 text-[15px] font-semibold text-white"
          >
            진단 리포트 보기
          </Link>
          <Link
            href="/interview"
            className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-4 text-[15px] font-semibold"
          >
            새 진단하기
          </Link>
        </div>
      </div>
    );
  }

  const { snap } = state;
  const dnaType = compass ? dnaTypeForAngle(compass.angle) : null;

  async function pickPhoto(file: File) {
    try {
      setPhoto(await fileToDataUrl(file));
      setNotice(
        "사진을 올렸어요. [새 글감 3개 다시 받기]를 누르면 사진 속 분위기를 원고에 담아요.",
      );
    } catch {
      setNotice("사진 파일을 열 수 없어요. JPG·PNG 사진을 올려 주세요.");
    }
  }

  async function regenerate() {
    if (busy) return;
    setBusy(true);
    setNotice("새 글감과 6개 채널 원고를 쓰는 중이에요. 30초쯤 걸려요.");
    const titles = [...seen, ...snap.weekly.map((t) => t.title)].slice(-12);
    const mem = readStoreMemory();
    const note = todayNote.trim();
    const promptCtx = {
      storeMemory: memoryPromptText(mem),
      recentMetrics: metricsPromptText(readMetrics()),
      businessDna: compass
        ? `${dnaType ? `${dnaType.emoji} ${dnaType.name} · ${dnaType.tagline} · ` : ""}1순위 주력 채널: ${compass.primaryChannel ?? compass.channels?.[0] ?? ""}`
        : "",
      todayInput: note,
      redesign: localRedesignBlock(),
      matrixCheckSummary: currentMatrixSummaryText(),
    };
    try {
      const res = await fetch("/api/weekly", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(await authHeader()),
        },
        body: JSON.stringify({
          brand: draftBrand(),
          photo,
          exclude: titles,
          leanCanvas: leanCanvas && hasLeanCanvasSignal(leanCanvas) ? leanCanvas : null,
          feedback: feedback ?? null,
          ...promptCtx,
        }),
        signal: AbortSignal.timeout(120_000),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        topics?: WeeklyTopic[];
        example?: boolean;
        message?: string;
      };
      // AI가 모두 실패한 예시 응답이면 지금 글감을 그대로 둡니다.
      if (!d.ok || !d.topics?.length || d.example) {
        setNotice(
          d.message || "새 글감을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.",
        );
        return;
      }
      saveWeeklyOverride(d.topics);
      if (note) addMemoryNote(note, "manual");
      setSeen(titles);
      setRound((r) => r + 1);
      setState({
        status: "ready",
        snap: { ...snap, weekly: d.topics, weeklyExample: false },
      });
      setNotice(d.message || "새 글감 3개를 받았어요.");
    } catch {
      setNotice("연결이 원활하지 않아요. 잠시 뒤 다시 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {compass && (
        <section className="rounded-2xl border border-navy bg-navy p-4 text-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-mint px-2.5 py-1 text-[11px] font-bold text-navy">
              🧬 비즈니스 DNA · {dnaType ? `${dnaType.emoji} ${dnaType.name}` : "정밀 나침반"}
            </span>
            <span className="text-[12px] font-bold text-white/80 tabular-nums">
              {compass.zoneLabel ? `${compass.angle}° ${compass.zoneLabel}` : compass.bearing}
            </span>
          </div>
          {dnaType && (
            <p className="mt-1.5 text-[12.5px] font-semibold text-mint">
              {dnaType.tagline} · {dnaType.strategy}
            </p>
          )}
          <p className="mt-2 text-[17px] leading-snug font-bold">
            추천 주력 채널: {compass.primaryChannel ?? compass.channels[0]}{" "}
            <span className="text-white/40">·</span> {compass.channels[1]}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-white/70">
            {compass.prescription ?? `${compass.summary}.`} 아래 이번 주 글감의 채널 탭에서 추천
            채널을 먼저 보여 드려요.
          </p>
          <Link
            href="/channel-kit"
            className="mt-3 inline-flex min-h-9 items-center rounded-xl bg-mint px-3 py-1.5 text-[13px] font-bold text-navy"
          >
            채널 최적화로 1순위 채널 문구 만들기 →
          </Link>
        </section>
      )}

      {leanCanvas && hasLeanCanvasSignal(leanCanvas) && (
        <section
          aria-label="비즈니스 캔버스 반영"
          className="rounded-2xl border border-line bg-white p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-bold text-ink">
              🧩 비즈니스 캔버스 · 고객 가치 설계를 글감에 반영 중
            </p>
            <Link href="/checkup" className="text-[12px] font-bold text-mint-strong hover:underline">
              비즈니스 캔버스 고치기 →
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
        </section>
      )}

      {feedback && (
        <section
          aria-label="지난주 성과 피드백 반영"
          className="flex flex-col gap-1.5 rounded-2xl border border-mint/40 bg-mint-soft px-4 py-3 text-[13px] shadow-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-ink/80">
            <b className="text-mint-strong">
              지난주 성과 피드백 반영 중 · {WEEKLY_TREND_EMOJI[feedback.trend]}{" "}
              {WEEKLY_TREND_LABEL[feedback.trend]}
            </b>
            {feedback.bestTopic ? ` · 잘된 글감 “${feedback.bestTopic}”` : ""}
            {ent.status === "active" && ent.plan === "light" ? (
              <span className="mt-0.5 block text-[12px] text-ink/55">
                라이트 · 주간 성과 피드백 AI 리포트 & 다음 주 자동 처방은 프로부터 열려요.
              </span>
            ) : null}
          </p>
          <Link
            href="/tracker"
            className="shrink-0 text-[12px] font-bold text-mint-strong hover:underline"
          >
            이번 주 체크 바꾸기 →
          </Link>
        </section>
      )}

      {snap.matrix && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white px-5 py-3 text-[14px] shadow-sm">
          <span className="font-semibold text-ink/60">우리 가게 채널 순서</span>
          {snap.matrix.channels.map((c) => (
            <span
              key={c.rank}
              className="rounded-full bg-mint-soft px-2.5 py-0.5 font-semibold text-mint-strong"
            >
              {c.rank}순위 {c.channel}
            </span>
          ))}
          <span className="text-ink/45">({snap.matrix.label})</span>
        </div>
      )}

      <section aria-label="가게 사진" className={card}>
        <div className="flex flex-wrap items-center gap-4">
          {photo && (
            // 방금 고른 사진의 미리보기(data URL)라 next/image 를 쓰지 않습니다.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo}
              alt="올린 가게·제품 사진"
              className="h-20 w-20 rounded-xl border border-line object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-bold">
              가게/제품 사진 올리기 (선택)
            </h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink/60">
              사진 속 제품·분위기를 원고에 담고, 카드 이미지 배경으로도 쓸 수
              있어요. 사람 얼굴·개인정보가 보이는 사진은 피해 주세요.
            </p>
          </div>
          <PhotoButton
            label={photo ? "사진 바꾸기" : "사진 올리기"}
            busyLabel="처리 중…"
            onPick={pickPhoto}
          />
          {photo && (
            <button
              type="button"
              onClick={() => setPhoto(null)}
              className="h-11 rounded-xl border border-line px-3 text-[14px] font-semibold"
            >
              빼기
            </button>
          )}
        </div>
      </section>

      {notice && (
        <p
          role="status"
          className="rounded-xl bg-mint-soft px-4 py-3 text-[14px] text-ink/80"
        >
          {notice}
        </p>
      )}

      <section aria-label="오늘의 재료 1줄" className={card}>
        <label htmlFor="studio-today-note" className="block">
          <span className="block text-[15px] font-bold text-ink">
            오늘 새 후기 / 들은 칭찬 / 손님 질문 1줄{" "}
            <span className="font-normal text-ink/50">
              (선택 · 새 글감 받을 때 반영 + 내 가게 기억 카드에 자동 저장)
            </span>
          </span>
          <input
            id="studio-today-note"
            type="text"
            value={todayNote}
            maxLength={120}
            onChange={(e) => setTodayNote(e.target.value)}
            placeholder="예) 오늘 손님이 '주차가 편해서 좋다'고 하셨어요"
            className="mt-2 h-11 w-full rounded-xl border border-line bg-white px-3 text-[14px] font-semibold outline-none placeholder:text-ink/35 focus:border-mint"
          />
          <p className="mt-1.5 text-[12px] leading-snug text-ink/50">
            적어 두고 [새 글감 3개 다시 받기]를 누르면 여섯 채널 원고(인스타·스레드·네이버
            플레이스·네이버 블로그·당근·구글)에 바로 반영해요.
          </p>
        </label>
      </section>

      <WeeklySection
        key={round}
        topics={snap.weekly}
        example={snap.weeklyExample}
        className={card}
        priority={compass?.studioChannels}
        right={
          <button
            type="button"
            onClick={regenerate}
            disabled={busy}
            className="h-10 rounded-xl bg-navy px-4 text-[14px] font-bold text-white disabled:opacity-60"
          >
            {busy ? "만드는 중…" : "새 글감 3개 다시 받기"}
          </button>
        }
      />
      <BrandCardMaker
        key={`card-${round}`}
        brandName={snap.brandName || "우리 가게"}
        place={snap.place}
        statement={snap.statement}
        topics={snap.weekly}
        photo={photo}
        className={card}
      />
      <p className="text-[13px] text-ink/50">
        {snap.source === "db" ? "저장된 최근 진단 기준이에요. " : ""}AI
        초안입니다. 대표가 확인한 뒤 사용하세요.
      </p>
    </div>
  );
}
