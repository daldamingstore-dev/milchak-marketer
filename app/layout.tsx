import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import BottomNav from "@/components/BottomNav";
import MainFrame from "@/components/MainFrame";
import { PaywallHost } from "@/components/Paywall";
import Sidebar from "@/components/Sidebar";
import StateSync from "@/components/StateSync";
import { BRAND } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND.name} | 나 대신 고민하는 마케팅 비서`,
  description:
    "혼자 홍보가 막막한 소상공인 사장님을 위한 AI 마케팅 비서 밀착마케터. 밀착 나침반 & 비즈니스 DNA·6대 채널 최적화 세팅·카드뉴스 500종·SEO·GEO·AEO 최적화·밀착코치까지 5분 처방.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#241236",
};

// PC: 왼쪽 사이드바(240px) + 오른쪽 본문. 휴대폰: 위쪽 헤더 + 하단 고정 5탭.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;800&family=Source+Code+Pro:wght@600;700&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-full">
        <Sidebar />
        <div className="flex min-h-dvh flex-col lg:pl-60 lg:has-[[data-full-screen]]:pl-0">
          <MainFrame>{children}</MainFrame>
        </div>
        <BottomNav />
        <StateSync />
        <PaywallHost />
        {/* 무료 방문자 통계(Vercel Web Analytics) · 개인정보 0건 자체 퍼널은 lib/funnel.ts + /api/funnel */}
        <Analytics />
      </body>
    </html>
  );
}
