import type { Metadata, Viewport } from "next";
import MainFrame from "@/components/MainFrame";
import Sidebar from "@/components/Sidebar";
import { BRAND } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND.name} | ${BRAND.slogan}`,
  description: BRAND.description,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F4F6F9",
};

// PC: 왼쪽 사이드바(240px) + 오른쪽 본문. 휴대폰: 위쪽 메뉴 + 본문.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full">
        <Sidebar />
        <div className="flex min-h-dvh flex-col lg:pl-60 lg:has-[[data-full-screen]]:pl-0">
          <MainFrame>{children}</MainFrame>
        </div>
      </body>
    </html>
  );
}
