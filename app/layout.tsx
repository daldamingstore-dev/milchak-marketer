import type { Metadata, Viewport } from "next";
import Link from "next/link";
import AuthStatus from "@/components/AuthStatus";
import { BRAND } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND.name} | ${BRAND.slogan}`,
  description: BRAND.description,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAFAFA",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="sticky top-0 z-10 border-b border-ink/10 bg-bg/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-md items-center justify-between px-5">
            <Link href="/" className="text-lg font-bold">
              {BRAND.name}
            </Link>
            <nav className="flex items-center gap-1">
              <Link
                href="/chat"
                className="flex h-11 items-center px-2 text-base text-ink/70"
              >
                브랜드 코치
              </Link>
              <Link
                href="/history"
                className="flex h-11 items-center px-2 text-base text-ink/70"
              >
                대시보드
              </Link>
            </nav>
          </div>
          <AuthStatus />
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5">
          {children}
        </main>
      </body>
    </html>
  );
}
