"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AuthStatus from "@/components/AuthStatus";
import FeedbackBox from "@/components/FeedbackBox";
import BrandLogo from "@/components/Logo";
import { isFullScreen } from "@/components/MainFrame";
import StoreSwitcher from "@/components/StoreSwitcher";
import { useAuth } from "@/lib/supabase/useAuth";
import { openPaywall, useEntitlement } from "@/lib/useEntitlement";
import { useIsAdmin } from "@/lib/useIsAdmin";

// PC(lg 이상): 왼쪽 고정 사이드바 240px.
// 휴대폰·태블릿: 위쪽 헤더 + [메뉴] 버튼을 누르면 같은 내용이 펼쳐집니다.
// 2026-12-20 개편: '실행 도구' 분리 메뉴 제거 → 홈·진단·만들기·기록·밀착코치 5계열로 통합.

type NavItem = { href: string; label: string; icon: React.ReactNode };

const icon = (d: string) => (
  <svg
    viewBox="0 0 24 24"
    className="h-[17px] w-[17px] shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d={d} />
  </svg>
);

const GROUPS: {
  key: string;
  label: string;
  home: NavItem;
  items: NavItem[];
}[] = [
  {
    key: "home",
    label: "홈",
    home: { href: "/home", label: "내 마케팅 나침반", icon: icon("M4 11.5 12 4l8 7.5V20h-5v-6H9v6H4z") },
    items: [
      { href: "/pricing", label: "요금제 · 구독하기", icon: icon("M4 7h16v10H4zM4 11h16") },
      { href: "/referral", label: "친구 초대 · AI 10회 리셋권", icon: icon("M12 3v18M5 8h14v4H5zM7 20h10") },
    ],
  },
  {
    key: "diagnose",
    label: "진단",
    home: { href: "/checkup", label: "100점 정밀 진단", icon: icon("M5 19v-6M10 19V7M15 19v-9M20 19V5") },
    items: [
      { href: "/quick", label: "링크 30초 진단", icon: icon("M13 3 5 13h5l-1 8 9-11h-5z") },
      { href: "/result", label: "AI 진단 리포트", icon: icon("M9 12l2 2 4-4M5 4h14v16H5z") },
      { href: "/interview", label: "+ 새 진단하기", icon: icon("M12 5v14M5 12h14") },
    ],
  },
  {
    key: "create",
    label: "만들기",
    home: { href: "/channel-kit", label: "5대 채널 최적화 세팅", icon: icon("M4 9l1.2-4h13.6L20 9M5 9v10h14V9M9 19v-5h6v5") },
    items: [
      { href: "/photo", label: "사진→5대 채널 원고·카드", icon: icon("M4 6h16v13H4zM8 12l3 3 3-3 4 4") },
      { href: "/studio", label: "주간 글감", icon: icon("M4 20h4l11-11-4-4L4 16z") },
    ],
  },
  {
    key: "record",
    label: "기록",
    home: { href: "/history", label: "내 사업 전체 현황", icon: icon("M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z") },
    items: [
      { href: "/board", label: "실행 보드", icon: icon("M4 5h6v14H4zM14 5h6v8h-6zM14 17h6v2h-6z") },
      { href: "/tracker", label: "매일 성장 기록", icon: icon("M4 19h16M7 16v-4M12 16V8M17 16v-7") },
    ],
  },
  {
    key: "coach",
    label: "밀착코치",
    home: { href: "/chat", label: "밀착코치", icon: icon("M4 5h16v11H8l-4 4z") },
    items: [],
  },
];

/** ADMIN_EMAILS 계정에만 보이는 [운영자 모드] 버튼 */
export function AdminModeButton({
  onNavigate,
  className = "",
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  return (
    <Link
      href="/admin"
      onClick={onNavigate}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-navy bg-white px-3 text-[13px] font-semibold text-navy shadow-sm hover:bg-slate-50 ${className}`}
    >
      {icon("M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z")}
      운영자 모드
    </Link>
  );
}

/** 사이드바 맨 아래 작은 링크 → 의견 보내기 창 */
function FeedbackLink() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="mt-2 px-1 text-left text-[12px] text-ink/50 underline hover:text-ink"
      >
        이런 기능이 있으면 좋겠어요
      </button>
      <dialog
        ref={ref}
        aria-label="의견 보내기"
        className="m-auto w-[min(26rem,92vw)] rounded-2xl border border-line bg-white p-5 shadow-xl backdrop:bg-black/40"
      >
        <FeedbackBox
          source="dashboard"
          label="이런 기능 있으면 좋겠어요"
          placeholder="한 줄로 적어 주세요"
        />
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="mt-3 h-10 w-full rounded-xl border border-line text-[14px] font-semibold"
        >
          닫기
        </button>
      </dialog>
    </>
  );
}

function EntitlementChip() {
  const ent = useEntitlement();
  if (ent.status === "loading" || ent.status === "anon") return null;
  if (ent.status === "active") {
    return (
      <div className="rounded-xl border border-mint/40 bg-mint-soft px-3 py-2.5">
        <p className="text-[11px] font-bold text-mint-strong">이용권 사용 중</p>
        <p className="text-[13px] leading-snug font-bold text-ink">{ent.planLabel}</p>
        <p className="text-[11.5px] text-ink/55">
          {ent.daysLeft !== null ? `${ent.daysLeft}일 남음` : "기한 없음"}
        </p>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => openPaywall()}
      className="w-full rounded-xl bg-night px-3 py-2.5 text-left text-white shadow-sm transition hover:brightness-110"
    >
      <p className="text-[11px] font-bold text-mint">초대 쿠폰 체험 · 자동 결제 0원</p>
      <p className="text-[13px] leading-snug font-bold">이용권 열고 시작하기 →</p>
    </button>
  );
}

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavGroups({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {GROUPS.map((g) => {
        const homeActive = isActive(pathname, g.home.href);
        return (
          <div key={g.key}>
            <Link
              href={g.home.href}
              onClick={onNavigate}
              aria-current={homeActive ? "page" : undefined}
              className={`flex h-10 items-center gap-2.5 rounded-xl px-3 text-[14px] ${
                homeActive
                  ? "bg-navy font-semibold text-white"
                  : "font-semibold text-ink hover:bg-slate-50"
              }`}
            >
              {g.home.icon}
              {g.home.label}
            </Link>
            {g.items.length > 0 && (
              <ul className="mt-0.5 ml-4 flex flex-col gap-0.5 border-l border-line pl-2">
                {g.items.map((it) => {
                  const active = isActive(pathname, it.href);
                  return (
                    <li key={it.href}>
                      <Link
                        href={it.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={`flex h-9 items-center gap-2 rounded-lg px-2.5 text-[13px] ${
                          active
                            ? "bg-mint-soft font-semibold text-mint-strong"
                            : "text-ink/60 hover:bg-slate-50 hover:text-ink"
                        }`}
                      >
                        {it.icon}
                        {it.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function Sidebar() {
  const auth = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const admin = useIsAdmin(auth.status === "in");
  const close = () => setOpen(false);
  if (isFullScreen(pathname)) return null;

  return (
    <>
      {/* PC: 왼쪽 고정 사이드바 */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-white px-4 py-5 shadow-sm lg:flex">
        <div className="px-1">
          <BrandLogo href="/home" />
        </div>
        <div className="mt-3">
          <StoreSwitcher variant="sidebar" />
        </div>
        <nav aria-label="주 메뉴" className="mt-4 flex-1 overflow-y-auto pr-0.5">
          <NavGroups pathname={pathname} />
          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-3">
            {admin && <AdminModeButton className="w-full" />}
          </div>
        </nav>
        <div className="mt-3 flex flex-col gap-2.5 border-t border-line pt-3">
          <EntitlementChip />
          <AuthStatus auth={auth} />
          <FeedbackLink />
        </div>
      </aside>

      {/* 휴대폰·태블릿: 위쪽 헤더 */}
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <BrandLogo href="/home" compact />
            <StoreSwitcher variant="header" onNavigate={close} />
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {auth.status !== "in" && (
              <button
                type="button"
                onClick={() => openPaywall()}
                className="hidden h-9 items-center rounded-full bg-mint-soft px-3 text-[12px] font-bold text-mint-strong min-[380px]:inline-flex"
              >
                무료 체험
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              className="flex h-10 items-center gap-2 rounded-xl border border-line px-3 text-[14px] font-semibold"
            >
              {open
                ? icon("M6 6l12 12M18 6L6 18")
                : icon("M4 7h16M4 12h16M4 17h16")}
              메뉴
            </button>
          </div>
        </div>
        {open && (
          <div
            id="mobile-menu"
            className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-line px-4 pt-3 pb-5"
          >
            <nav aria-label="주 메뉴">
              <NavGroups pathname={pathname} onNavigate={close} />
            </nav>
            <div className="mt-4 flex flex-col gap-2.5 border-t border-line pt-3">
              <EntitlementChip />
              {admin && <AdminModeButton onNavigate={close} className="w-full" />}
              <AuthStatus auth={auth} />
              <FeedbackLink />
            </div>
          </div>
        )}
      </header>
    </>
  );
}
