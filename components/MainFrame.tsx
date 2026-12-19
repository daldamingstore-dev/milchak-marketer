"use client";

import { usePathname } from "next/navigation";

// 본문 폭: 대시보드·의견함은 넓게(카드 여러 열), 나머지 화면은 지금처럼 휴대폰 폭으로 가운데에.
const WIDE = [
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
];

export const isFullScreen = (pathname: string) =>
  pathname === "/" || pathname === "/login";

export default function MainFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // 첫 주소와 로그인 화면은 메뉴 없이 화면 전체를 씁니다.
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
      className={`mx-auto flex w-full flex-1 flex-col px-5 ${
        wide ? "max-w-6xl lg:px-10" : "max-w-md"
      }`}
    >
      {children}
    </main>
  );
}
