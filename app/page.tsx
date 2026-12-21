import Image from "next/image";
import Link from "next/link";
import BrandLogo from "@/components/Logo";
import CompassMatrixFlow from "@/components/CompassMatrixFlow";
import { DnaEncyclopediaLauncher } from "@/components/DnaEncyclopedia";
import {
  CompassDemo,
  HomeRedirectIfActive,
  LandingSectorCards,
  LockedCopyButton,
  StartCta,
  SubscribeButton,
} from "@/components/landing/LandingClient";
import { KIT_CHANNELS, textLength } from "@/lib/channelKit";
import { AI_TRIAL_LIMIT, PLAN_CARD_LIST, TRIAL_NOTE } from "@/lib/plans";
import { SAMPLE_BRAND, SAMPLE_COACH_EXAMPLES, sampleKit } from "@/lib/sample";

// 밀착마케터 쇼룸형 하이브리드 랜딩 (/)
// 2026-12-20 하이엔드 리뉴얼: 딥 플럼 블랙 × 로즈 핑크 × 샴페인 골드 × 웜 아이보리 (「밀착 명함」 쇼룸 패밀리 톤)
// 상단 딥 플럼 히어로(3D 로즈골드 나침반 비주얼) + 웜 아이보리 클린 본문. 비로그인·미인증 사용자는
// 샘플 가게 '온기제과' 기준 맛보기 미리보기만 보고, [초대 쿠폰으로 7일 시작 →]로 가입합니다.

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

/** 01 카드 전용 미니 밀착 나침반 — 로즈·골드 톤의 미니멀한 작은 나침반 SVG */
function CompassMark({ className = "" }: { className?: string }) {
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180;
    const major = i % 3 === 0;
    const r1 = major ? 25.2 : 27.2;
    const r2 = 30.2;
    return {
      x1: 40 + Math.sin(a) * r1,
      y1: 40 - Math.cos(a) * r1,
      x2: 40 + Math.sin(a) * r2,
      y2: 40 - Math.cos(a) * r2,
      major,
    };
  });
  return (
    <svg
      viewBox="0 0 80 80"
      className={className}
      role="img"
      aria-label="로즈·골드 미니 밀착 나침반"
    >
      <defs>
        <linearGradient id="cm-ring" x1="10" y1="8" x2="70" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F7B9CE" />
          <stop offset="0.5" stopColor="#F2A6BE" />
          <stop offset="1" stopColor="#E8B89A" />
        </linearGradient>
        <linearGradient id="cm-needle" x1="40" y1="11" x2="40" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F7B9CE" />
          <stop offset="1" stopColor="#B84572" />
        </linearGradient>
        <linearGradient id="cm-tail" x1="40" y1="39" x2="40" y2="69" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E8B89A" />
          <stop offset="1" stopColor="#A9744F" />
        </linearGradient>
        <radialGradient id="cm-face" cx="0.36" cy="0.28" r="0.9">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.55" stopColor="#FDF3F6" />
          <stop offset="1" stopColor="#F8E9DE" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="40" r="33" fill="url(#cm-face)" />
      {ticks.map((t, i) => (
        <line
          key={i}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          stroke={t.major ? "#A9744F" : "#E3B9A6"}
          strokeWidth={t.major ? 1.3 : 0.9}
          strokeLinecap="round"
        />
      ))}
      <g transform="rotate(34 40 40)">
        <path d="M40 11 L45.2 40 L40 41.2 L34.8 40 Z" fill="url(#cm-needle)" />
        <path d="M40 69 L45.2 40 L40 38.8 L34.8 40 Z" fill="url(#cm-tail)" />
        <circle cx="40" cy="40" r="3.1" fill="#FFF8F2" stroke="#A9744F" strokeWidth="1.2" />
      </g>
      <circle cx="40" cy="40" r="33" fill="none" stroke="url(#cm-ring)" strokeWidth="2.4" />
      <circle cx="40" cy="40" r="35.6" fill="none" stroke="#E8B89A" strokeOpacity="0.55" strokeWidth="0.9" />
    </svg>
  );
}

function SectionHead({
  no,
  kicker,
  title,
  desc,
  icon,
}: {
  no: string;
  kicker: string;
  title: React.ReactNode;
  desc: React.ReactNode;
  /** 제목 줄 우측 상단에 놓을 작은 비주얼(예: 01 미니 나침반) */
  icon?: React.ReactNode;
}) {
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-rose/30 bg-rose-soft px-3 py-1 text-[12px] font-bold text-rose-strong">
          <span className="font-mono text-gold-strong tabular-nums">{no}</span>
          {kicker}
        </span>
        {icon ? <div className="shrink-0 -my-2">{icon}</div> : null}
      </div>
      <h2 className="mt-3 text-[24px] leading-snug font-extrabold tracking-tight sm:text-[30px]">
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink/60">{desc}</p>
    </div>
  );
}

export default function LandingPage() {
  const place = sampleKit("place");
  const daangn = sampleKit("daangn");
  const insta = sampleKit("instagram");
  const google = sampleKit("google");

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <HomeRedirectIfActive />

      {/* ── 하이엔드 딥 플럼 히어로 ─────────────────────────────── */}
      <header className="mil-hero-grid relative overflow-hidden bg-night text-white">
        <div className="relative mx-auto w-full max-w-6xl px-5 pt-4 pb-10 lg:px-10 lg:pt-6 lg:pb-16">
          <nav className="flex items-center justify-between gap-2">
            <BrandLogo href="/" tone="light" showTagline={false} />
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <a
                href="#pricing"
                className="hidden h-9 items-center rounded-full px-3 text-[13px] font-semibold text-white/65 hover:text-white sm:inline-flex"
              >
                요금제
              </a>
              <Link
                href="/login"
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-white/20 px-3 text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-white/10 sm:px-3.5"
              >
                로그인
              </Link>
              <SubscribeButton
                plan="pro"
                className="mil-cta-rose inline-flex h-9 shrink-0 items-center justify-center rounded-full px-3.5 text-[13px] font-bold whitespace-nowrap text-white shadow-sm transition hover:brightness-105 sm:px-4"
              >
                구독하기
              </SubscribeButton>
            </div>
          </nav>

          <div className="mt-7 grid items-center gap-7 lg:mt-12 lg:grid-cols-[1.04fr_0.96fr] lg:gap-12">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#F2A6BE]/30 bg-[#F2A6BE]/[0.08] px-3 py-1 text-[11.5px] font-semibold tracking-[0.02em] text-[#F5B6CA]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E8B89A]" aria-hidden />
                소상공인 AI 마케팅 비서 · BETA
              </p>
              <h1 className="mt-4 text-[27px] leading-[1.25] font-extrabold tracking-[-0.03em] break-keep text-white sm:text-[40px] lg:text-[46px]">
                열심히 올리는데 매출이
                <br />
                안 오르는 이유,
                <br />
                <span className="mil-text-rosegold">방향이 달라서입니다.</span>
              </h1>
              <p className="mt-3.5 max-w-xl text-[14px] leading-[1.72] break-keep text-white/70 sm:mt-5 sm:text-[15.5px]">
                <b className="font-bold text-white">7년·1,500명 현장 데이터</b>로 찾은{" "}
                <span className="font-bold text-[#F5B2C8]">내 가게 밀착 나침반</span>.{" "}
                <br className="hidden sm:block" />
                <span className="font-semibold text-[#E8B89A]">채널 최적화 세팅</span>부터{" "}
                <span className="font-semibold text-[#E8B89A]">매일의 콘텐츠</span>까지,{" "}
                <span className="font-bold text-[#F5B2C8]">전담 밀착 비서가 매출로 연결</span>해
                드립니다.
              </p>

              <div className="mt-5 flex items-stretch gap-2 sm:mt-7">
                <StartCta className="mil-cta-rose inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-[15px] font-extrabold whitespace-nowrap transition active:scale-[0.99] sm:h-14 sm:flex-none sm:rounded-2xl sm:px-6 sm:text-[16px]">
                  초대 쿠폰으로 7일 시작 <span aria-hidden>→</span>
                </StartCta>
                <SubscribeButton
                  plan="pro"
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E8B89A]/60 bg-white/[0.05] px-4 text-[15px] font-bold whitespace-nowrap text-[#F5D9C6] transition hover:bg-white/10 sm:h-14 sm:rounded-2xl sm:px-6 sm:text-[16px]"
                >
                  구독하기
                </SubscribeButton>
              </div>
              <p className="mt-2.5 text-[11.5px] leading-relaxed text-white/50">
                {TRIAL_NOTE} · 체험 기간 AI {AI_TRIAL_LIMIT}회
              </p>
            </div>

            {/* 럭셔리 3D 로즈골드 나침반 비주얼 카드 */}
            <div className="relative mx-auto w-full max-w-[440px] lg:max-w-[460px]">
              <div
                className="mil-compass-glow pointer-events-none absolute -inset-6"
                aria-hidden
              />
              <figure className="relative rounded-[28px] bg-gradient-to-br from-[#F2A6BE]/75 via-[#E8B89A]/40 to-[#3A1B4D]/70 p-px shadow-[0_34px_90px_-34px_rgba(242,166,190,0.55)]">
                <div className="relative aspect-[16/10] overflow-hidden rounded-[27px] bg-[#140C1C] sm:aspect-[16/9] lg:aspect-[4/3]">
                  <Image
                    src="/images/hero-compass.jpg"
                    alt="로즈골드 3D 밀착 나침반 — 내 가게의 방향을 찾아주는 나침반"
                    fill
                    sizes="(max-width: 1024px) 360px, 460px"
                    className="object-cover object-[64%_70%]"
                    preload
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#140C1C]/65 via-transparent to-[#140C1C]/5"
                    aria-hidden
                  />
                  <div className="absolute top-3.5 right-4 left-4">
                    <p className="text-[9.5px] font-bold tracking-[0.28em] text-[#E8B89A]">
                      MILCHAK COMPASS
                    </p>
                    <p className="mt-1 text-[13.5px] leading-tight font-bold text-white">
                      내 가게 밀착 나침반
                    </p>
                  </div>
                  <div className="absolute right-4 bottom-3.5 left-4 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F2A6BE]/30 bg-[#140C1C]/55 px-2.5 py-1 text-[10.5px] font-semibold whitespace-nowrap text-white/90 backdrop-blur-sm">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#F2A6BE]" aria-hidden />
                      0°~359° 정밀 나침반 처방
                    </span>
                  </div>
                </div>
              </figure>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-2 sm:mt-8 sm:grid-cols-4 sm:gap-2.5">
            {[
              ["200종", "카드뉴스 템플릿"],
              ["4대 채널", "플레이스·당근·인스타·구글"],
              ["0°~359°", "동적 나침반 처방"],
              ["SEO·GEO·AEO", "AI 검색 최적화"],
            ].map(([v, l]) => (
              <div
                key={l}
                className="rounded-2xl border border-[#F2A6BE]/15 bg-white/[0.03] px-3.5 py-2.5 sm:py-3"
              >
                <dt className="text-[16px] leading-none font-extrabold text-[#F2A6BE] tabular-nums sm:text-[17px]">
                  {v}
                </dt>
                <dd className="mt-1.5 text-[11px] leading-snug text-white/55 sm:text-[11.5px]">
                  {l}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="h-px bg-gradient-to-r from-transparent via-[#E8B89A]/45 to-transparent" />
      </header>

      {/* 맛보기 안내 띠 */}
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-3 lg:px-10">
          <p className="text-[12.5px] text-ink/55">
            아래 쇼룸은 모두 <b className="text-ink">샘플 가게 {SAMPLE_BRAND.name}</b> 기준
            맛보기 미리보기예요. 실제 내 가게 정보 입력·AI 생성·복사·PNG 저장·밀착코치
            질문은 이용권을 열면 바로 됩니다.
          </p>
          <span className="inline-flex items-center gap-1 rounded-full border border-rose/25 bg-rose-soft px-2.5 py-1 text-[11px] font-bold text-rose-strong">
            <span className="h-1.5 w-1.5 rounded-full bg-rose" aria-hidden />
            밀착 명함처럼 한눈에 보는 쇼룸
          </span>
        </div>
      </div>

      <main>
        {/* ① 밀착 나침반 → 밀착 매트릭스 (방향 → 4대 채널 실행) */}
        <section id="compass" className="mx-auto max-w-6xl px-5 py-14 lg:px-10 lg:py-20">
          <SectionHead
            no="01"
            kicker="밀착 나침반 → 밀착 매트릭스 · 비즈니스 DNA 16종"
            icon={
              <CompassMark className="h-[52px] w-[52px] drop-shadow-[0_10px_20px_rgba(242,166,190,0.38)] sm:h-[60px] sm:w-[60px] lg:h-[68px] lg:w-[68px]" />
            }
            title={
              <>
                사장님 가게의 방향을{" "}
                <span className="text-rose-strong">각도</span>로 찾아,
                <br className="hidden sm:block" /> 그 각도에 맞는 4대 채널 실행표를 드려요.
              </>
            }
            desc="밀착 나침반(0°~359°)은 100점 정밀 진단 + 비즈니스 DNA 16문항으로 지금 우리 가게가 어느 방향으로 가야 하는지 잡는 방향 나침반이에요. 밀착 매트릭스는 나침반으로 방향을 잡은 뒤 4대 채널(인스타그램·네이버 플레이스·당근·구글)에 무엇을 채울지 짜 주는 실행 전략표예요."
          />
          <CompassMatrixFlow className="mb-8" />
          <div className="mb-8 flex justify-center">
            <CompassDemo />
          </div>
          <div className="mb-8 flex flex-col items-center gap-2">
            <DnaEncyclopediaLauncher />
            <p className="text-center text-[12px] text-ink/45">
              16가지 비즈니스 DNA 유형의 강점·주의점·추천 채널·핵심 액션을 한눈에 볼 수 있어요.
            </p>
          </div>
          <div className="mb-3">
            <p className="text-[12px] font-bold text-mint-strong">
              🗺️ 밀착 매트릭스 · 4분면별 4대 채널 실행표
            </p>
            <h3 className="mt-1 text-[20px] leading-snug font-extrabold sm:text-[24px]">
              동네 상권형 ↔ 온라인 확장형 × 실력·검증형 ↔ 분위기·감성형
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink/60">
              나침반 각도가 정해지면 우리 가게가 선 4분면의 4대 채널별 실행 항목을 그대로
              쓰면 돼요. 나침반으로 방향을 잡고, 매트릭스로 매일 실행합니다.
            </p>
          </div>
          <LandingSectorCards />
        </section>

        {/* ② 4대 채널 최적화 세팅 */}
        <section id="channels" className="border-y border-line bg-white">
          <div className="mx-auto max-w-6xl px-5 py-14 lg:px-10 lg:py-20">
            <SectionHead
              no="02"
              kicker="4대 채널 최적화 세팅"
              title={
                <>
                  플랫폼마다 다른 입력 칸에 맞춰,
                  <br className="hidden sm:block" /> 그대로 붙여넣는 세팅 폼
                </>
              }
              desc="인스타그램·네이버 플레이스·당근 비즈프로필·구글 비즈니스 프로필. 각 플랫폼의 실제 입력 칸(소개글·대표 키워드·소식·예약 안내)에 맞춘 복붙 박스와 1줄 입력 위치 가이드, 완료 체크박스를 제공합니다. 불필요한 20점 채점·14점 탈락 규칙은 없앴어요."
            />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {KIT_CHANNELS.map((c) => (
                <div key={c.key} className="mil-card flex flex-col p-4">
                  <span className="text-[24px] leading-none" aria-hidden>
                    {c.emoji}
                  </span>
                  <h3 className="mt-2 text-[16px] font-bold">{c.label}</h3>
                  <p className="mt-1 text-[12.5px] leading-snug text-ink/55">{c.tagline}</p>
                  <ul className="mt-2.5 flex flex-col gap-1 text-[12px] text-ink/65">
                    <li>· {c.introLabel}</li>
                    <li>· {c.keywordsLabel} 5개</li>
                    <li>· {c.newsLabel}</li>
                    <li>· 예약 안내 문구</li>
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-5 grid gap-3 lg:grid-cols-2">
              <div className="mil-card p-5">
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
                  <span className="text-[13px] font-bold">3초 소개글 (플레이스 소개)</span>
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
                  { title: "🥕 당근 비즈프로필", result: daangn, guide: "당근 비즈프로필 > 가게 소개 칸" },
                  { title: "📸 인스타그램 프로필", result: insta, guide: "프로필 > 소개글(바이오) 칸" },
                  { title: "🗺️ 구글 비즈니스 프로필", result: google, guide: "구글 비즈니스 > 정보 > 업체 설명 칸" },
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
          </div>
        </section>

        {/* ③ 200종 카드뉴스 */}
        <section id="cards" className="mx-auto max-w-6xl px-5 py-14 lg:px-10 lg:py-20">
          <SectionHead
            no="03"
            kicker="카드뉴스 템플릿 200종"
            title={
              <>
                업종 · 계절 · 분위기를 고르면{" "}
                <span className="text-rose-strong">200종</span> 카드뉴스가
                <br className="hidden sm:block" /> 브라우저에서 바로 완성돼요.
              </>
            }
            desc="레이아웃 골격 10종 × 계절·시즌 5종(봄·여름·가을·겨울·이벤트) × 분위기 4종(깔끔·다크·감성·임팩트) = 200종. 업종(외식·카페 / 뷰티·시술 / 강사·전문가 / 쇼핑몰)을 고르면 색감과 추천 문구가 맞춰지고, 문구·색상 실시간 편집과 PNG 4장 일괄 다운로드까지 됩니다."
          />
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
                  <p className="mt-1.5 text-[9.5px] opacity-60">온기제과 · @ongi_bakery</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-[12.5px] text-ink/45">
            위 카드는 스타일 예시예요. 실제 화면에서는 Canvas 로 1080×1350(인스타 4:5) /
            1200×900(블로그 4:3) PNG 를 저장합니다.
          </p>
        </section>

        {/* ④ SEO·GEO·AEO */}
        <section id="seo" className="border-y border-line bg-white">
          <div className="mx-auto max-w-6xl px-5 py-14 lg:px-10 lg:py-20">
            <SectionHead
              no="04"
              kicker="SEO · GEO · AEO AI 검색 최적화"
              title={
                <>
                  네이버 검색에도, AI 검색 추천에도
                  <br className="hidden sm:block" /> 걸리는 원고로 만들어 드려요.
                </>
              }
              desc="모든 원고·세팅 생성에 SEO(네이버 검색), GEO(생성형 AI 검색 노출), AEO(답변 엔진 최적화)를 자동 반영하고 화면에 ‘SEO · GEO · AEO 최적화 반영’ 배지를 표시합니다. 플랫폼별 글 내용·글자 수·말투는 완전히 분리돼요."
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
                <div key={x.k} className="mil-card p-5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-soft px-2.5 py-1 text-[11px] font-bold text-rose-strong">
                    ✓ SEO · GEO · AEO 최적화 반영
                  </span>
                  <h3 className="mt-3 text-[18px] font-extrabold">
                    <span className="font-mono text-rose-strong">{x.k}</span> · {x.t}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink/65">{x.d}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-4">
              {[
                ["인스타그램", "바이오 150자 · 후킹 캡션 · 해시태그 8~10"],
                ["네이버 플레이스", "소개글 500자 · 키워드 5개 · 소식글"],
                ["당근 비즈프로필", "동네 말투 120자 · 소식 400자"],
                ["구글 비즈니스", "업체 설명 750자 · 새 소식 500자"],
              ].map(([c, spec]) => (
                <div key={c} className="rounded-2xl border border-line bg-[#faf4f7] px-4 py-3">
                  <p className="text-[13px] font-bold">{c}</p>
                  <p className="mt-0.5 text-[11.5px] text-ink/55">{spec}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] text-ink/45">
              사진 1장으로 만드는 4채널 원고는 블로그 본문 1,200자 이상 · 스레드 · 플레이스 ·
              당근까지 채널별로 완전히 다르게 씁니다.
            </p>
          </div>
        </section>

        {/* ⑤ 밀착코치 */}
        <section id="coach" className="mx-auto max-w-6xl px-5 py-14 lg:px-10 lg:py-20">
          <SectionHead
            no="05"
            kicker="밀착코치"
            title={
              <>
                우리 가게 기록과 진단을 근거로 답하는{" "}
                <span className="text-rose-strong">밀착코치</span>
              </>
            }
            desc="지난 글, 익명 사례, 우리 가게 채널 처방 안에서만 답합니다. 지어내지 않고, 오늘 할 마케팅을 바로 알려 드려요."
          />
          <div className="mx-auto max-w-2xl">
            <div className="mil-card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-rose-soft px-2.5 py-1 text-[11px] font-bold text-rose-strong">
                  오늘의 한 줄 처방
                </span>
                <span className="text-[11.5px] text-ink/45">{SAMPLE_BRAND.name} 맞춤 · 맛보기</span>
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
                        밀착코치 · 진단 기반
                      </p>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-ink/80">{ex.a}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {["리뷰 답글 써줘", "주말 이벤트 문구", "단골 재방문 팁"].map((q) => (
                  <LockedCopyButton
                    key={q}
                    label={q}
                    reason="밀착코치 질문은 초대 쿠폰으로 체험 중인 계정(또는 구독자)에서 바로 실행돼요."
                    className="!h-8 !rounded-full !px-3 !text-[12px]"
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ⑥ 요금제 · 7일 무료 체험 */}
        <section id="pricing" className="mil-hero-grid border-t border-white/10 bg-night text-white">
          <div className="mx-auto max-w-6xl px-5 py-14 lg:px-10 lg:py-20">
            <div className="mb-8 text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#F2A6BE]/30 bg-[#F2A6BE]/[0.08] px-3 py-1 text-[12px] font-bold text-[#F5B6CA]">
                초대 쿠폰으로 7일 무료 체험 · 자동 결제 0원
              </span>
              <h2 className="mt-4 text-[26px] leading-snug font-extrabold sm:text-[34px]">
                초대 쿠폰으로 7일 무료 체험을 써 보고,
                <br className="hidden sm:block" /> 마음에 들면 요금제로 이어가세요.
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-[14px] leading-relaxed text-white/60">
                초대 쿠폰 보유자만 쓸 수 있고 계정당 1회만 사용할 수 있어요(요금제 신청 시
                바로 시작). 쿠폰 코드를 넣으면 카드 등록·자동 결제 0원으로 정확히 7일간 열리고,
                체험 기간 AI {AI_TRIAL_LIMIT}회를 쓸 수 있어요. 7일 뒤 자동으로 잠기고, 유료
                구독은 신청 후 대표 확인(1클릭)으로 열려요.
              </p>
              <p className="mx-auto mt-2 max-w-2xl text-[13px] leading-relaxed text-white/45">
                라이트는 주력 채널 1곳 집중 최적화, 프로는 4대 채널 올(ALL) 최적화 + AI 주간
                성과 피드백 & 4주 실행 로드맵 요약 리포트, VIP 올인원은 박미희 대표 직접 1:1 서면
                확답 · 카피 첨삭 · 5쪽 VIP 풀 컨설팅 보고서 PDF + 매장 5곳 관리까지.
              </p>
            </div>
            <div className="mx-auto grid max-w-5xl grid-cols-1 items-stretch gap-4 md:grid-cols-3">
              {PLAN_CARD_LIST.map((p) => (
                <div
                  key={p.key}
                  className={
                    p.recommended
                      ? "relative flex flex-col overflow-hidden rounded-3xl border border-[#F2A6BE]/55 bg-gradient-to-b from-[#3A1B4D]/80 via-[#241236] to-[#1B0E27] p-6 shadow-[0_36px_90px_-36px_rgba(242,166,190,0.65)] ring-1 ring-[#E8B89A]/30 md:-my-2 md:py-8"
                      : "flex flex-col rounded-3xl border border-white/10 bg-white/[0.035] p-6"
                  }
                >
                  {p.recommended && (
                    <span
                      className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#F2A6BE] via-[#E8B89A] to-[#F2A6BE]"
                      aria-hidden
                    />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-[#F2A6BE]">
                      {p.label}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          p.recommended
                            ? "mil-cta-rose"
                            : "border border-[#F2A6BE]/30 bg-[#F2A6BE]/10 text-[#F2A6BE]"
                        }`}
                      >
                        {p.badge}
                      </span>
                    </p>
                    {p.recommended && (
                      <span className="mil-cta-rose shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap">
                        추천
                      </span>
                    )}
                  </div>
                  <p
                    className={`mt-2 leading-none font-extrabold text-white tabular-nums ${
                      p.recommended ? "text-[36px]" : "text-[32px]"
                    }`}
                  >
                    {p.price}
                  </p>
                  <p
                    className={`mt-1.5 text-[13px] ${
                      p.recommended ? "text-[#F4D9E2]/75" : "text-white/55"
                    }`}
                  >
                    {p.desc}
                  </p>
                  <ul
                    className={`mt-4 flex flex-1 flex-col gap-2 text-[13.5px] ${
                      p.recommended ? "text-white/90" : "text-white/80"
                    }`}
                  >
                    {p.items.map((f) => (
                      <li key={f} className="flex gap-2">
                        <span className={p.recommended ? "text-[#E8B89A]" : "text-[#F2A6BE]"}>
                          ✓
                        </span>
                        {f}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5">
                    <SubscribeButton
                      plan={p.key}
                      className={
                        p.recommended
                          ? "mil-cta-rose flex h-12 w-full items-center justify-center rounded-xl text-[15px] font-extrabold text-white shadow-sm transition hover:brightness-105 active:scale-[0.99]"
                          : "flex h-12 w-full items-center justify-center rounded-xl border border-white/25 bg-white/[0.06] text-[15px] font-extrabold text-white transition hover:bg-white/10 active:scale-[0.99]"
                      }
                    >
                      {p.label} 구독하기
                    </SubscribeButton>
                    <p className="mt-1.5 text-center text-[11px] leading-snug text-white/40">
                      로그인·간편 가입 후 이 요금제로 결제 신청 → 대표 확인 후 열림
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mx-auto mt-6 flex max-w-5xl flex-col items-center gap-2.5 rounded-2xl border border-[#E8B89A]/30 bg-[#E8B89A]/[0.07] px-4 py-3.5 text-center sm:flex-row sm:justify-between sm:text-left">
              <p className="text-[13px] leading-relaxed text-white/80">
                🎁 <b className="text-white">밀착마케터 구독자 전용 특전:</b> 「밀착 명함」 스탠다드 20%
                할인(99,000원 → 79,000원) + 밀착 나침반·비즈니스 DNA 진단 결과 맞춤 문구 무료
                세팅
              </p>
              <a
                href="https://milchak-card.vercel.app/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 shrink-0 items-center rounded-xl border border-[#E8B89A]/45 bg-white/5 px-3 text-[12.5px] font-bold whitespace-nowrap text-[#E8B89A] hover:bg-white/10"
              >
                밀착 명함 구경하기 →
              </a>
            </div>
            <p className="mx-auto mt-2.5 max-w-5xl text-center text-[12px] leading-relaxed text-white/45">
              1:1 서면 피드백 리포트 · 프로는 AI 주간 성과 피드백 + AI 4주 실행 로드맵 요약 리포트, VIP 올인원은
              박미희 대표 직접 1:1 서면 확답 · 카피 첨삭 · 여백 넉넉한 5쪽 VIP 풀 컨설팅 보고서 PDF로 드려요.
            </p>
            <div className="mt-8 flex flex-col items-center gap-3">
              <div className="flex w-full max-w-[420px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-center">
                <SubscribeButton
                  plan="pro"
                  className="mil-cta-rose inline-flex h-14 w-full items-center justify-center gap-1.5 rounded-2xl px-6 text-[15.5px] font-extrabold whitespace-nowrap transition active:scale-[0.99] sm:w-auto sm:px-7 sm:text-[16px]"
                >
                  구독하기 <span aria-hidden>→</span>
                </SubscribeButton>
                <StartCta className="inline-flex h-14 w-full items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-white/[0.05] px-6 text-[15px] font-extrabold whitespace-nowrap text-white transition hover:bg-white/10 sm:w-auto sm:px-6">
                  초대 쿠폰으로 7일 시작
                </StartCta>
              </div>
              <p className="text-[12px] text-white/40">
                이미 계정이 있다면{" "}
                <Link href="/login" className="underline hover:text-white">
                  로그인
                </Link>
                후 초대 쿠폰 번호를 입력하세요.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-night">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-white/50 lg:flex-row lg:items-center lg:justify-between lg:px-10">
          <BrandLogo href="/" tone="light" compact />
          <p className="text-[12px] leading-relaxed">
            밀착마케터 · 혼자 홍보가 막막한 사장님 대신 5분 처방 · 쇼룸 화면은 샘플
            가게 ‘{SAMPLE_BRAND.name}’ 기준 맛보기입니다.
          </p>
        </div>
      </footer>
    </div>
  );
}
