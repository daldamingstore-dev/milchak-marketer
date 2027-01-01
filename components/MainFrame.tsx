"use client";

import { usePathname } from "next/navigation";

// 본문 폭: 대시보드·의견함은 넓게(카드 여러 열), 나머지 화면은 휴대폰 폭으로 가운데에.
const WIDE = [
  "/home",
  "/history",
  "/admin",
  "/result",
  "/studio",
  "/tracker",
  "/checkup",
  "/channel-kit",
  "/quick",
  "/photo",
  "/board",
  "/chat",
  "/pricing",
  "/referral",
  "/terms",
  "/privacy",
  "/refund",
];

export const isFullScreen = (pathname: string) =>
  pathname === "/" || pathname === "/login";

export default function MainFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // 첫 주소(쇼룸 랜딩)와 로그인 화면은 메뉴 없이 화면 전체를 씁니다.
  if (isFullScreen(pathname)) {
    return (
      <main data-full-screen className="flex w-full flex-1 flex-col">
        {children}
      </main>
    );
  }
  const wide = WIDE.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  return (
    <main
      className={`mx-auto flex w-full flex-1 flex-col px-5 pb-28 lg:pb-10 ${
        wide ? "max-w-6xl lg:px-10" : "max-w-md"
      }`}
    >
      {children}
    </main>
  );
}
