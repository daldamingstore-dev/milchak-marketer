"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import CustomerCompass from "@/components/CustomerCompass";
import CompassAngleGuide from "@/components/CompassAngleGuide";
import MatrixPlanCard from "@/components/MatrixPlanCard";
import {
  DnaEncyclopediaLauncher,
  DnaTypeProfile,
} from "@/components/DnaEncyclopedia";
import FirstDayMission from "@/components/FirstDayMission";
import ReferralTeaser from "@/components/ReferralTeaser";
import StoreMemoryCard from "@/components/StoreMemoryCard";
import CustomerReportCard from "@/components/CustomerReportCard";
import DeepIntakeBanner from "@/components/DeepIntakeBanner";
import { PreviewBanner } from "@/components/Paywall";
import { totalMetricsCount, subscribeMetricsChange } from "@/lib/metrics";
import { subscribeStoreChange, totalMemoryLines } from "@/lib/storeMemory";
import { STORAGE_KEYS } from "@/lib/brand";
import {
  AREA_LABEL,
  CHECKUP_QUESTION_MAP,
  readCheckupRecord,
  sortCheckups,
  weakestAreaOf,
} from "@/lib/checkup";
import { normalizeBoardState } from "@/lib/board";
import { readSavedCompass, sectorInfoFor } from "@/lib/compass";
import { SAMPLE_BRAND, SAMPLE_COMPASS } from "@/lib/sample";
import { openPaywall, useEntitlement } from "@/lib/useEntitlement";
import { resolveCompassFromAnswers } from "@/lib/compass";
import { dnaTypeForAngle } from "@/lib/dna";
import type { CheckupRecord, CompassPoint } from "@/types";

// 홈 — 밀착마케터 첫 화면 (stitch HomeCompass)
// 이용권이 열려 있으면 내 저장 나침반(또는 최근 100점 진단)을,
// 잠겨 있으면 샘플 가게 '온기제과' 기준 맛보기 미리보기를 보여 줍니다.

function readRealCompass(): CompassPoint | null {
  const saved = readSavedCompass();
  if (saved) return saved;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.checkups);
    if (!raw) return null;
    const list = JSON.parse(raw) as {
      profile?: { industry?: string; inflowType?: string; strengthType?: string } | null;
      scores?: Record<string, number> | null;
    }[];
    if (!Array.isArray(list) || list.length === 0) return null;
    const last = list[0];
    if (!last?.profile) return null;
    return resolveCompassFromAnswers(
      {
        industry: last.profile.industry ?? "",
        inflowType: last.profile.inflowType ?? "",
        strengthType: last.profile.strengthType ?? "",
      },
      last.scores ?? null,
    );
  } catch {
    return null;
  }
}

// ── 2027-01-01 7일 체험 홈 상단 (시안 03_home_5tab_lockin_390) ──────────
// 내 가게 기록 진행바 · 오늘 딱 1가지 · 2×2 숏컷 · 쌓인 기록 락인 바.
// 숫자는 이 기기에 실제로 저장된 진단·실행 보드 기록만 씁니다(없으면 안내 상태).

const GOAL_SCORE = 70;
const GRAD_BRAND = "linear-gradient(100deg, #FF66B5 0%, #F2A6BE 52%, #E8B89A 100%)";
const GRAD_PLUM =
  "radial-gradient(120% 90% at 92% 0%, rgba(242,166,190,0.30) 0%, rgba(242,166,190,0) 60%), radial-gradient(90% 70% at 0% 100%, rgba(232,184,154,0.16) 0%, rgba(232,184,154,0) 65%), linear-gradient(158deg, #1A0C25 0%, #241236 56%, #2F1842 100%)";

function readLocalCheckupList(): CheckupRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.checkups);
    if (!raw) return [];
    const list = JSON.parse(raw) as unknown;
    if (!Array.isArray(list)) return [];
    return sortCheckups(
      list
        .map((v) => readCheckupRecord(v))
        .filter((r): r is CheckupRecord => r !== null),
    );
  } catch {
    return [];
  }
}

function readPostedCount(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.board);
    if (!raw) return 0;
    const state = normalizeBoardState(JSON.parse(raw));
    return Object.values(state.checks).reduce((sum, arr) => sum + arr.length, 0);
  } catch {
    return 0;
  }
}

function firstSentence(text: string): string {
  const m = text.match(/^.+?[.?!](?:\s|$)/);
  return m ? m[0].trim() : text;
}

// '오늘 딱 1가지' 문구를 의미 단위 줄로 나눕니다(의미 단위 줄바꿈 + 외톨이 단어 0).
// 예) "'누구를 위한 + 무엇을 잘하는 + 어떻게 예약'까지 세 줄로..." →
//   '누구를 위한 / + 무엇을 잘하는 / + 어떻게 예약' / 세 줄로 소개글을 다시 적어 보세요.
const glyphLen = (s: string) => Array.from(s).length;

function splitLongLine(s: string, max = 16): string[] {
  if (glyphLen(s) <= max) return [s];
  const words = s.split(" ");
  if (words.length < 2) return [s];
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (glyphLen(next) > max && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  // 마지막 줄에 단어 하나만 남는 외톨이 줄은 앞줄과 합칩니다.
  if (
    lines.length >= 2 &&
    glyphLen(lines[lines.length - 1]) <= 3 &&
    glyphLen(`${lines[lines.length - 2]} ${lines[lines.length - 1]}`) <= max + 2
  ) {
    const tail = lines.pop()!;
    lines[lines.length - 1] = `${lines[lines.length - 1]} ${tail}`;
  }
  return lines;
}

function todayMainLines(raw: string): { text: string; small?: boolean }[] {
  const t = raw.replace(/\s+/g, " ").trim();
  // '+' 로 이은 3항목 문장은 항목별로 줄바꿈하고, 이어지는 설명은 작은 줄로 둡니다.
  if (/^['“"]/.test(t) && (t.match(/\+/g) ?? []).length >= 2) {
    const cleaned = t.replace(/(['”"])\s*까지/g, "$1");
    const parts = cleaned
      .split(/\s*\+\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    const lines: { text: string; small?: boolean }[] = parts.map((p, i) => ({
      text: i === 0 ? p : `+ ${p}`,
    }));
    const last = lines[lines.length - 1].text;
    const m = last.match(/^(.*?['”"])\s*(.+)$/);
    if (m) {
      lines[lines.length - 1] = { text: m[1] };
      lines.push({ text: m[2], small: true });
    }
    return lines;
  }
  const sentences = t.split(/(?<=[.?!])\s+/).filter(Boolean);
  const out: { text: string; small?: boolean }[] = [];
  for (const s of sentences) {
    const chunks = splitLongLine(s);
    chunks.forEach((c, i) => out.push({ text: c, small: i > 0 }));
  }
  return out.length ? out : [{ text: t }];
}

function CompassDeco({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 160 160" fill="none" aria-hidden>
      <circle cx="80" cy="80" r="70" stroke="#E8B89A" strokeOpacity="0.16" strokeWidth="1" />
      <circle cx="80" cy="80" r="54" stroke="#F2A6BE" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="2 6" />
      <path d="M80 30 L89 80 L80 130 L71 80 Z" fill="#F2A6BE" fillOpacity="0.08" stroke="#F2A6BE" strokeOpacity="0.24" strokeWidth="1" />
      <path d="M80 30 L89 80 L71 80 Z" fill="#E8B89A" fillOpacity="0.20" />
      <circle cx="80" cy="80" r="3" fill="#E8B89A" fillOpacity="0.45" />
    </svg>
  );
}

function ShortcutSvg({ kind }: { kind: "photo" | "link" | "card" | "chat" }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "h-[19px] w-[19px]",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kind === "photo") {
    return (
      <svg {...common}>
        <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
        <circle cx="8.7" cy="9.5" r="1.5" />
        <path d="M4 17l4.8-4.6a1.8 1.8 0 0 1 2.4 0l3 2.9 1.9-1.8a1.8 1.8 0 0 1 2.4 0L20 15.3" />
      </svg>
    );
  }
  if (kind === "link") {
    return (
      <svg {...common}>
        <path d="M10 14a4.2 4.2 0 0 0 5.9 0l3.1-3.1a4.2 4.2 0 0 0-5.9-5.9L11.8 6.3" />
        <path d="M14 10a4.2 4.2 0 0 0-5.9 0L5 13.1a4.2 4.2 0 0 0 5.9 5.9l1.3-1.3" />
      </svg>
    );
  }
  if (kind === "card") {
    return (
      <svg {...common}>
        <rect x="3.5" y="4.5" width="13" height="15" rx="2.6" />
        <path d="M8 9h4.2M8 12.5h4.2M8 16h2.4" />
        <rect x="15" y="8.5" width="5.5" height="11" rx="2" fill="#F0E6F5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M4 6.8A2.8 2.8 0 0 1 6.8 4h10.4A2.8 2.8 0 0 1 20 6.8v6.9a2.8 2.8 0 0 1-2.8 2.8H11l-3.8 3.2v-3.2H6.8A2.8 2.8 0 0 1 4 13.7V6.8z" />
      <path d="M8.4 9h7.2M8.4 12.2h4.6" />
    </svg>
  );
}

export default function HomeView() {
  const ent = useEntitlement();
  const [real, setReal] = useState<CompassPoint | null>(null);
  const [checked, setChecked] = useState(false);
  const [latest, setLatest] = useState<CheckupRecord | null>(null);
  const [mem, setMem] = useState<{ checkups: number; posts: number } | null>(null);
  const [lock, setLock] = useState<{ memory: number; captures: number }>({
    memory: 0,
    captures: 0,
  });
  const openedCoupon = useRef(false);

  // 이 기기에 저장된 진단 기록·실행 보드 기록 읽기 (상단 기록 바·오늘 딱 1가지·락인 바)
  useEffect(() => {
    let alive = true;
    const loadLock = () => {
      if (!alive) return;
      setLock({ memory: totalMemoryLines(), captures: totalMetricsCount() });
    };
    Promise.resolve().then(() => {
      if (!alive) return;
      const list = readLocalCheckupList();
      setLatest(list[0] ?? null);
      setMem({ checkups: list.length, posts: readPostedCount() });
      loadLock();
    });
    const offStore = subscribeStoreChange(loadLock);
    const offMetrics = subscribeMetricsChange(loadLock);
    return () => {
      alive = false;
      offStore();
      offMetrics();
    };
  }, []);

  // 로그인·가입 직후 쿠폰을 들고 오면 쿠폰 입력 모달을 바로 열어 줍니다.
  // ?openCoupon=1 (빈 입력칸) · ?coupon=INSTA-E5XYCJ (그 코드를 입력칸에 미리 채움) 둘 다 지원합니다(2027-01-01).
  useEffect(() => {
    if (ent.status !== "locked" || openedCoupon.current) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const coupon = (params.get("coupon") ?? "").trim();
      const openCoupon = params.get("openCoupon") === "1";
      if (!openCoupon && !coupon) return;
      openedCoupon.current = true;
      const reason = "초대 쿠폰 코드를 입력하면 내 가게로 모든 기능이 열려요.";
      if (coupon && coupon !== "1") openPaywall(reason, coupon);
      else openPaywall(reason);
    } catch {
      // ignore
    }
  }, [ent.status]);

  useEffect(() => {
    if (ent.status !== "active") return;
    let alive = true;
    Promise.resolve().then(() => {
      if (!alive) return;
      setReal(readRealCompass());
      setChecked(true);
    });
    return () => {
      alive = false;
    };
  }, [ent.status]);

  const locked = ent.status === "locked";
  const isSample = locked || (ent.status === "active" && checked && !real);
  const point = locked ? SAMPLE_COMPASS : (real ?? SAMPLE_COMPASS);
  const sector = sectorInfoFor(point);
  const primaryChannel = point.primaryChannel ?? sector.primaryChannel;
  const secondChannel = point.channels?.[1] ?? sector.channels[1];
  const prescription = point.prescription ?? sector.prescription;
  const dnaType = dnaTypeForAngle(point.angle);

  // 7일 체험 홈 상단 데이터 (실제 저장값만 사용 · 없으면 안내 상태)
  const total = latest?.total ?? null;
  const weakArea = latest ? weakestAreaOf(latest.areas) : null;
  const lowQ = latest ? CHECKUP_QUESTION_MAP[latest.lowest] : null;
  const ddayLabel =
    ent.status === "active" && ent.daysLeft !== null ? `D-${ent.daysLeft} 남음` : null;
  const todayRemember =
    latest && weakArea
      ? `지난 진단에서 가장 약한 곳은 ${AREA_LABEL[weakArea]}${weakArea === "trust" ? "였어요" : "이었어요"}`
      : "7일 체험 첫날, 5분이면 끝나요";
  const todayMain = lowQ
    ? firstSentence(lowQ.improve)
    : "플레이스·당근 1칸만 고쳐서 바로 조회수 올려 볼까요?";
  const todayMainLinesArr = todayMainLines(todayMain);
  const memCheckups = mem?.checkups ?? 0;
  const memPosts = mem?.posts ?? 0;
  const memMemory = lock.memory;
  const memCaptures = lock.captures;
  const memoryOn = memCheckups > 0 || memMemory > 0;
  const hasFirstRecord = memCheckups + memPosts + memMemory + memCaptures > 0;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pt-6 pb-6">
      {/* ── 심층 질문지 미작성 안내 (신규 로그인 · 7일 체험 첫 진입) ── */}
      <DeepIntakeBanner />

      {/* ── 내 가게 기록 진행바 (현재 점수 → 목표 70점 · 남은 체험일) ── */}
      <section
        aria-label="내 가게 기록"
        className="rounded-[20px] border border-[#F1E3EA] bg-white px-3.5 pt-[11px] pb-3 shadow-[0_10px_28px_-20px_rgba(36,18,54,0.35),0_1px_2px_rgba(36,18,54,0.04)]"
      >
        <div className="flex h-6 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="text-[12px] leading-none font-bold tracking-[-0.01em] whitespace-nowrap text-[#7A6787]">
              내 가게 기록
            </span>
            <span aria-hidden className="text-[11px] leading-none font-bold text-[#C9B4D1]">
              ·
            </span>
            {total !== null ? (
              <span className="inline-flex items-baseline gap-1 text-[13px] leading-none font-bold tracking-[-0.015em] whitespace-nowrap text-[#5A4766]">
                <b className="text-[14.5px] font-extrabold tracking-[-0.02em] text-ink tabular-nums">
                  {total}점
                </b>
                <span aria-hidden className="text-[11.5px] font-bold text-[#C9A2B7]">
                  →
                </span>
                <span className="font-extrabold tracking-[-0.015em] text-[#B42A6C]">
                  목표 {GOAL_SCORE}점
                </span>
              </span>
            ) : (
              <Link
                href="/checkup"
                className="text-[12px] leading-none font-bold tracking-[-0.01em] whitespace-nowrap text-[#B42A6C] underline underline-offset-2"
              >
                아직 진단 전 · 진단하러 가기
              </Link>
            )}
          </div>
          {ddayLabel && (
            <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-[#241236] px-2.5 text-[11.5px] leading-none font-extrabold tracking-[-0.01em] whitespace-nowrap text-[#FFE1EC] shadow-[0_4px_10px_-6px_rgba(36,18,54,0.65)]">
              {ddayLabel}
            </span>
          )}
        </div>
        <div className="relative mt-[9px] h-2 rounded-full bg-[#F4E8EE]">
          <span
            className="block h-2 rounded-full shadow-[0_2px_6px_-2px_rgba(255,102,181,0.55)]"
            style={{
              width: `${Math.max(0, Math.min(100, total ?? 0))}%`,
              background: GRAD_BRAND,
            }}
          />
          <span
            aria-hidden
            className="absolute top-[-3px] h-[14px] w-0.5 -translate-x-px rounded-sm bg-ink/50"
            style={{ left: `${GOAL_SCORE}%` }}
          />
        </div>
      </section>

      {/* ── 오늘 딱 1가지 (딥 플럼 히어로 카드) ── */}
      <section
        aria-label="오늘 딱 1가지"
        className="relative overflow-hidden rounded-[26px] border border-[#E8B89A]/30 px-[18px] pt-[18px] pb-5 shadow-[0_20px_40px_-22px_rgba(36,18,54,0.6)]"
        style={{ background: GRAD_PLUM }}
      >
        <CompassDeco className="pointer-events-none absolute -right-[26px] bottom-[70px] h-[150px] w-[150px]" />
        <div className="relative z-[1] flex items-center justify-between gap-2">
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#F2A6BE]/40 bg-[#F2A6BE]/[0.14] pr-[11px] pl-[9px] text-[12px] leading-none font-extrabold tracking-[-0.015em] text-[#F8C6D6]">
            <svg viewBox="0 0 24 24" className="h-[13px] w-[13px] text-[#E8B89A]" fill="currentColor" aria-hidden>
              <path d="M12 2.5l1.9 6.1 6.1 1.9-6.1 1.9L12 18.5l-1.9-6.1L4 10.5l6.1-1.9L12 2.5z" />
              <path d="M19 15.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6z" opacity=".8" />
            </svg>
            오늘 딱 1가지
          </span>
          <span className="text-[11px] leading-none font-medium tracking-[-0.005em] text-white/65">
            하나만 하면 돼요
          </span>
        </div>
        <div className="relative z-[1] mt-[18px]">
          <p className="flex items-center gap-1.5 text-[14px] leading-[1.4] font-semibold tracking-[-0.015em] text-[#F2A6BE]">
            <span className="inline-flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full bg-[#E8B89A]/[0.22] text-[#E8B89A]">
              <svg viewBox="0 0 24 24" className="h-[10px] w-[10px]" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            {todayRemember}
          </p>
          <p className="mt-[7px] flex flex-col gap-0.5 text-white">
            {todayMainLinesArr.map((l, i) => (
              <span
                key={i}
                className={
                  l.small
                    ? "block text-[17px] leading-[1.42] font-bold tracking-[-0.025em] whitespace-nowrap text-white/95"
                    : "block text-[19px] leading-[1.42] font-extrabold tracking-[-0.03em] whitespace-nowrap"
                }
              >
                {l.text}
              </span>
            ))}
          </p>
        </div>
        <Link
          href="/studio"
          className="relative z-[1] mt-6 flex h-[58px] w-full items-center justify-center gap-1.5 rounded-[18px] px-4 text-[17px] font-extrabold tracking-[-0.025em] whitespace-nowrap text-[#2B0A1B] shadow-[0_12px_24px_-10px_rgba(255,102,181,0.55),inset_0_1px_0_rgba(255,255,255,0.45)] transition active:scale-[0.99]"
          style={{ background: GRAD_BRAND }}
        >
          오늘 할 1가지 바로 만들기 <span aria-hidden>→</span>
        </Link>
      </section>

      {/* ── 2×2 숏컷 ── */}
      <section aria-label="빠른 기능" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {([
          { href: "/photo", label: "사진 → 5대 채널", kind: "photo", bg: "linear-gradient(145deg, #FDE4EF, #FFF2F7)", color: "#C0317A" },
          { href: "/quick", label: "링크 30초 진단", kind: "link", bg: "linear-gradient(145deg, #FBEDE2, #FFF7F1)", color: "#A86A3E" },
          { href: "/studio", label: "카드뉴스 200종", kind: "card", bg: "linear-gradient(145deg, #F0E6F5, #FAF5FC)", color: "#5C3A78" },
          { href: "/chat", label: "고민 상담", kind: "chat", bg: "linear-gradient(145deg, #FDE4EF, #FFF3F8)", color: "#C0317A" },
        ] as const).map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="flex h-[68px] items-center gap-2.5 rounded-[20px] border border-[#F1E3EA] bg-white px-2.5 shadow-[0_10px_28px_-20px_rgba(36,18,54,0.35),0_1px_2px_rgba(36,18,54,0.04)] transition hover:border-[#F2A6BE]/60 active:scale-[0.99]"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ background: s.bg, color: s.color }}
            >
              <ShortcutSvg kind={s.kind} />
            </span>
            <span className="text-[12.5px] leading-[1.25] font-bold tracking-[-0.025em] whitespace-nowrap text-ink">
              {s.label}
            </span>
          </Link>
        ))}
      </section>

      {/* ── 부드러운 락인 바 (쌓인 기록) ── */}
      <div
        aria-label="쌓인 내 가게 기록"
        className="flex min-h-[50px] items-center gap-2 rounded-2xl border border-[#F2DFE8] px-2.5 py-2.5"
        style={{ background: "linear-gradient(100deg, #FDF2F8 0%, #FAF1F4 55%, #FBF4EE 100%)" }}
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[#C0317A] shadow-[0_2px_6px_-3px_rgba(36,18,54,0.28)]">
          <svg viewBox="0 0 24 24" className="h-[13px] w-[13px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M6.5 4h11a1 1 0 0 1 1 1v15.5l-6.5-4-6.5 4V5a1 1 0 0 1 1-1z" />
          </svg>
        </span>
        <p className="min-w-0 text-[11.5px] leading-[1.4] font-medium tracking-[-0.02em] text-[#5E4B6B]">
          {hasFirstRecord ? (
            <>
              <b className="font-extrabold text-ink">쌓인 내 가게 기록:</b> 진단{" "}
              <b className="font-extrabold text-ink tabular-nums">{memCheckups}회</b> · 기억{" "}
              <b className="font-extrabold text-ink tabular-nums">{memMemory}줄</b> · 캡처 수치{" "}
              <b className="font-extrabold text-ink tabular-nums">{memCaptures}회</b> ·{" "}
              {memoryOn ? (
                <span className="font-extrabold text-[#B42A6C]">맞춤 AI 기억 ON</span>
              ) : (
                <span className="font-semibold text-[#7A6787]">맞춤 AI 기억 준비 중</span>
              )}
            </>
          ) : (
            <span className="font-semibold text-[#7A6787]">
              아직 첫 기록 전 · 오늘 1개만 올려도 시작돼요
            </span>
          )}
        </p>
      </div>

      <StoreMemoryCard />

      {/* 📄 내 진단 리포트 PDF (프로 2쪽 요약 · VIP 5쪽 풀 컨설팅 / 라이트·체험은 요금제 안내) */}
      <CustomerReportCard />

      <header className="px-0.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="shrink-0 text-[24px] leading-snug font-extrabold tracking-tight whitespace-nowrap">
            내 마케팅 나침반
          </h1>
          <span className="inline-flex min-w-0 items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-ink/55">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-mint" aria-hidden />
            <span className="truncate">{locked ? "맛보기" : ent.planLabel || "홈"}</span>
          </span>
        </div>
        <p className="mt-1 text-[13px] text-ink/55">
          나 대신 고민하고, 내 가게에 맞게 굴러가는 마케팅 비서
        </p>
      </header>

      {locked && <PreviewBanner sampleName={SAMPLE_BRAND.name} />}

      <FirstDayMission />

      {/* 원형 밀착 나침반 카드 */}
      <section className="mil-card flex flex-col gap-3 p-5" aria-label="내 마케팅 나침반">
        <header className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[18px] leading-tight font-bold">밀착 나침반</h2>
            <p className="mt-0.5 text-[12px] text-ink/50">
              우리 가게 고객 접점 좌표 ·{" "}
              {locked ? `${SAMPLE_BRAND.name}(샘플)` : isSample ? "샘플 (진단 전)" : "내 가게"}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-mint-soft px-2.5 py-1 text-[11.5px] font-bold text-mint-strong tabular-nums">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
            {point.angle}° 내 위치
          </span>
        </header>

        <CustomerCompass point={point} highlightLabel={locked ? "샘플 위치" : "대표님 위치"} />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-[15px] text-mint-strong" aria-hidden>
              ◉
            </span>
            <p className="text-[13px] leading-snug text-ink">
              <span className="block text-[11.5px] font-bold text-mint-strong">
                🧬 비즈니스 DNA · {dnaType.emoji} {dnaType.name}
              </span>
              {sector.scope === "local" ? "동네 단골 중심의" : "온라인 확장 중심의"}{" "}
              <b>{sector.shortLabel}</b> 포지션
              {point.zoneLabel && (
                <span className="block text-[11.5px] font-semibold text-ink/50">
                  {point.zoneLabel}
                </span>
              )}
            </p>
          </div>
          <Link
            href="/checkup"
            className="shrink-0 text-[12px] font-bold text-mint-strong hover:underline"
          >
            재측정 →
          </Link>
        </div>
      </section>

      {/* 🧭 밀착 나침반 각도 해석 — 왜 이 각도인지 · 현재 위치 · 다음 방향 */}
      <CompassAngleGuide point={point} />

      {/* 각도별 맞춤 처방 카드 */}
      <section className="mil-card flex flex-col gap-2.5 p-5" aria-label="맞춤 처방">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint-strong">
            ✓ SEO · GEO · AEO 최적화 반영
          </span>
          <span className="text-[11px] font-semibold text-ink/40">
            비즈니스 DNA 좌표 · {point.angle}° {sector.shortLabel}
          </span>
        </div>
        <h2 className="text-[18px] leading-snug font-extrabold">
          지금 1순위 주력 채널:{" "}
          <span className="text-mint-strong">{primaryChannel}</span>
          <span className="ml-1.5 text-[13px] font-semibold text-ink/45">
            &amp; {secondChannel}
          </span>
        </h2>
        <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink/70">
          <b className="text-mint-strong">{dnaType.emoji} {dnaType.name}</b> · {dnaType.tagline}
          <span className="mt-0.5 block">1순위 채널 전략 · {dnaType.strategy}</span>
        </p>
        <details className="rounded-xl border border-line bg-white p-3.5">
          <summary className="cursor-pointer text-[13px] font-bold text-mint-strong">
            🧬 내 유형 자세히 보기 · 강점 · 주의점 · 추천 채널 · 핵심 액션
          </summary>
          <DnaTypeProfile type={dnaType} className="mt-3" />
        </details>
        <p className="text-[13.5px] leading-relaxed text-ink/65">{prescription}</p>
        <ul className="flex flex-col gap-1.5 rounded-xl border border-line bg-slate-50 px-3.5 py-3">
          {sector.checklist.map((c) => (
            <li key={c} className="flex gap-2 text-[13px] leading-snug text-ink/80">
              <span className="font-bold text-mint-strong">✓</span>
              {c}
            </li>
          ))}
        </ul>
        <div className="mt-1 flex flex-col gap-2 pt-1 sm:flex-row">
          {locked ? (
            <button
              type="button"
              onClick={() =>
                openPaywall(
                  "초대 쿠폰을 입력하면 내 가게 정보로 세팅 폼과 원고를 바로 만들 수 있어요.",
                )
              }
              className="flex h-12 flex-1 items-center justify-center rounded-xl bg-navy text-[15px] font-bold text-white shadow-sm transition active:scale-[0.99]"
            >
              바로 세팅하기 →
            </button>
          ) : (
            <Link
              href="/channel-kit"
              className="flex h-12 flex-1 items-center justify-center rounded-xl bg-navy text-[15px] font-bold text-white shadow-sm transition active:scale-[0.99]"
            >
              바로 세팅하기 →
            </Link>
          )}
          <Link
            href="/checkup"
            className="flex h-12 items-center justify-center rounded-xl border border-line bg-white px-4 text-[14px] font-semibold text-ink hover:bg-slate-50"
          >
            {locked ? "진단 맛보기" : "나침반 다시 찾기"}
          </Link>
        </div>
        <DnaEncyclopediaLauncher
          currentAngle={point.angle}
          className="mt-1 w-full"
        />
      </section>

      {/* 🗺️ 밀착 매트릭스 · 나침반으로 잡은 방향을 5대 채널 실행표로 */}
      <MatrixPlanCard angle={point.angle} />

      {/* 🎁 친구 초대 → AI 10회 즉시 리셋권 */}
      <ReferralTeaser />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { href: "/checkup", label: "100점 정밀 진단", desc: "유입·신뢰·전환 점수", emoji: "📊" },
          { href: "/channel-kit", label: "5대 채널 세팅", desc: "복붙 박스 + 위치 가이드", emoji: "🎯" },
          { href: "/photo", label: "200종 카드뉴스", desc: "사진 1장 → 원고·카드", emoji: "🖼️" },
          { href: "/chat", label: "밀착코치", desc: "가게 기록 기반 질문", emoji: "💬" },
        ].map((q) => (
          <Link
            key={q.href}
            href={q.href}
            className="mil-card flex flex-col gap-1 p-3.5 transition hover:border-navy/30"
          >
            <span className="text-[20px] leading-none" aria-hidden>
              {q.emoji}
            </span>
            <span className="text-[13.5px] leading-snug font-bold">{q.label}</span>
            <span className="text-[11.5px] leading-snug text-ink/50">{q.desc}</span>
          </Link>
        ))}
      </div>

      {isSample && !locked && (
        <p className="text-center text-[12px] text-ink/45">
          아직 진단 기록이 없어 샘플({SAMPLE_BRAND.name})로 보여드려요.{" "}
          <Link href="/checkup" className="font-bold text-mint-strong underline">
            100점 진단
          </Link>
          을 하면 내 가게 각도로 바뀝니다.
        </p>
      )}
    </div>
  );
}
