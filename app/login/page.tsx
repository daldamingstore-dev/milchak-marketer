"use client";

import dynamic from "next/dynamic";
import { BRAND } from "@/lib/brand";

// 로그인 세션(브라우저 저장소)을 읽어야 하므로 입력 카드는 브라우저에서만 그립니다.
const LoginForm = dynamic(() => import("./LoginForm"), {
  ssr: false,
  loading: () => <p className="py-10 text-center text-ink/60">불러오는 중…</p>,
});

const FEATURES = [
  {
    title: "10문항 1:1 밀착 진단",
    body: "타겟·목표·시간·예산 분석 후 ‘4방향 고객 나침반(밀착 채널 매트릭스)’ & ‘이번 주 실행 방법 3가지’ 처방",
  },
  {
    title: "사진 1장 → 5대 채널 원고·카드뉴스",
    body: "인스타·블로그(1,200자+)·스레드·플레이스·당근 동시 생성",
  },
  {
    title: "캡처 1장 성장 트래킹",
    body: "통계 캡처만으로 조회수·문의·30일 Before/After 자동 기록",
  },
  {
    title: "데이터·검증 기반 AI 코치",
    body: "우리 가게 정보와 업종별 사례 카드를 바탕으로 답하는 AI 코칭",
  },
];

export default function LoginPage() {
  return (
    <div className="grid flex-1 lg:min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <section
        aria-labelledby="hero"
        className="flex flex-col justify-center bg-navy px-6 py-10 text-white sm:px-10 lg:px-14 lg:py-14"
      >
        <div className="mx-auto w-full max-w-xl">
          <p className="flex items-center gap-2 text-[14px] font-semibold text-white/80">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-mint text-[15px] font-bold text-navy">
              밀
            </span>
            {BRAND.name}
          </p>
          <p className="mt-6 inline-block rounded-full border border-mint/40 bg-mint/10 px-3 py-1 text-[13px] font-semibold text-mint">
            매출로 이어지는 마케팅 지도
          </p>
          <h1
            id="hero"
            className="mt-4 text-[28px] leading-snug font-bold lg:text-[36px]"
          >
            혼자 매출과 홍보가 막막한 사장님을 위한,
            <br />
            <span className="text-mint">1:1 밀착 마케팅 파트너</span>
          </h1>
          <a
            href="#account"
            className="mt-5 inline-flex h-11 items-center rounded-xl bg-mint px-4 text-[15px] font-bold text-navy lg:hidden"
          >
            로그인 · 회원가입 ↓
          </a>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {FEATURES.map((f, i) => (
              <li
                key={f.title}
                className="rounded-2xl border border-white/10 bg-white/5 p-4"
              >
                <p className="text-[13px] font-bold text-mint">0{i + 1}</p>
                <h2 className="mt-1 text-[16px] leading-snug font-bold">
                  {f.title}
                </h2>
                <p className="mt-2 text-[14px] leading-relaxed text-white/70">
                  {f.body}
                </p>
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
        <div className="w-full max-w-md rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">
          <LoginForm />
        </div>
      </section>
    </div>
  );
}
