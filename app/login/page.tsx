"use client";

import dynamic from "next/dynamic";
import BrandLogo from "@/components/Logo";

// 로그인 세션(브라우저 저장소)을 읽어야 하므로 입력 카드는 브라우저에서만 그립니다.
const LoginForm = dynamic(() => import("./LoginForm"), {
  ssr: false,
  loading: () => <p className="py-10 text-center text-ink/60">불러오는 중…</p>,
});

const FEATURES = [
  {
    title: "동그란 밀착 나침반",
    body: "100점 정밀 진단으로 0°~360° 각도를 찾고, 그 각도에 맞는 1순위 주력 채널과 맞춤 처방을 드려요.",
  },
  {
    title: "4대 채널 세팅 폼",
    body: "네이버 플레이스·당근 비즈프로필·인스타그램·구글 비즈니스 프로필 입력 칸에 그대로 붙여넣는 복붙 박스",
  },
  {
    title: "카드뉴스 200종 템플릿",
    body: "10 레이아웃 × 5 계절·시즌 × 4 분위기. 업종에 맞춰 골라 PNG 4장을 일괄 저장해요.",
  },
  {
    title: "밀착코치",
    body: "내 가게 기록과 진단을 근거로 오늘 할 마케팅을 바로 답하는 밀착코치. SEO·GEO·AEO 최적화 자동 반영.",
  },
];

export default function LoginPage() {
  return (
    <div className="grid flex-1 lg:min-h-dvh lg:grid-cols-[1.1fr_0.9fr]">
      <section
        aria-labelledby="hero"
        className="mil-hero-grid flex flex-col justify-center bg-night px-6 py-10 text-white sm:px-10 lg:px-14 lg:py-14"
      >
        <div className="mx-auto w-full max-w-xl">
          <BrandLogo href="/" tone="light" />
          <p className="mt-7 inline-block rounded-full border border-mint/40 bg-mint/10 px-3 py-1 text-[12.5px] font-semibold text-mint">
            소상공인 AI 마케팅 비서 · 초대 쿠폰 7일 체험
          </p>
          <h1
            id="hero"
            className="mt-4 text-[28px] leading-snug font-extrabold tracking-tight lg:text-[38px]"
          >
            혼자 홍보가 막막한 사장님을 위한,
            <br />
            <span className="text-mint">1:1 밀착 마케팅 비서</span>
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-white/65">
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
  );
}
