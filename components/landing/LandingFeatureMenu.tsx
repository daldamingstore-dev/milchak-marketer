"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BeforeAfter } from "@/components/Charts";
import CompassMatrixFlow from "@/components/CompassMatrixFlow";
import { DnaEncyclopediaLauncher } from "@/components/DnaEncyclopedia";
import {
  CompassDemo,
  LandingSectorCards,
  LockedCopyButton,
  StartCta,
} from "@/components/landing/LandingClient";
import { KIT_CHANNELS, kitFieldLimitText, textLength } from "@/lib/channelKit";
import { SAMPLE_BRAND, SAMPLE_COACH_EXAMPLES, sampleKit } from "@/lib/sample";

// 2단 핵심 기능 메뉴 (5칸) + 클릭 시 열리는 하단 시트/중앙 모달.
// 메인에는 카드 겉면만 간결하게 보여 주고, 기존 쇼룸 컴포넌트는 시트 안으로 옮겨 담았습니다.
// 기존 해시 앵커(#compass·#channels·#cards·#seo·#coach)로 들어와도 해당 시트가 열립니다.

type SheetId = "compass" | "setup" | "content" | "report" | "coach";

const HASH_TO_SHEET: Record<string, SheetId> = {
  "#compass": "compass",
  "#dna": "compass",
  "#channels": "setup",
  "#seo": "setup",
  "#cards": "content",
  "#report": "report",
  "#coach": "coach",
};

const SHEET_TO_HASH: Record<SheetId, string> = {
  compass: "#compass",
  setup: "#channels",
  content: "#cards",
  report: "#report",
  coach: "#coach",
};

const CARD_SWATCHES: {
  name: string;
  bg: string;
  fg: string;
  accent: string;
  tag: string;
  title: string;
  layout: "editorial" | "band" | "frame" | "split";
}[] = [
  { name: "봄·깔끔", bg: "#FFFFFF", fg: "#0F172A", accent: "#10B981", tag: "SPRING", title: "새 봄 메뉴가\n도착했어요", layout: "editorial" },
  { name: "여름·임팩트", bg: "#0EA5E9", fg: "#FFFFFF", accent: "#FDE047", tag: "SUMMER", title: "여름엔\n이 메뉴", layout: "band" },
  { name: "가을·감성", bg: "#F6EFE3", fg: "#5B3A1E", accent: "#C2703D", tag: "AUTUMN", title: "가을의\n온기를 담아", layout: "frame" },
  { name: "겨울·다크", bg: "#0A1120", fg: "#F8FAFC", accent: "#34D399", tag: "WINTER", title: "겨울 한정\n시그니처", layout: "split" },
  { name: "연말·이벤트", bg: "#1E1B4B", fg: "#FFFFFF", accent: "#FBBF24", tag: "EVENT", title: "연말 감사\n쿠폰", layout: "band" },
  { name: "봄·감성", bg: "#FDF2F8", fg: "#831843", accent: "#EC4899", tag: "SPRING", title: "벚꽃 시즌\n한정 구성", layout: "frame" },
  { name: "여름·깔끔", bg: "#F0FDFA", fg: "#134E4A", accent: "#0D9488", tag: "SUMMER", title: "시원하게\n한 잔", layout: "editorial" },
  { name: "가을·다크", bg: "#1C1917", fg: "#FAFAF9", accent: "#F59E0B", tag: "AUTUMN", title: "가을 신상\n공개", layout: "split" },
];

type MenuCard = {
  id: SheetId;
  no: string;
  badge: string;
  title: React.ReactNode;
  sub: string;
  desc: React.ReactNode;
  wide?: boolean;
};

const MENU_CARDS: MenuCard[] = [
  {
    id: "compass",
    no: "01",
    badge: "방향 진단",
    title: "밀착 나침반 · 비즈니스 DNA",
    sub: "0°~359° 방향 진단 · 비즈니스 DNA 16종",
    desc: "내 가게의 현재 위치와 1순위 주력 채널을 찾아요.",
  },
  {
    id: "setup",
    no: "02",
    badge: "간판·프로필 세팅",
    title: (
      <>
        밀착 마케팅 매트릭스 · <span className="whitespace-nowrap">6대 채널 세팅</span>
      </>
    ),
    sub: "인스타 · 스레드 · 네이버 플레이스 · 네이버 블로그 · 당근 · 구글",
    desc: "마케팅 매트릭스로 한 번 제대로 맞추는 간판·검색(SEO·GEO·AEO) 최적화",
  },
  {
    id: "content",
    no: "03",
    badge: "매일 업로드 글 · 검색/AI 최적화",
    title: "매일 콘텐츠 발행",
    sub: "인스타 · 스레드 · 네이버 플레이스 · 네이버 블로그 · 당근 · 구글",
    desc: (
      <>
        사진 1장 올리면 <b className="font-bold text-ink/80">SEO·GEO·AEO 최적화 원고</b>·카드뉴스
        500종으로 바로 완성
      </>
    ),
  },
  {
    id: "report",
    no: "04",
    badge: "실행 기록 · 성과",
    title: "성장 리포트",
    sub: "실행 완료 체크 · 조회수·문의 변화 · Before/After",
    desc: "내가 실행한 세팅과 콘텐츠가 어떻게 쌓이고 바뀌었는지 리포트로 한눈에 봐요.",
  },
  {
    id: "coach",
    no: "05",
    badge: "1:1 전담 코칭",
    title: "AI 밀착 코치",
    sub: "우리 가게 정보 기반 · 업종별 맞춤 코칭",
    desc: (
      <>
        내 가게 데이터와 사례를 바탕으로
        <br />
        다음 할 일을 1:1로 물어요.
      </>
    ),
    wide: true,
  },
];

const SHEET_META: Record<
  SheetId,
  { no: string; badge: string; title: string }
> = {
  compass: { no: "01", badge: "방향 진단", title: "밀착 나침반 · 비즈니스 DNA" },
  setup: {
    no: "02",
    badge: "간판·프로필 세팅",
    title: "밀착 마케팅 매트릭스 · 6대 채널 세팅",
  },
  content: {
    no: "03",
    badge: "매일 업로드 글 · 검색/AI 최적화",
    title: "매일 콘텐츠 발행",
  },
  report: {
    no: "04",
    badge: "실행 기록 · 성과",
    title: "성장 리포트",
  },
  coach: {
    no: "05",
    badge: "1:1 전담 코칭",
    title: "AI 밀착 코치",
  },
};

function SheetIcon({ id }: { id: SheetId }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "h-[21px] w-[21px]",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (id === "compass") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M15.4 8.6l-1.9 4.9-4.9 1.9 1.9-4.9z" />
      </svg>
    );
  }
  if (id === "setup") {
    return (
      <svg {...common}>
        <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
        <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
        <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
        <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
      </svg>
    );
  }
  if (id === "content") {
    return (
      <svg {...common}>
        <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17z" />
        <path d="M13.5 7.5l3 3" />
      </svg>
    );
  }
  if (id === "report") {
    return (
      <svg {...common}>
        <path d="M4 19h16" />
        <path d="M7 16v-4M12 16V8M17 16v-6" />
        <path d="M5 7l4-3 3 2 5-3" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M4 5.5h16v11H8.5L4 20z" />
      <path d="M8.5 10h7M8.5 13h4.5" />
    </svg>
  );
}

function SheetNotice({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 flex gap-2.5 rounded-2xl border border-rose/25 bg-rose-soft/70 px-3.5 py-3 text-[13px] leading-relaxed text-ink/75">
      <span
        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose text-[11px] font-extrabold text-night"
        aria-hidden
      >
        i
      </span>
      <p className="min-w-0 break-keep">{children}</p>
    </div>
  );
}

function SheetSubHead({
  kicker,
  title,
  desc,
}: {
  kicker: string;
  title: React.ReactNode;
  desc?: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      <p className="text-[12px] font-bold text-mint-strong">{kicker}</p>
      <h3 className="mt-1 text-[19px] leading-snug font-extrabold tracking-tight text-ink sm:text-[22px]">
        {title}
      </h3>
      {desc ? (
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink/60">{desc}</p>
      ) : null}
    </div>
  );
}

export default function LandingFeatureMenu() {
  const [openId, setOpenId] = useState<SheetId | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);

  const restoreFocus = useCallback(() => {
    const el = lastFocusRef.current;
    lastFocusRef.current = null;
    if (el && document.contains(el)) {
      try {
        el.focus({ preventScroll: true });
      } catch {
        el.focus();
      }
    }
  }, []);

  const openSheet = useCallback((id: SheetId) => {
    lastFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpenId(id);
    try {
      const hash = SHEET_TO_HASH[id];
      if (window.location.hash !== hash) {
        const prev =
          window.history.state && typeof window.history.state === "object"
            ? (window.history.state as Record<string, unknown>)
            : {};
        window.history.pushState({ ...prev, milSheet: id }, "", hash);
      } else if (
        window.history.state &&
        typeof window.history.state === "object" &&
        "milSheet" in window.history.state
      ) {
        const cur = { ...(window.history.state as Record<string, unknown>) };
        delete cur.milSheet;
        window.history.replaceState(cur, "", window.location.href);
      }
    } catch {
      // 히스토리 갱신이 막힌 환경에서도 시트는 그대로 열립니다.
    }
  }, []);

  const closeSheet = useCallback(
    (fromPop = false) => {
      setOpenId(null);
      if (!fromPop) {
        try {
          const st =
            window.history.state && typeof window.history.state === "object"
              ? (window.history.state as Record<string, unknown>)
              : null;
          if (st && "milSheet" in st) {
            window.history.back();
          } else if (HASH_TO_SHEET[window.location.hash]) {
            window.history.replaceState(
              window.history.state,
              "",
              window.location.pathname + window.location.search,
            );
          }
        } catch {
          // 주소만 정리하지 못해도 시트는 닫힙니다.
        }
      }
      window.setTimeout(restoreFocus, 0);
    },
    [restoreFocus],
  );

  // 첫 진입 시 기존 해시(#compass·#channels·#seo·#cards·#coach)가 있으면 해당 시트를 엽니다.
  useEffect(() => {
    const sid = HASH_TO_SHEET[window.location.hash];
    if (!sid) return;
    // 새로고침으로 들어온 경우 상태에 남은 milSheet를 지워, 닫을 때 이전 페이지로 튀지 않게 합니다.
    try {
      const st = window.history.state;
      if (st && typeof st === "object" && "milSheet" in st) {
        const cur = { ...(st as Record<string, unknown>) };
        delete cur.milSheet;
        window.history.replaceState(cur, "", window.location.href);
      }
    } catch {
      // 상태를 정리하지 못해도 시트는 엽니다.
    }
    // 하이드레이션 직후 한 틱 뒤에 열어 서버 렌더와 어긋나지 않게 합니다.
    const t = window.setTimeout(() => setOpenId(sid), 0);
    return () => window.clearTimeout(t);
  }, []);

  // 뒤로가기/앞으로가기와 시트 상태를 맞춥니다.
  useEffect(() => {
    const onPop = () => {
      const sid = HASH_TO_SHEET[window.location.hash];
      if (sid) {
        setOpenId(sid);
      } else {
        setOpenId((cur) => {
          if (cur) window.setTimeout(restoreFocus, 0);
          return null;
        });
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [restoreFocus]);

  // 시트가 열린 동안 body 스크롤 잠금
  useEffect(() => {
    if (!openId) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [openId]);

  // 열릴 때 시트로 포커스 이동
  useEffect(() => {
    if (!openId) return;
    const t = window.setTimeout(() => panelRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [openId]);

  // Escape로 닫기 — 안쪽 모달(DNA 도감·요금제 안내)이 열려 있으면 그 모달만 닫습니다.
  useEffect(() => {
    if (!openId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const openDialogs = document.querySelectorAll(
        '[role="dialog"][aria-modal="true"]',
      );
      if (openDialogs.length > 1) return;
      e.preventDefault();
      closeSheet();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openId, closeSheet]);

  const place = sampleKit("place");
  const daangn = sampleKit("daangn");
  const insta = sampleKit("instagram");
  const google = sampleKit("google");
  const threads = sampleKit("threads");
  const blog = sampleKit("blog");
  const meta = openId ? SHEET_META[openId] : null;

  return (
    <>
      <section
        id="features"
        aria-labelledby="features-title"
        className="mx-auto w-full max-w-6xl px-5 py-12 sm:py-14 lg:px-10 lg:py-16"
      >
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-rose/30 bg-rose-soft px-3 py-1 text-[12px] font-bold text-rose-strong">
            무엇을 해드리나요?
          </span>
          <h2
            id="features-title"
            className="mt-3 text-[24px] leading-snug font-extrabold tracking-tight text-ink sm:text-[30px]"
          >
            한 번 세팅과 매일 발행,
            <br className="sm:hidden" /> 나눠서 챙겨드려요.
          </h2>
          <p className="mt-2.5 text-[13.5px] leading-relaxed break-keep text-ink/60 sm:text-[14.5px]">
            <b className="font-bold text-ink/80">밀착 나침반</b> ·{" "}
            <b className="font-bold text-ink/80">밀착 마케팅 매트릭스</b> ·{" "}
            <b className="font-bold text-ink/80">비즈니스 DNA</b>로
            <br />
            가게 간판을 한 번 맞추고, 매일 콘텐츠는
            <br />
            SEO·GEO·AEO 최적화로 올려요.
          </p>
        </div>

        <div className="mx-auto mt-7 grid max-w-4xl gap-3 md:grid-cols-2">
          {MENU_CARDS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => openSheet(c.id)}
              aria-haspopup="dialog"
              className={`group mil-card flex h-full w-full items-start gap-3.5 p-4 text-left transition duration-200 hover:border-rose/45 hover:shadow-[0_16px_36px_-24px_rgba(36,18,54,0.35)] focus-visible:ring-2 focus-visible:ring-rose/55 focus-visible:outline-none active:scale-[0.995] sm:p-5 ${
                c.wide ? "md:col-span-2" : ""
              }`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-soft text-rose-strong">
                <SheetIcon id={c.id} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-gold-strong tabular-nums">
                      {c.no}
                    </span>
                    <span className="rounded-full border border-rose/25 bg-rose-soft px-2 py-0.5 text-[10.5px] font-bold text-rose-strong">
                      {c.badge}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-white text-[16px] leading-none text-ink/40 transition group-hover:border-rose/40 group-hover:bg-rose-soft group-hover:text-rose-strong"
                  >
                    ›
                  </span>
                </span>
                <span className="mt-1 block text-[17.5px] leading-snug font-extrabold tracking-tight break-keep text-ink sm:text-[18px]">
                  {c.title}
                </span>
                <span className="mt-0.5 block text-[12.5px] leading-snug font-semibold break-keep text-rose-strong">
                  {c.sub}
                </span>
                <span className="mt-1 block text-[13px] leading-relaxed break-keep text-ink/65">
                  {c.desc}
                </span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-center text-[12px] leading-relaxed break-keep text-ink/45">
          샘플 가게 ‘{SAMPLE_BRAND.name}’ 맛보기예요.
          <br />
          각 카드를 눌러 자세히 확인해 보세요.
        </p>
      </section>

      {openId && meta ? (
        <div
          className="mil-sheet-backdrop fixed inset-0 z-[110] flex items-end justify-center bg-night/65 backdrop-blur-sm md:items-center md:p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeSheet();
          }}
        >
          <div
            ref={panelRef}
            key={openId}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`sheet-title-${openId}`}
            className="mil-sheet-panel relative flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[28px] border border-line bg-bg shadow-[0_30px_90px_-20px_rgba(20,12,28,0.65)] outline-none md:max-h-[85dvh] md:rounded-[28px]"
          >
            <div className="flex shrink-0 justify-center pt-2.5 pb-1 md:hidden" aria-hidden>
              <span className="h-1 w-10 rounded-full bg-ink/15" />
            </div>

            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line bg-white px-5 py-3.5 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-[11px] font-bold tracking-[0.02em] text-rose-strong">
                  <span className="font-mono text-gold-strong tabular-nums">{meta.no}</span>
                  <span>{meta.badge}</span>
                </p>
                <h2
                  id={`sheet-title-${openId}`}
                  className="mt-0.5 text-[19px] leading-snug font-extrabold tracking-tight text-ink sm:text-[22px]"
                >
                  {meta.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => closeSheet()}
                aria-label="닫기"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-[16px] text-ink/60 transition hover:bg-[#fbf4f7] hover:text-ink"
              >
                ✕
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
              {openId === "compass" ? (
                <div>
                  <CompassMatrixFlow className="mb-4" concise />
                  <CompassDemo />
                  <div className="mt-5 flex flex-col items-center gap-2">
                    <DnaEncyclopediaLauncher />
                    <p className="text-center text-[12px] leading-relaxed text-ink/50">
                      16가지 비즈니스 DNA 유형의 강점·주의점·추천 채널·핵심 액션을 한눈에
                      볼 수 있어요.
                    </p>
                  </div>
                  <div className="mt-6">
                    <p className="text-[12px] font-bold text-mint-strong">
                      🗺️ 밀착 마케팅 매트릭스 · 4분면별 6대 채널 실행표
                    </p>
                    <h3 className="mt-1 text-[18px] leading-snug font-extrabold sm:text-[21px]">
                      동네 상권형 ↔ 온라인 확장형 × 실력·검증형 ↔ 분위기·감성형
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink/60">
                      궁금한 분면을 누르면 6대 채널별 실행 항목과 전략 코멘트가 펼쳐져요.
                    </p>
                  </div>
                  <div className="mt-3">
                    <LandingSectorCards />
                  </div>
                </div>
              ) : null}

              {openId === "setup" ? (
                <div>
                  <SheetNotice>
                    매일 올리는 글이 아니라, 손님이 처음 검색해 들어왔을 때 보는{" "}
                    <b className="font-bold text-ink">
                      프로필·가게 정보·키워드 간판 세팅
                    </b>
                    이에요.
                  </SheetNotice>

                  <SheetSubHead
                    kicker="02 · 6대 채널 최적화 세팅"
                    title={
                      <>
                        플랫폼마다 다른 입력 칸에 맞춰,
                        <br className="hidden sm:block" /> 그대로 붙여넣는 세팅 폼
                      </>
                    }
                    desc="인스타그램·스레드·네이버 플레이스·네이버 블로그·당근 비즈프로필·구글 비즈니스 프로필. 각 플랫폼의 실제 입력 칸(소개글·키워드·고정 첫 글·카테고리·예약 안내·하단 서명)에 맞춘 복붙 박스와 1줄 입력 위치 가이드, 완료 체크박스를 제공합니다."
                  />

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {KIT_CHANNELS.map((c) => (
                      <div key={c.key} className="mil-card flex flex-col p-3.5">
                        <span className="text-[22px] leading-none" aria-hidden>
                          {c.emoji}
                        </span>
                        <h3 className="mt-1.5 text-[14.5px] font-bold">{c.label}</h3>
                        <p className="mt-0.5 text-[11.5px] leading-snug text-ink/55">
                          {c.tagline}
                        </p>
                        <ul className="mt-2 flex flex-col gap-1 text-[11.5px] leading-snug text-ink/65">
                          {c.fields.map((f) => (
                            <li key={f.key}>
                              · {f.label}{" "}
                              <span className="text-ink/45">{kitFieldLimitText(f)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 grid gap-3 lg:grid-cols-2">
                    <div className="mil-card p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-[15px] font-bold">
                          📍 네이버 플레이스 맞춤 세팅 폼{" "}
                          <span className="text-[12px] font-semibold text-ink/45">맛보기</span>
                        </h3>
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-soft px-2.5 py-0.5 text-[11px] font-bold text-rose-strong">
                          ✓ SEO · GEO · AEO 최적화 반영
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold">
                          3초 소개글 (플레이스 소개)
                        </span>
                        <LockedCopyButton />
                      </div>
                      <p className="mt-1 text-[12px] text-rose-strong">
                        스마트플레이스 &gt; 업체정보 &gt; 소개글 칸에 붙여넣으세요
                      </p>
                      <p className="mt-2 rounded-xl border border-line bg-[#faf4f7] px-3.5 py-3 text-[13px] leading-relaxed text-ink/80">
                        {place.intro}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold">대표 키워드 5개</span>
                        <LockedCopyButton />
                      </div>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {place.keywords.slice(0, 5).map((k) => (
                          <li
                            key={k}
                            className="rounded-full border border-line bg-white px-2.5 py-1 text-[12px] font-semibold"
                          >
                            {k}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-[11.5px] text-ink/45 tabular-nums">
                        {textLength(place.intro)}자 · 규격 500자 이내
                      </p>
                    </div>

                    <div className="flex flex-col gap-3">
                      {[
                        {
                          title: "📸 인스타그램 프로필",
                          result: insta,
                          guide: "프로필 > 소개글(바이오) 칸",
                        },
                        {
                          title: "🧵 스레드 프로필",
                          result: threads,
                          guide: "프로필 편집 > 소개글(바이오) 칸",
                        },
                        {
                          title: "📝 네이버 블로그",
                          result: blog,
                          guide: "블로그 관리 > 기본 정보 > 소개글 칸",
                        },
                        {
                          title: "🥕 당근 비즈프로필",
                          result: daangn,
                          guide: "당근 비즈프로필 > 가게 소개 칸",
                        },
                        {
                          title: "🗺️ 구글 비즈니스 프로필",
                          result: google,
                          guide: "구글 비즈니스 > 정보 > 업체 설명 칸",
                        },
                      ].map((row) => (
                        <div key={row.title} className="mil-card p-4">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-[14px] font-bold">{row.title}</h3>
                            <LockedCopyButton />
                          </div>
                          <p className="mt-1 text-[11.5px] text-rose-strong">{row.guide}</p>
                          <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-ink/70">
                            {row.result.intro}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-8 border-t border-line pt-6">
                    <SheetSubHead
                      kicker="간판·검색 최적화 · SEO · GEO · AEO"
                      title={
                        <>
                          네이버 검색에도, AI 검색 추천에도
                          <br className="hidden sm:block" /> 걸리는 간판으로 맞춰 드려요.
                        </>
                      }
                      desc="인스타그램·스레드·네이버 플레이스·네이버 블로그·당근 비즈프로필·구글 비즈니스에 들어가는 가게 소개·키워드·소식 칸에 SEO(네이버 검색), GEO(생성형 AI 검색 노출), AEO(답변 엔진 최적화)를 자동 반영하고 화면에 ‘SEO · GEO · AEO 최적화 반영’ 배지를 표시합니다. 플랫폼별 글자 수·말투는 완전히 분리돼요."
                    />
                    <div className="grid gap-3 md:grid-cols-3">
                      {[
                        {
                          k: "SEO",
                          t: "네이버 검색 최적화",
                          d: "지역명+업종+대표 상품 키워드를 첫 문장·제목·해시태그에 자연스럽게 배치해 동네 검색 상위 노출을 노려요.",
                        },
                        {
                          k: "GEO",
                          t: "AI 검색 추천 최적화",
                          d: "ChatGPT·제미나이 같은 AI가 ‘어디·무엇·어떻게’ 질문에 인용하기 쉬운 사실 문장·구조로 정리해요.",
                        },
                        {
                          k: "AEO",
                          t: "답변 엔진 최적화",
                          d: "질문–답 형식, 숫자 근거, 명확한 예약·문의 안내로 AI 답변과 검색 스니펫에 뽑히도록 써요.",
                        },
                      ].map((x) => (
                        <div key={x.k} className="mil-card p-4">
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-soft px-2.5 py-1 text-[10.5px] font-bold text-rose-strong">
                            ✓ SEO · GEO · AEO 최적화 반영
                          </span>
                          <h3 className="mt-2.5 text-[16.5px] font-extrabold">
                            <span className="font-mono text-rose-strong">{x.k}</span> · {x.t}
                          </h3>
                          <p className="mt-1 text-[12.5px] leading-relaxed text-ink/65">
                            {x.d}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {KIT_CHANNELS.map((c) => (
                        <div
                          key={c.key}
                          className="rounded-2xl border border-line bg-[#faf4f7] px-3.5 py-2.5"
                        >
                          <p className="text-[12.5px] font-bold">{c.label}</p>
                          <p className="mt-0.5 text-[11px] leading-snug text-ink/55">
                            {c.spec}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              {openId === "content" ? (
                <div>
                  <SheetNotice>
                    가게 간판 세팅과는 별개로,{" "}
                    <b className="font-bold text-ink">
                      검색과 AI 답변(SEO·GEO·AEO)에 잘 걸리도록 최적화한
                    </b>{" "}
                    인스타·블로그·스레드·당근 업로드 글과 카드뉴스를 만들어 드려요.
                  </SheetNotice>

                  <SheetSubHead
                    kicker="03 · 매일 업로드 글 · 카드뉴스 템플릿 500종"
                    title={
                      <>
                        업종 · 계절 · 분위기를 고르면{" "}
                        <span className="text-rose-strong">500종</span> 카드뉴스가
                        <br className="hidden sm:block" /> 브라우저에서 바로 완성돼요.
                      </>
                    }
                    desc="레이아웃 골격 10종 × 계절·시즌 5종(봄·여름·가을·겨울·이벤트) × 분위기·팔레트 10종(깔끔·따뜻·시크·활기·감성·다크·임팩트·흑백·네이처·럭셔리) = 500종. 업종(외식·카페 / 뷰티·시술 / 강사·전문가 / 쇼핑몰)을 고르면 색감과 추천 문구가 맞춰지고, 내 가게 브랜드 색 1클릭 커스텀·문구·색상 실시간 편집과 PNG 4장 일괄 다운로드까지 됩니다."
                  />

                  <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[
                      ["인스타그램", "피드·캡션·해시태그"],
                      ["스레드", "짧은 대화형 글"],
                      ["네이버 플레이스", "소식글·리뷰 답글"],
                      ["네이버 블로그", "본문 1,200자 이상"],
                      ["당근", "동네 소식 글"],
                      ["구글 비즈니스", "새 소식·업체 정보"],
                    ].map(([c, spec]) => (
                      <div
                        key={c}
                        className="rounded-2xl border border-line bg-white px-3.5 py-2.5"
                      >
                        <p className="text-[12.5px] font-bold">{c}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-ink/55">
                          {spec}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {CARD_SWATCHES.map((c) => (
                      <div
                        key={c.name}
                        className="relative flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-2xl border border-black/5 p-3.5 shadow-sm"
                        style={{ background: c.bg, color: c.fg }}
                      >
                        {c.layout === "band" && (
                          <span
                            className="absolute inset-x-0 top-0 h-2"
                            style={{ background: c.accent }}
                            aria-hidden
                          />
                        )}
                        {c.layout === "frame" && (
                          <span
                            className="pointer-events-none absolute inset-2 rounded-xl border"
                            style={{ borderColor: c.accent }}
                            aria-hidden
                          />
                        )}
                        {c.layout === "split" && (
                          <span
                            className="absolute right-0 bottom-0 h-1/3 w-full opacity-25"
                            style={{ background: c.accent }}
                            aria-hidden
                          />
                        )}
                        <span
                          className="text-[9.5px] font-bold tracking-[0.18em]"
                          style={{ color: c.accent }}
                        >
                          {c.tag} · {c.name}
                        </span>
                        {c.layout === "editorial" && (
                          <span
                            className="mt-2 block h-12 rounded-lg opacity-15"
                            style={{ background: c.accent }}
                            aria-hidden
                          />
                        )}
                        <div className="relative mt-auto">
                          <p className="text-[15px] leading-tight font-extrabold whitespace-pre-line">
                            {c.title}
                          </p>
                          <p className="mt-1.5 text-[9.5px] opacity-60">
                            온기제과 · @ongi_bakery
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-center text-[12px] leading-relaxed text-ink/50">
                    위 카드는 스타일 예시예요. 실제 화면에서는 Canvas 로 1080×1350(인스타
                    4:5) / 1200×900(블로그 4:3) PNG 를 저장합니다.
                  </p>
                  <p className="mt-2 text-center text-[12px] leading-relaxed text-ink/50">
                    사진 1장으로 만드는 6대 채널 원고는 블로그 본문 1,200자 이상 · 스레드 ·
                    플레이스 · 당근까지 채널별로 완전히 다르게 쓰고, 매번 SEO·GEO·AEO
                    최적화를 반영해요.
                  </p>
                </div>
              ) : null}

              {openId === "report" ? (
                <div>
                  <SheetNotice>
                    세팅한 간판과 발행한 글이 어떻게 쌓이고 바뀌었는지{" "}
                    <b className="font-bold text-ink">실행 기록 · 성장 리포트</b>로
                    확인해요. 실행 완료 체크와 조회수·문의 변화를 한눈에 보고, 다음 할 일을
                    정해요.
                  </SheetNotice>

                  <SheetSubHead
                    kicker="04 · 실행 기록 · Before/After 성장 리포트"
                    title={
                      <>
                        실행한 게 보이고,
                        <br className="hidden sm:block" /> 바뀐 숫자가 리포트로 쌓여요.
                      </>
                    }
                    desc="실행 완료 체크와 매일 기록(업로드·조회수·문의 수)을 남기면 7일·30일 누적, 전환율, Before/After, 한 달 캘린더가 자동으로 정리됩니다."
                  />

                  <div className="mil-card overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4 py-3.5">
                      <div>
                        <p className="text-[10.5px] font-bold tracking-[0.14em] text-mint-strong">
                          GROWTH REPORT
                        </p>
                        <h3 className="mt-0.5 text-[16.5px] font-extrabold">
                          {SAMPLE_BRAND.name} 성장 리포트{" "}
                          <span className="text-[11.5px] font-semibold text-ink/45">
                            샘플 맛보기
                          </span>
                        </h3>
                      </div>
                      <span className="rounded-full bg-rose-soft px-2.5 py-1 text-[11px] font-bold text-rose-strong">
                        최근 4주
                      </span>
                    </div>

                    <div className="px-4 py-4">
                      <p className="text-[12px] font-bold text-ink/55">최근 실행 기록</p>
                      <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                        {[
                          {
                            label: "간판 세팅",
                            value: "4 / 4 완료",
                            detail: "프로필·소개글·키워드 반영",
                          },
                          {
                            label: "발행한 글",
                            value: "12편",
                            detail: "인스타 6 · 블로그 3 · 스레드 2 · 당근 1",
                          },
                          {
                            label: "숫자 기록",
                            value: "18일",
                            detail: "조회수·문의 수 체크",
                          },
                        ].map((x) => (
                          <li
                            key={x.label}
                            className="rounded-2xl border border-line bg-white px-3.5 py-3"
                          >
                            <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-ink/55">
                              <span
                                className="flex h-4 w-4 items-center justify-center rounded-full bg-rose-soft text-[9px] font-extrabold text-rose-strong"
                                aria-hidden
                              >
                                ✓
                              </span>
                              {x.label}
                            </p>
                            <p className="mt-1 text-[20px] leading-none font-extrabold text-ink tabular-nums">
                              {x.value}
                            </p>
                            <p className="mt-1 text-[11px] leading-snug text-ink/50">
                              {x.detail}
                            </p>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-4 rounded-2xl border border-line bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[13.5px] font-extrabold text-ink">
                            최근 실행 → Before / After 리포트
                          </p>
                          <span className="text-[11px] text-ink/45">샘플 수치</span>
                        </div>
                        <div className="mt-2">
                          <BeforeAfter
                            rows={[
                              { label: "최근 1주 업로드", before: 2, after: 5, unit: "회" },
                              { label: "30일 조회수", before: 420, after: 1280, unit: "회" },
                              { label: "30일 문의", before: 6, after: 19, unit: "건" },
                            ]}
                          />
                        </div>
                      </div>

                      <p className="mt-3 text-[11.5px] leading-relaxed text-ink/50">
                        샘플 가게 ‘{SAMPLE_BRAND.name}’ 기준 맛보기 수치예요. 실제
                        리포트는 내가 체크하고 기록한 숫자로만 자동 계산돼요.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-2 sm:grid-cols-3">
                    {[
                      {
                        n: "1",
                        t: "실행 완료 체크",
                        d: "세팅·글 올리기 완료를 체크해 기록해요.",
                      },
                      {
                        n: "2",
                        t: "조회수·문의 기록",
                        d: "숫자 두 개만 적어도 변화가 계산돼요.",
                      },
                      {
                        n: "3",
                        t: "성장 리포트 확인",
                        d: "7일·30일 누적과 Before/After를 봐요.",
                      },
                    ].map((x) => (
                      <div
                        key={x.n}
                        className="rounded-2xl border border-line bg-white px-3.5 py-3"
                      >
                        <p className="flex items-center gap-2 text-[12.5px] font-extrabold text-ink">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-night font-mono text-[10px] text-gold">
                            {x.n}
                          </span>
                          {x.t}
                        </p>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-ink/55">
                          {x.d}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {openId === "coach" ? (
                <div>
                  <SheetNotice>
                    우리 가게 기록과 진단을 근거로 답하는{" "}
                    <b className="font-bold text-ink">AI 밀착 코치</b>예요. 지난 글, 익명
                    사례, 우리 가게 채널 처방 안에서만 답하고, 지어내지 않고 오늘 할
                    마케팅을 바로 알려 드려요.
                  </SheetNotice>

                  <SheetSubHead
                    kicker="05 · 1:1 전담 코칭"
                    title={
                      <>
                        우리 가게 기록과 진단을 근거로 답하는{" "}
                        <span className="text-rose-strong">AI 밀착 코치</span>
                      </>
                    }
                    desc={
                      <>
                        내 가게 데이터와 사례를 바탕으로
                        <br />
                        다음 할 일을 1:1로 물어요.
                      </>
                    }
                  />

                  <div className="mx-auto max-w-2xl">
                    <div className="mil-card p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-rose-soft px-2.5 py-1 text-[11px] font-bold text-rose-strong">
                          오늘의 한 줄 처방
                        </span>
                        <span className="text-[11.5px] text-ink/45">
                          {SAMPLE_BRAND.name} 맞춤 · 맛보기
                        </span>
                      </div>
                      <p className="mt-2 text-[14px] font-bold">
                        비 오는 주말, 당근 단골 소식 올릴 타이밍
                      </p>
                      <div className="mt-4 flex flex-col gap-3">
                        {SAMPLE_COACH_EXAMPLES.map((ex) => (
                          <div key={ex.q} className="flex flex-col gap-2">
                            <p className="max-w-[85%] self-end rounded-2xl rounded-tr-sm bg-[#241236] px-4 py-2.5 text-[13px] leading-relaxed text-white">
                              {ex.q}
                            </p>
                            <div className="rounded-2xl rounded-tl-sm border border-line bg-white px-4 py-3 shadow-sm">
                              <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-ink/50">
                                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-night font-mono text-[9px] text-gold">
                                  밀
                                </span>
                                AI 밀착 코치 · 진단 기반
                              </p>
                              <p className="mt-1.5 text-[13px] leading-relaxed text-ink/80">
                                {ex.a}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {["리뷰 답글 써줘", "주말 이벤트 문구", "단골 재방문 팁"].map((q) => (
                          <LockedCopyButton
                            key={q}
                            label={q}
                            reason="AI 밀착 코치 질문은 초대 쿠폰으로 체험 중인 계정(또는 구독자)에서 바로 실행돼요."
                            className="!h-8 !rounded-full !px-3 !text-[12px]"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="shrink-0 border-t border-line bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-6 sm:py-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => closeSheet()}
                  className="inline-flex h-12 shrink-0 items-center justify-center rounded-xl border border-line bg-white px-4 text-[14px] font-bold text-ink/65 transition hover:bg-[#fbf4f7]"
                >
                  닫기
                </button>
                <StartCta className="mil-cta-rose inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl px-4 text-[14.5px] font-extrabold whitespace-nowrap transition active:scale-[0.99]">
                  이 기능으로 7일 시작 <span aria-hidden>→</span>
                </StartCta>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
