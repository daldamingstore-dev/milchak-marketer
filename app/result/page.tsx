import Link from "next/link";
import StatementSection from "./StatementSection";
import PillTabs from "@/components/PillTabs";
import { DIAGNOSE_TABS } from "@/lib/navTabs";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 진단 6가지: 병목 · 한 문장 3안 · 소개글 · 이번 주 글감 · GEO(AI 검색 노출 점검)·지시서 · 브랜드 카드. PC는 2열, 휴대폰은 1열.
export default function ResultPage() {
  return (
    <div className="flex flex-col gap-6 pt-8 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-snug font-bold">진단 결과</h1>
          <p className="mt-1 text-[16px] text-ink/60">
            유입·신뢰·전환 병목부터 이번 주에 올릴 글까지, 바로 복사해서 쓰세요.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/interview"
            className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-4 text-[15px] font-semibold shadow-sm hover:bg-bg"
          >
            답변 고치기
          </Link>
          <Link
            href="/history"
            className="inline-flex h-11 items-center rounded-xl bg-navy px-4 text-[15px] font-semibold text-white shadow-sm hover:bg-slate-800"
          >
            대시보드 보기
          </Link>
        </div>
      </header>
      <PillTabs tabs={DIAGNOSE_TABS} ariaLabel="진단 메뉴" />
      <p className="text-[12px] font-semibold text-mint-strong">
        <span className="inline-flex items-center gap-1 rounded-full bg-mint-soft px-2.5 py-0.5">✓ SEO · GEO · AEO 최적화 반영</span>
        <span className="ml-2 font-normal text-ink/50">네이버 검색 + AI 검색 추천에 맞춘 원고를 만듭니다</span>
      </p>

      <StatementSection />
    </div>
  );
}
