"use client";

import dynamic from "next/dynamic";
import BrandLogo from "@/components/Logo";
import SiteFooter from "@/components/SiteFooter";

// 로그인 세션(브라우저 저장소)을 읽어야 하므로 입력 카드는 브라우저에서만 그립니다.
const LoginForm = dynamic(() => import("./LoginForm"), {
  ssr: false,
  loading: () => <p className="py-10 text-center text-ink/60">불러오는 중…</p>,
});

const FEATURES = [
  {
    title: "밀착 나침반 → 밀착 매트릭스",
    body: "밀착 나침반(0°~359°)은 지금 가게가 가야 할 방향을 잡는 100점 정밀 진단·비즈니스 DNA 나침반, 밀착 매트릭스는 인스타·스레드·네이버 플레이스·네이버 블로그·당근·구글에 무엇을 채울지 짜 주는 실행표예요. 나침반으로 방향을 잡고, 매트릭스로 매일 실행합니다.",
  },
  {
    title: "6대 채널 최적화 세팅",
    body: "인스타그램·스레드·네이버 플레이스·네이버 블로그·당근 비즈프로필·구글 비즈니스 프로필 입력 칸에 그대로 붙여넣는 복붙 박스",
  },
  {
    title: "카드뉴스 500종 템플릿",
    body: "10 레이아웃 × 5 계절·시즌 × 10 분위기 팔레트 = 500종. 업종에 맞춰 골라 PNG 4장을 일괄 저장해요.",
  },
  {
    title: "밀착코치",
    body: "내 가게 기록과 진단을 근거로 오늘 할 마케팅을 바로 답하는 밀착코치. SEO·GEO·AEO 최적화 자동 반영.",
  },
];

export default function LoginPage() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="grid flex-1 lg:grid-cols-[1.1fr_0.9fr]">
        <section
        aria-labelledby="hero"
        className="mil-hero-grid flex flex-col justify-center bg-night px-6 py-10 text-white sm:px-10 lg:px-14 lg:py-14"
      >
        <div className="mx-auto w-full max-w-xl">
          <BrandLogo href="/" tone="light" />
          <p className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#F2A6BE]/30 bg-[#F2A6BE]/[0.08] px-3 py-1 text-[11.5px] font-semibold tracking-[0.02em] text-[#F5B6CA]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E8B89A]" aria-hidden />
            소상공인 AI 마케팅 비서 · 초대 쿠폰 7일 체험
          </p>
          <h1
            id="hero"
            className="mt-4 text-[27px] leading-[1.25] font-extrabold tracking-[-0.03em] break-keep text-white sm:text-[34px] lg:text-[40px]"
          >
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
            <span className="font-semibold text-[#E8B89A]">비즈니스 DNA</span>{" "}
            <span className="text-[#E8B89A]/70" aria-hidden>
              ·
            </span>{" "}
            <span className="font-semibold text-[#E8B89A]">채널 최적화</span>부터 매일의 콘텐츠까지,{" "}
            <span className="font-bold text-[#F5B2C8]">전담 밀착 비서가 매출로 연결</span>해
            드립니다.
          </p>
          <p className="mt-2.5 max-w-xl text-[12.5px] leading-relaxed text-white/45">
            로그인하면 내 마케팅 나침반 홈으로 이동해요. 초대 쿠폰이 있으면 로그인 직후
            쿠폰 입력 창이 열립니다. 초대 쿠폰은 계정당 1회, 카드 등록·자동 결제 0원.
          </p>
          <a
            href="#account"
            className="mt-5 inline-flex h-11 items-center rounded-xl bg-mint px-4 text-[14px] font-bold text-night lg:hidden"
          >
            로그인 · 회원가입 ↓
          </a>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {FEATURES.map((f, i) => (
              <li
                key={f.title}
                className="rounded-2xl border border-white/10 bg-white/[0.05] p-4"
              >
                <p className="font-mono text-[12px] font-bold text-mint">0{i + 1}</p>
                <h2 className="mt-1 text-[16px] leading-snug font-bold">{f.title}</h2>
                <p className="mt-2 text-[13px] leading-relaxed text-white/65">{f.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

        <section
          id="account"
          aria-label="로그인"
          className="flex items-center justify-center px-5 py-10"
        >
          <div className="mil-card w-full max-w-md p-6 sm:p-8">
            <LoginForm />
          </div>
        </section>
      </div>
      <SiteFooter />
    </div>
  );
}
