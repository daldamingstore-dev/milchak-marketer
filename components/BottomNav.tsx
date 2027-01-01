"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isFullScreen } from "@/components/MainFrame";

// 모바일 하단 고정 단순 5탭 (2027-01-01 개편 · 시안 03_home_5tab_lockin_390)
// 1 진단(/checkup) · 2 나침반(/home · 비즈니스 DNA 포함) · 3 매트릭스(/channel-kit)
// · 4 처방(/studio) · 5 피드백(/tracker)
// 나머지 화면(/chat · /board · /pricing 등)은 사이드바·메뉴와 각 화면 상단 알약 탭으로 갑니다.

const GRAD_BRAND = "linear-gradient(100deg, #FF66B5 0%, #F2A6BE 52%, #E8B89A 100%)";

type Tab = {
  key: string;
  no: number;
  label: string;
  href: string;
  match: string[];
};

const TABS: Tab[] = [
  {
    key: "checkup",
    no: 1,
    label: "진단",
    href: "/checkup",
    match: ["/checkup", "/quick", "/result", "/interview"],
  },
  {
    key: "compass",
    no: 2,
    label: "나침반",
    href: "/home",
    match: ["/home"],
  },
  {
    key: "matrix",
    no: 3,
    label: "매트릭스",
    href: "/channel-kit",
    match: ["/channel-kit"],
  },
  {
    key: "prescribe",
    no: 4,
    label: "처방",
    href: "/studio",
    match: ["/studio", "/photo"],
  },
  {
    key: "feedback",
    no: 5,
    label: "피드백",
    href: "/tracker",
    match: ["/tracker", "/history", "/board"],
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
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#F1E3EA] bg-white shadow-[0_-10px_24px_-20px_rgba(36,18,54,0.35)] lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 items-stretch px-1.5 pt-1.5 pb-[max(10px,env(safe-area-inset-bottom))]">
        {TABS.map((t) => {
          const active = t.match.some(
            (m) => pathname === m || pathname.startsWith(`${m}/`),
          );
          return (
            <Link
              key={t.key}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className="relative flex flex-col items-center justify-center gap-1 py-1"
            >
              {active && (
                <span
                  aria-hidden
                  className="absolute -top-[7px] left-1/2 h-[3px] w-[22px] -translate-x-1/2 rounded-full"
                  style={{ background: GRAD_BRAND }}
                />
              )}
              <span
                className={`flex h-[26px] w-[26px] items-center justify-center rounded-full text-[12.5px] leading-none font-extrabold tracking-normal tabular-nums ${
                  active
                    ? "text-[#2B0A1B] shadow-[0_5px_12px_-5px_rgba(255,102,181,0.7)]"
                    : "bg-[#F3E8EE] text-[#6E5B7B]"
                }`}
                style={active ? { background: GRAD_BRAND } : undefined}
                aria-hidden
              >
                {t.no}
              </span>
              <span
                className={`text-[10.5px] leading-none tracking-[-0.02em] whitespace-nowrap ${
                  active ? "font-extrabold text-ink" : "font-semibold text-[#6E5B7B]"
                }`}
              >
                {t.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
