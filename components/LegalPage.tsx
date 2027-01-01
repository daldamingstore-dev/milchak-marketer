import type { ReactNode } from "react";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import { BUSINESS, LEGAL_LINKS } from "@/lib/business";

// 법적 고지 3종(/terms · /privacy · /refund) 공통 껍데기.
// 흰 카드 위에 제목 · 시행일 · 본문을 차분하게 얹고, 맨 아래에 사업자 정보 푸터를 둡니다.

export default function LegalPage({
  title,
  lead,
  current,
  children,
}: {
  title: string;
  lead: string;
  current: "/terms" | "/privacy" | "/refund";
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col pt-6 pb-4">
      <article
        aria-labelledby="legal-title"
        className="mil-card flex flex-col gap-6 px-5 py-7 sm:px-8 sm:py-9"
      >
        <header className="border-b border-line pb-4">
          <p className="text-[12px] font-bold text-mint-strong">
            {BUSINESS.serviceName} · 법적 고지
          </p>
          <h1
            id="legal-title"
            className="mt-1 text-[24px] leading-snug font-extrabold tracking-[-0.02em] text-ink sm:text-[28px]"
          >
            {title}
          </h1>
          <p className="mt-2 text-[13.5px] leading-[1.75] text-ink/60 break-keep">{lead}</p>
          <p className="mt-2 text-[12px] font-semibold text-ink/45">
            시행일: {BUSINESS.effectiveDate}
          </p>
        </header>

        <div className="flex flex-col gap-6 text-[13.5px] leading-[1.8] tracking-[-0.005em] text-ink/75 break-keep sm:text-[14px]">
          {children}
        </div>

        <nav
          aria-label="다른 약관 보기"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-4 text-[12.5px] font-bold"
        >
          {LEGAL_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={l.href === current ? "page" : undefined}
              className={`underline-offset-2 hover:underline ${
                l.href === current ? "text-mint-strong" : "text-ink/60"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </article>

      <SiteFooter className="mt-8" />
    </div>
  );
}

/** 법적 고지 본문 한 절 (제목 + 내용) */
export function LegalSection({
  no,
  title,
  children,
}: {
  no?: number | string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="text-[15px] leading-snug font-extrabold tracking-[-0.015em] text-ink sm:text-[15.5px]">
        {no !== undefined ? `${no}. ` : ""}
        {title}
      </h2>
      <div className="mt-2 flex flex-col gap-1.5 text-ink/75">{children}</div>
    </section>
  );
}

/** 법적 고지 안의 항목 목록 */
export function LegalList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-1.5 pl-4">
      {items.map((t) => (
        <li key={t} className="list-disc pl-1 marker:text-[11px] marker:text-ink/40">
          {t}
        </li>
      ))}
    </ul>
  );
}
