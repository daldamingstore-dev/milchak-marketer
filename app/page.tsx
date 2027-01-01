import Link from "next/link";
import BrandLogo from "@/components/Logo";
import SiteFooter from "@/components/SiteFooter";
import {
  HomeRedirectIfActive,
  LandingVisitTracker,
  StartCta,
  SubscribeButton,
} from "@/components/landing/LandingClient";
import LandingFeatureMenu from "@/components/landing/LandingFeatureMenu";
import { AI_TRIAL_LIMIT, PLAN_CARD_LIST, PRICE_ANCHOR } from "@/lib/plans";

// 밀착마케터 랜딩 (/)
// 2027-01-01 모바일 시안(01_landing_5step_hook_390) 반영:
// 1단 딥 플럼 히어로(후킹 헤드라인) → 7단계 시스템 카드(7박스 균일 대칭 플라이휠) → 예시 변화 카드(예시 화면 배지)
// → 가격 앵커 1줄 → 2분 무료 진단 CTA → (기존) 핵심 기능 메뉴 5칸 시트 · 요금제 · 사업자 정보 푸터.
// 기존 요소(초대 쿠폰 7일 시작 · 구독하기 · 요금제 #pricing · 쇼룸 시트)는 그대로 유지합니다.

const GRAD_BRAND = "linear-gradient(100deg, #FF66B5 0%, #F2A6BE 52%, #E8B89A 100%)";
const GRAD_PLUM = "linear-gradient(158deg, #1A0C25 0%, #241236 56%, #2F1842 100%)";

const SYSTEM_STEPS: {
  no: number;
  name: string;
  meta: string;
  q: string;
  color: string;
  border: string;
  bg: string;
}[] = [
  { no: 1, name: "진단", meta: "100점 · 30초", q: "“우리 가게 지금 몇 점이지?”", color: "#B02C6D", border: "#F4B5CE", bg: "#FFF6FA" },
  { no: 2, name: "비즈니스 DNA", meta: "16종 중 내 유형", q: "“내 가게는 어떤 체질·유형이지?”", color: "#B2347A", border: "#F1B3CB", bg: "#FFF6F9" },
  { no: 3, name: "밀착 나침반", meta: "1순위 주력 채널", q: "“어느 방향으로 가야 하지?”", color: "#B43D80", border: "#EFB1C4", bg: "#FFF6F8" },
  { no: 4, name: "밀착 매트릭스", meta: "이번 주 실행표", q: "“그래서 오늘 뭘 올리지?”", color: "#B5497C", border: "#EDB2BC", bg: "#FFF6F7" },
  { no: 5, name: "맞춤 디자인 · 6대 채널", meta: "사진 1장 → 3안", q: "“콘텐츠를 뭘로 만들지?”", color: "#B45B74", border: "#EAB8B2", bg: "#FFF7F5" },
  { no: 6, name: "캡처 수치 · PDF 피드백", meta: "성과 한눈에", q: "“정말 늘었나?”", color: "#AC6A55", border: "#E8BCA6", bg: "#FFF8F3" },
  { no: 7, name: "다음 전략 재설계 ↻", meta: "매주 다시 진단", q: "“다음 주엔 뭘 바꾸지?”", color: "#9E6438", border: "#E3BC9E", bg: "#FFF9F4" },
];

function LandingStepsCard() {
  return (
    <section
      aria-label="7단계 시스템"
      className="rounded-[22px] border border-[#F1E3EA] bg-white px-[15px] pt-3.5 pb-2 shadow-[0_10px_28px_-20px_rgba(36,18,54,0.35),0_1px_2px_rgba(36,18,54,0.04)] lg:px-6 lg:pt-5 lg:pb-4"
    >
      <div className="flex h-[21px] items-center gap-[7px]">
        <span aria-hidden className="h-3.5 w-1 shrink-0 rounded-full" style={{ background: GRAD_BRAND }} />
        <h2 className="text-[14px] leading-none font-extrabold tracking-[-0.025em] text-ink lg:text-[15px]">
          7단계 시스템
        </h2>
        <span className="ml-auto text-[11px] font-medium tracking-[-0.01em] text-[#7A6787]">
          진단하고, 만들고, 다시 설계해요
        </span>
      </div>
      <img
        src="/images/flywheel_7step_v9.png"
        alt="밀착마케터 7단계 성장 루프"
        width={1080}
        height={1080}
        data-landing-flywheel
        className="w-full max-w-[420px] mx-auto mt-2.5 rounded-2xl"
      />
      <ol className="relative mt-3">
        <span
          aria-hidden
          className="absolute top-4 bottom-[18px] left-[13px] w-0.5 rounded-sm"
          style={{
            background: "linear-gradient(180deg, #F2A6BE 0%, #E6B5AE 52%, #E8B89A 100%)",
            opacity: 0.55,
          }}
        />
        {SYSTEM_STEPS.map((s) => (
          <li key={s.no} className="relative flex items-start gap-[11px] py-[7px]">
            <span
              className="relative z-[1] mt-px flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border-[1.5px] text-[12.5px] leading-none font-extrabold shadow-[0_0_0_3px_#FFFFFF] tabular-nums"
              style={{ color: s.color, borderColor: s.border, background: s.bg }}
              aria-hidden
            >
              {s.no}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-[3px] pt-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[14.5px] leading-[1.25] font-bold tracking-[-0.02em] whitespace-nowrap text-ink">
                  <span className="sr-only">{s.no}단계 </span>
                  {s.name}
                </span>
                <span className="flex-none text-[10.5px] leading-[1.25] font-semibold tracking-[-0.01em] whitespace-nowrap text-[#7A6787]">
                  {s.meta}
                </span>
              </div>
              <p className="text-[13px] leading-[1.35] font-semibold tracking-[-0.015em] text-[#B8326F]">
                {s.q}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const PLAN_COMPARE_ROWS: {
  label: string;
  light: string;
  pro: string;
  vip: string;
}[] = [
  { label: "월 요금", light: "2.9만", pro: "5.9만", vip: "12.9만" },
  { label: "채널", light: "1곳", pro: "6대 채널", vip: "6대 채널" },
  { label: "AI 횟수", light: "100회", pro: "300회", vip: "600회" },
  { label: "매장 수", light: "1곳", pro: "2곳", vip: "5곳" },
  { label: "PDF", light: "-", pro: "2쪽 · 로드맵", vip: "5쪽 풀" },
  { label: "1:1 첨삭", light: "-", pro: "-", vip: "월 1회" },
];

function LandingExampleChangeCard() {
  return (
    <section
      aria-label="예시 변화"
      className="mt-3 rounded-[22px] border border-[#F1E3EA] bg-white px-4 py-3.5 shadow-[0_10px_28px_-20px_rgba(36,18,54,0.35),0_1px_2px_rgba(36,18,54,0.04)] lg:mt-0"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex flex-col gap-1">
            <span className="text-[20px] leading-none font-bold tracking-[-0.02em] text-[#9582A1]">
              65점
            </span>
            <span
              aria-hidden
              className="block h-[5px] w-[56px] overflow-hidden rounded-full bg-[#F9EDF2]"
            >
              <span className="block h-[5px] w-[65%] rounded-full bg-[#D9B7C8]" />
            </span>
          </span>
          <span aria-hidden className="text-[17px] leading-none font-bold text-[#D8A9BF]">
            →
          </span>
          <span className="flex flex-col gap-1">
            <span
              className="bg-clip-text pb-0.5 text-[32px] leading-none font-extrabold tracking-[-0.035em] text-transparent"
              style={{ backgroundImage: "linear-gradient(110deg, #E23D8B 0%, #F076A8 45%, #E8B89A 100%)" }}
            >
              93점
            </span>
            <span
              aria-hidden
              className="block h-[5px] w-[64px] overflow-hidden rounded-full bg-[#F9EDF2]"
            >
              <span
                className="block h-[5px] w-[93%] rounded-full"
                style={{ background: GRAD_BRAND }}
              />
            </span>
          </span>
        </div>
        <span className="inline-flex h-[22px] shrink-0 items-center gap-1 rounded-[7px] border border-[#F5C8DC] bg-[#FDE9F1] px-2 text-[10.5px] leading-none font-bold tracking-[0.01em] whitespace-nowrap text-[#A82A66]">
          <i aria-hidden className="block h-1 w-1 rounded-full bg-[#FF66B5]" />
          예시 화면
        </span>
      </div>
      <p className="mt-[5px] flex items-center gap-1.5 text-[12px] leading-[1.3] font-semibold tracking-[-0.01em] text-[#7A6787]">
        <span>유입 부족형</span>
        <span aria-hidden className="font-bold text-[#C9A2B7]">
          →
        </span>
        <span className="font-bold text-ink">성장 안정형</span>
      </p>
      <div className="mt-[11px] grid grid-cols-[52px_1fr] items-center gap-x-3 border-t border-[#F6ECF0] pt-[11px]">
        <span className="text-[11.5px] leading-[1.3] font-bold tracking-[-0.01em] text-[#7A6787]">
          주간 문의
        </span>
        <div className="flex flex-col gap-[7px]">
          <div className="grid grid-cols-[36px_1fr_32px] items-center gap-x-2">
            <span className="text-[11px] leading-none font-semibold tracking-[-0.01em] text-[#7A6787]">
              지금
            </span>
            <span className="relative block h-[9px] overflow-hidden rounded-full bg-[#F9EDF2]">
              <span aria-hidden className="absolute top-[1.5px] left-0 h-[6px] w-[3px] rounded-full bg-[#D9B7C8]" />
            </span>
            <span className="text-right text-[12px] leading-none font-bold text-[#7A6787]">0건</span>
          </div>
          <div className="grid grid-cols-[36px_1fr_32px] items-center gap-x-2">
            <span className="text-[11px] leading-none font-semibold tracking-[-0.01em] text-[#7A6787]">
              4주 뒤
            </span>
            <span className="block h-[9px] overflow-hidden rounded-full bg-[#F9EDF2]">
              <span className="block h-[9px] w-[93%] rounded-full" style={{ background: GRAD_BRAND }} />
            </span>
            <span className="text-right text-[13.5px] leading-none font-extrabold text-[#B42A6C]">
              5건
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-[#FAF7F5] text-ink">
      <HomeRedirectIfActive />
      <LandingVisitTracker />

      {/* ── 첫 화면 히어로 (딥 플럼 + M 로고 + 후킹 헤드라인) ─────────────── */}
      <header
        className="relative overflow-hidden rounded-b-[30px] text-white lg:rounded-b-[40px]"
        style={{ background: GRAD_PLUM }}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute top-[-64px] right-[-46px] h-[230px] w-[230px] rounded-full"
          style={{
            background:
              "radial-gradient(circle at 50% 50%, rgba(242, 166, 190, 0.30), rgba(242, 166, 190, 0) 68%)",
          }}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-[-78px] left-[-58px] h-[200px] w-[200px] rounded-full"
          style={{
            background:
              "radial-gradient(circle at 50% 50%, rgba(232, 184, 154, 0.18), rgba(232, 184, 154, 0) 70%)",
          }}
        />
        <svg
          className="pointer-events-none absolute top-11 right-0.5 h-[156px] w-[156px] lg:top-1/2 lg:right-[7%] lg:h-[300px] lg:w-[300px] lg:-translate-y-1/2"
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden
        >
          <circle cx="80" cy="80" r="70" stroke="#E8B89A" strokeOpacity="0.18" strokeWidth="1" />
          <circle cx="80" cy="80" r="55" stroke="#F2A6BE" strokeOpacity="0.16" strokeWidth="1" strokeDasharray="2 6" />
          <circle cx="80" cy="80" r="34" stroke="#E8B89A" strokeOpacity="0.13" strokeWidth="1" />
          <path d="M80 30 L89 80 L80 130 L71 80 Z" fill="#F2A6BE" fillOpacity="0.09" stroke="#F2A6BE" strokeOpacity="0.30" strokeWidth="1" />
          <path d="M80 30 L89 80 L71 80 Z" fill="#E8B89A" fillOpacity="0.26" />
          <circle cx="80" cy="80" r="3" fill="#E8B89A" fillOpacity="0.55" />
        </svg>

        <div className="relative z-10 mx-auto w-full max-w-6xl px-[18px] pt-3.5 pb-6 lg:px-10 lg:pt-7 lg:pb-16">
          <nav className="flex h-[30px] items-center justify-between lg:h-12">
            <BrandLogo href="/" tone="light" showTagline={false} showBadge={false} compact />
            <div className="flex shrink-0 items-center gap-3.5 lg:gap-4">
              <a
                href="#pricing"
                className="hidden text-[13px] font-semibold text-white/65 hover:text-white sm:inline-flex"
              >
                요금제
              </a>
              <Link
                href="/login"
                className="text-[13px] leading-none font-semibold tracking-[-0.01em] whitespace-nowrap text-white/85 transition hover:text-white"
              >
                로그인
              </Link>
              <SubscribeButton
                plan="pro"
                className="mil-grad-brand inline-flex h-[30px] items-center justify-center rounded-full px-3.5 text-[12.5px] leading-none font-extrabold tracking-[-0.01em] whitespace-nowrap text-[#2B0A1B] shadow-[0_6px_14px_-6px_rgba(255,102,181,0.65),inset_0_1px_0_rgba(255,255,255,0.4)] transition hover:brightness-105 active:scale-[0.99]"
              >
                구독
              </SubscribeButton>
            </div>
          </nav>

          {/* 2027-01-01 대표 확정 3줄 카피: ① 문제 → ② 핵심 → ③ 해결책 (한 글자도 임의 변경 금지) */}
          <h1 className="mt-3.5 flex flex-col gap-[3px] lg:mt-16 lg:gap-1.5">
            <span className="text-[21px] leading-[1.3] font-semibold tracking-[-0.025em] break-keep text-white/86 lg:text-[32px]">
              혼자 애쓰는데도 제자리라면,
            </span>
            <span
              className="w-fit bg-clip-text pb-0.5 text-[35px] leading-[1.24] font-extrabold tracking-[-0.035em] break-keep text-transparent lg:text-[58px]"
              style={{
                backgroundImage:
                  "linear-gradient(98deg, #FFD3E3 0%, #FFA9CC 38%, #F2A6BE 62%, #E8B89A 100%)",
              }}
            >
              방향에 맞는 시스템이 없어서입니다.
            </span>
            <span className="mt-1 text-[13.5px] leading-[1.55] font-medium tracking-[-0.015em] break-keep text-white/74 lg:mt-2.5 lg:text-[18px]">
              <span className="inline-block">진단 · 실행 · 피드백을 넘어,</span>{" "}
              <span className="inline-block">다음 전략까지 재설계하는 7단계 성장 루프.</span>
            </span>
          </h1>
        </div>
      </header>

      <section
        aria-label="7단계 시스템과 무료 진단"
        className="mx-auto w-full max-w-6xl px-4 pt-4 pb-[18px] lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-8 lg:px-10 lg:pt-10 lg:pb-8"
      >
        <LandingStepsCard />

        <div className="lg:pt-1">
          <LandingExampleChangeCard />

          {/* 가격 앵커 강조 카드 (2027-01-01 대표 확정) */}
          <section
            aria-label="가격 앵커"
            className="relative mt-3 overflow-hidden rounded-[20px] border border-[#F2A6BE]/70 bg-white px-3.5 pt-3.5 pb-3.5 shadow-[0_16px_34px_-20px_rgba(226,61,139,0.55),0_1px_2px_rgba(36,18,54,0.04)]"
          >
            <span
              aria-hidden
              className="absolute inset-x-0 top-0 h-[3px]"
              style={{ background: GRAD_BRAND }}
            />
            {/* Q19 A안 확정 문구 3·2·2 원문 그대로 (2027-01-01 대표 확정) · 시(3·2·2) 여백·색 계층 다듬기 */}
            <div className="text-center">
              {/* 1연 */}
              <p className="flex flex-col gap-0.5 text-[13.5px] leading-[1.75] font-normal tracking-[-0.015em] text-[#7B7082]">
                <span className="block whitespace-nowrap">매달 100만 원 이상 대행</span>
                <span className="block whitespace-nowrap">수십만 원이 넘는 컨설팅과 교육</span>
                <span className="block whitespace-nowrap">혼자 끌어안은 고민, 쏟아부은 돈과 시간들</span>
              </p>
              {/* 2연 */}
              <p className="mt-5 flex flex-col gap-0.5 text-[14px] leading-[1.75] font-semibold tracking-[-0.015em] text-[#2B2034]">
                <span className="block whitespace-nowrap">힘드셨죠.</span>
                <span className="block whitespace-nowrap">앞으로는 비용은 가볍게, 시간은 자유롭게.</span>
              </p>
              {/* 3연 */}
              <p className="mt-5 flex flex-col gap-0.5 leading-[1.75] tracking-[-0.02em]">
                <span className="block whitespace-nowrap text-[14px]"><span className="font-extrabold text-[#B8326F]">밀착마케터</span><span className="font-semibold text-[#2B2034]">가</span></span>
                <span className="block whitespace-nowrap text-[15px] font-semibold text-[#2B2034]">가장 가까이에서 함께하겠습니다.</span>
              </p>
            </div>
            <div aria-hidden className="mx-auto my-5 h-px w-16" style={{ background: "linear-gradient(90deg, transparent 0%, #F2A6BE 50%, transparent 100%)" }} />
            <p className="text-center text-[18px] leading-[1.35] font-extrabold tracking-[-0.035em] break-keep text-ink">
              <span className="bg-clip-text text-transparent" style={{ backgroundImage: "linear-gradient(100deg, #B42A6C 0%, #E23D8B 55%, #C97A4E 100%)" }}>
                시간당 약 40원부터
              </span>
              <br />
              내 가게 전담 마케터 두기!
            </p>
            <p className="mt-2 text-center text-[11.5px] leading-[1.5] font-semibold tracking-[-0.015em] text-[#7A6787]">
              <span className="block whitespace-nowrap">진단 → DNA → 나침반 → 매트릭스</span>
              <span className="block whitespace-nowrap">처방(6대 채널) → 캡처 수치 · 피드백 PDF ↻</span>
            </p>
          </section>

          {/* 메인 CTA · 2분 무료 진단 → 로그인 없이 /checkup */}
          <div className="mt-3 flex flex-col items-center gap-2">
            <Link
              href="/checkup"
              className="flex h-14 w-full items-center justify-center gap-1.5 rounded-[18px] px-5 text-[17px] font-extrabold tracking-[-0.025em] whitespace-nowrap text-[#2B0A1B] shadow-[0_12px_24px_-10px_rgba(255,102,181,0.55),inset_0_1px_0_rgba(255,255,255,0.45)] transition active:scale-[0.99]"
              style={{ background: GRAD_BRAND }}
            >
              2분 무료 진단하기 <span aria-hidden>→</span>
            </Link>
            <p className="text-[11.5px] leading-[1.2] font-medium tracking-[-0.01em] text-[#7A6787]">
              로그인 없이 바로 시작
            </p>
          </div>

          {/* 기존 무료 체험·구독 진입 (기능 손실 0) */}
          <div className="mt-4 flex w-full items-stretch gap-2">
            <StartCta className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl border border-[#E8B89A]/70 bg-white px-3 text-[13px] font-bold tracking-[-0.01em] whitespace-nowrap text-[#8A5A38] shadow-[0_4px_14px_-10px_rgba(36,18,54,0.22)] transition hover:bg-[#FBF4EE] active:scale-[0.99]">
              초대 쿠폰으로 7일 시작 <span aria-hidden>→</span>
            </StartCta>
            <SubscribeButton
              plan="pro"
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-[#F1E3EA] bg-white px-4 text-[13px] font-semibold whitespace-nowrap text-ink/70 shadow-[0_4px_14px_-10px_rgba(36,18,54,0.22)] transition hover:bg-[#FBF4F7] active:scale-[0.99]"
            >
              구독하기
            </SubscribeButton>
          </div>
          <p className="mt-2 text-center text-[11.5px] leading-relaxed tracking-[0.01em] text-[#7A6787]/85">
            카드 등록 0원 · 자동결제 없음 · 체험 AI {AI_TRIAL_LIMIT}회
          </p>
        </div>
      </section>

      <main>
        {/* 2단 · 핵심 기능 메뉴 5칸 (카드를 누르면 하단 시트/중앙 모달로 상세 쇼룸) */}
        <LandingFeatureMenu />

        {/* 3단 · 요금제 · 7일 무료 체험 */}
        <section id="pricing" className="mil-hero-grid border-t border-white/10 bg-night text-white">
          <div className="mx-auto max-w-6xl px-5 py-14 lg:px-10 lg:py-20">
            <div className="mb-8 text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#F2A6BE]/30 bg-[#F2A6BE]/[0.08] px-3 py-1 text-[12px] font-bold text-[#F5B6CA]">
                초대 쿠폰으로 7일 무료 체험 · 자동 결제 0원
              </span>
              <h2 className="mt-4 text-[26px] leading-[1.32] font-extrabold break-keep sm:text-[34px]">
                초대 쿠폰으로 7일 무료 체험,
                <br /> 마음에 들면
                <br /> 요금제로 이어가세요.
              </h2>
              <ul className="mx-auto mt-5 flex w-full max-w-[340px] flex-col items-stretch gap-2 text-left">
                {[
                  "카드 등록 · 자동 결제 0원",
                  `정확히 7일간 · AI ${AI_TRIAL_LIMIT}회 이용`,
                  "계정당 1회 · 끝나면 자동 잠금",
                ].map((line) => (
                  <li
                    key={line}
                    className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-4 py-2 text-[13.5px] leading-snug font-semibold break-keep text-white/85"
                  >
                    <span aria-hidden className="shrink-0 font-bold text-[#F2A6BE]">
                      ✓
                    </span>
                    {line}
                  </li>
                ))}
              </ul>
              <p className="mt-2.5 text-center text-[12px] leading-relaxed break-keep text-white/45">
                유료 구독은 신청 후 대표 확인으로 열려요.
              </p>
              <div className="mx-auto mt-5 max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035]">
                <table className="w-full table-fixed border-collapse text-center">
                  <caption className="sr-only">라이트 · 프로 · VIP 요금제 한눈 비교</caption>
                  <colgroup>
                    <col className="w-[22%]" />
                    <col className="w-[24%]" />
                    <col className="w-[30%]" />
                    <col className="w-[24%]" />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-white/10">
                      <th scope="col" className="px-2 py-2.5 text-[11.5px] font-bold text-white/50">
                        항목
                      </th>
                      <th scope="col" className="px-2 py-2.5 text-[12.5px] font-bold text-white/80">
                        라이트
                      </th>
                      <th scope="col" className="bg-[#F2A6BE]/[0.10] px-2 py-2.5 text-[12.5px] font-extrabold text-[#F5B6CA]">
                        프로
                        <span className="ml-1 rounded-full bg-[#F2A6BE] px-1.5 py-0.5 text-[9.5px] leading-none font-extrabold whitespace-nowrap text-[#2B0A1B]">
                          추천
                        </span>
                      </th>
                      <th scope="col" className="px-2 py-2.5 text-[12.5px] font-bold text-white/80">
                        VIP
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {PLAN_COMPARE_ROWS.map((r, i) => (
                      <tr
                        key={r.label}
                        className={i > 0 ? "border-t border-white/[0.07]" : ""}
                      >
                        <th
                          scope="row"
                          className="px-2 py-2.5 text-[11.5px] leading-snug font-bold break-keep text-white/55"
                        >
                          {r.label}
                        </th>
                        <td className="px-2 py-2.5 text-[12px] leading-snug font-semibold break-keep text-white/80 tabular-nums">
                          {r.light}
                        </td>
                        <td className="bg-[#F2A6BE]/[0.10] px-2 py-2.5 text-[12px] leading-snug font-extrabold break-keep text-white tabular-nums">
                          {r.pro}
                        </td>
                        <td className="px-2 py-2.5 text-[12px] leading-snug font-semibold break-keep text-white/80 tabular-nums">
                          {r.vip}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* 런칭 얼리버드 · 눈에 확 띄는 큰 카드형 배너 (2027-01-01 대표 지시) */}
              <div className="mx-auto mt-4 w-full max-w-[560px] rounded-2xl border-2 border-[#F59CC0]/70 bg-gradient-to-r from-[#531942]/80 to-[#2F163D]/90 px-5 py-4 text-center shadow-[0_20px_44px_-24px_rgba(245,156,192,0.75)]">
                <p className="text-[15.5px] leading-snug font-extrabold tracking-[-0.02em] break-keep text-white sm:text-[17px]">
                  🎉 {PRICE_ANCHOR.founding}
                </p>
                <p className="mt-1.5 text-[13px] leading-relaxed font-medium tracking-[-0.01em] break-keep text-[#FCE7F1]">
                  {PRICE_ANCHOR.foundingNote}
                </p>
              </div>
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
                    {p.inherits && (
                      <li className="flex gap-2 text-[14px] font-extrabold">
                        <span className={p.recommended ? "text-[#E8B89A]" : "text-[#F2A6BE]"}>
                          ++
                        </span>
                        {p.inherits}
                      </li>
                    )}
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
            <p className="mx-auto mt-2.5 max-w-5xl text-center text-[12px] leading-relaxed text-white/45 break-keep">
              프로는 라이트 전체에 100점 진단표 + 4주 실행 로드맵 PDF · 캡처 수치 자동 피드백까지, VIP
              올인원은 프로 전체에 박미희 대표 직접 1:1 서면 확답 · 카피 첨삭 · 5쪽 VIP 풀 컨설팅 보고서
              PDF를 더해 드려요.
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

      <SiteFooter variant="dark" />
    </div>
  );
}
