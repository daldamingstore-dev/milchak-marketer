import Link from "next/link";
import BrandLogo from "@/components/Logo";
import {
  HomeRedirectIfActive,
  StartCta,
  SubscribeButton,
} from "@/components/landing/LandingClient";
import LandingFeatureMenu from "@/components/landing/LandingFeatureMenu";
import { AI_TRIAL_LIMIT, PLAN_CARD_LIST } from "@/lib/plans";
import { SAMPLE_BRAND } from "@/lib/sample";

// 밀착마케터 랜딩 (/)
// 2026-12-22 피클앱 스타일 클릭형 개편:
// 1단 딥 플럼 미니멀 히어로 → 2단 핵심 기능 메뉴 5칸(클릭 시 하단 시트/중앙 모달) → 3단 요금제·시작하기.
// 상세 쇼룸(나침반·DNA 16종·4분면 실행표·4대 채널 세팅·SEO·카드뉴스 200종·성장 리포트·AI 밀착 코치)은
// LandingFeatureMenu 의 시트 안에 그대로 담았습니다.

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-bg text-ink">
      <HomeRedirectIfActive />

      {/* ── 하이엔드 딥 플럼 히어로 ─────────────────────────────── */}
      <header className="mil-hero-grid relative flex min-h-dvh flex-col overflow-hidden bg-night text-white lg:min-h-0">
        <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 pt-4 pb-7 lg:px-10 lg:pt-6 lg:pb-14">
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

          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center sm:py-12 lg:py-24">
            <div className="w-full min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#F2A6BE]/30 bg-[#F2A6BE]/[0.08] px-3.5 py-1.5 text-[11.5px] font-semibold tracking-[0.04em] text-[#F5B6CA]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E8B89A]" aria-hidden />
                소상공인 AI 마케팅 비서 · BETA
              </p>
              <h1 className="mt-6 text-[30px] leading-[1.32] font-extrabold tracking-[-0.03em] break-keep text-white sm:mt-7 sm:text-[48px] sm:leading-[1.24] lg:text-[58px]">
                열심히 올리는데 매출이
                <br />
                안 오르는 이유,
                <br />
                <span className="mil-text-rosegold">방향이 달라서입니다.</span>
              </h1>
              <p className="mx-auto mt-5 max-w-[335px] text-[14.5px] leading-[1.75] break-keep text-balance text-white/65 sm:mt-6 sm:max-w-xl sm:text-[17px]">
                <b className="font-bold text-white">7년·1,500명 데이터</b>로
                <br className="sm:hidden" />{" "}
                <span className="font-bold text-[#F5B2C8]">내 가게 방향</span>부터{" "}
                <span className="font-semibold text-[#E8B89A]">4대 채널 실행</span>까지.
              </p>

              <div className="mt-8 flex w-full flex-col items-center gap-2.5 sm:mt-9">
                {/* 1순위 CTA · 무료 진단 → 로그인 없이 /checkup */}
                <Link
                  href="/checkup"
                  className="mil-cta-rose inline-flex h-[56px] w-full max-w-[420px] items-center justify-center gap-2 rounded-2xl px-5 text-[17px] font-extrabold tracking-[-0.01em] whitespace-nowrap transition active:scale-[0.99] sm:h-[60px] sm:text-[19px]"
                >
                  2분 무료 진단하기 <span aria-hidden>→</span>
                </Link>
                <p className="text-[12px] leading-none font-semibold tracking-[0.01em] text-[#F5D9C6]/80">
                  로그인 없이 바로 진단 · 가입 없이 결과 확인
                </p>
                <div className="mt-1 flex w-full items-stretch justify-center gap-2">
                  <StartCta className="inline-flex h-[48px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#E8B89A]/45 bg-white/[0.05] px-4 text-[14px] font-bold whitespace-nowrap text-[#F5D9C6] transition hover:bg-white/10 active:scale-[0.99] sm:h-[52px] sm:flex-none sm:px-7 sm:text-[15px]">
                    초대 쿠폰으로 7일 시작 <span aria-hidden>→</span>
                  </StartCta>
                  <SubscribeButton
                    plan="pro"
                    className="inline-flex h-[48px] shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.03] px-4 text-[14px] font-semibold whitespace-nowrap text-white/80 transition hover:bg-white/10 sm:h-[52px] sm:px-7 sm:text-[15px]"
                  >
                    구독하기
                  </SubscribeButton>
                </div>
              </div>
              <p className="mt-3 text-[11.5px] leading-relaxed tracking-[0.01em] text-white/45">
                카드 등록 0원 · 자동결제 없음 · 체험 AI {AI_TRIAL_LIMIT}회
              </p>
            </div>
          </div>

          <div className="border-t border-white/[0.08] pt-5">
            <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] leading-none font-medium tracking-[0.01em] text-white/45 tabular-nums sm:gap-x-2.5 sm:text-[12.5px]">
              <span>
                <b className="font-semibold text-white/70">1,500명</b> 현장 데이터
              </span>
              <span className="text-white/20" aria-hidden>
                ·
              </span>
              <span>
                <b className="font-semibold text-white/70">16종</b> 비즈니스 DNA
              </span>
              <span className="text-white/20" aria-hidden>
                ·
              </span>
              <span>
                <b className="font-semibold text-white/70">4대 채널</b> 실행
              </span>
            </p>
          </div>
        </div>
        <div className="h-px bg-gradient-to-r from-transparent via-[#E8B89A]/45 to-transparent" />
      </header>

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
