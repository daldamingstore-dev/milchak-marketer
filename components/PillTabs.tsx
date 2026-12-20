"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// 화면 상단 아카이브 알약 탭. 예전 '실행 도구' 분리 메뉴를 각 화면 안 탭으로 통합했습니다.

export interface PillTab {
  href: string;
  label: string;
  /** 이 경로로 시작하면 활성 (기본은 href 와 정확히 같을 때) */
  matchPrefix?: string[];
}

export default function PillTabs({
  tabs,
  ariaLabel = "화면 메뉴",
  className = "",
}: {
  tabs: PillTab[];
  ariaLabel?: string;
  className?: string;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label={ariaLabel} className={className}>
      <div className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-1">
        {tabs.map((t) => {
          const active = (t.matchPrefix ?? [t.href]).some(
            (p) => pathname === p || pathname.startsWith(`${p}/`),
          );
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex h-9 shrink-0 items-center rounded-full px-4 text-[13px] font-semibold transition-colors ${
                active
                  ? "bg-navy text-white shadow-sm"
                  : "border border-line bg-white text-ink/60 hover:bg-slate-50 hover:text-ink"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
