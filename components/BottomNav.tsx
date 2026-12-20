"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isFullScreen } from "@/components/MainFrame";

// 모바일 하단 고정 5탭: 홈 / 진단 / 만들기 / 기록 / 밀착코치
// 기존 '실행 도구' 분리 메뉴를 없애고 각 화면은 상단 아카이브 알약 탭(PillTabs)으로 통합했습니다.

type Tab = {
  key: string;
  label: string;
  href: string;
  match: string[];
  icon: (active: boolean) => React.ReactNode;
};

const TABS: Tab[] = [
  {
    key: "home",
    label: "홈",
    href: "/home",
    match: ["/home"],
    icon: (a) => (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
        <path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    key: "diagnose",
    label: "진단",
    href: "/checkup",
    match: ["/checkup", "/quick", "/result", "/interview"],
    icon: (a) => (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={a ? 2.2 : 1.8} strokeLinecap="round" aria-hidden>
        <path d="M5 19v-6M10 19V7M15 19v-9M20 19V5" />
      </svg>
    ),
  },
  {
    key: "create",
    label: "만들기",
    href: "/channel-kit",
    match: ["/channel-kit", "/photo", "/studio"],
    icon: (a) => (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={a ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17z" />
        <path d="M13.5 7.5l3 3" />
      </svg>
    ),
  },
  {
    key: "record",
    label: "기록",
    href: "/history",
    match: ["/history", "/board", "/tracker"],
    icon: (a) => (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={a ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 12a8 8 0 1 0 2.4-5.7" />
        <path d="M4 5v4h4" />
        <path d="M12 8v4l2.5 2" />
      </svg>
    ),
  },
  {
    key: "coach",
    label: "밀착코치",
    href: "/chat",
    match: ["/chat"],
    icon: (a) => (
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
        <path d="M4 5.5h16v11H8.5L4 20z" />
        <path d="M12 8.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" fill={a ? "#0A1120" : "none"} stroke={a ? "#0A1120" : "currentColor"} strokeWidth="1.2" />
      </svg>
    ),
  },
];

export default function BottomNav() {
  const pathname = usePathname();
  if (isFullScreen(pathname)) return null;
  // 인터뷰 화면은 자체 하단 CTA 바를 쓰므로 5탭을 숨깁니다.
  if (pathname.startsWith("/interview")) return null;
  if (pathname.startsWith("/admin")) return null;

  return (
    <nav
      aria-label="하단 메인 메뉴"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-1 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))]">
        {TABS.map((t) => {
          const active = t.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
          return (
            <Link
              key={t.key}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1 transition-colors ${
                active ? "text-navy" : "text-ink/45 hover:text-ink/70"
              }`}
            >
              <span className="relative">
                {t.icon(active)}
                {active && (
                  <span
                    className="absolute -top-0.5 -right-1.5 h-1.5 w-1.5 rounded-full bg-mint"
                    aria-hidden
                  />
                )}
              </span>
              <span className={`text-[11px] leading-none ${active ? "font-bold" : "font-semibold"}`}>
                {t.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
