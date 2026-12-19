"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isFullScreen } from "@/components/MainFrame";
import AuthStatus from "@/components/AuthStatus";
import FeedbackBox from "@/components/FeedbackBox";
import { BRAND } from "@/lib/brand";
import { useAuth } from "@/lib/supabase/useAuth";
import { useIsAdmin } from "@/lib/useIsAdmin";

// PC(lg 이상): 왼쪽 고정 사이드바 240px.
// 휴대폰·태블릿: 위쪽 메뉴 줄 + [메뉴] 버튼을 누르면 같은 내용이 펼쳐집니다.

type NavItem = { href: string; label: string; icon: React.ReactNode };

const icon = (d: string) => (
  <svg
    viewBox="0 0 24 24"
    className="h-[18px] w-[18px] shrink-0"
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

const NAV_MAIN: NavItem[] = [
  {
    href: "/history",
    label: "내 사업 전체 현황",
    icon: icon("M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z"),
  },
  {
    href: "/result",
    label: "진단 리포트",
    icon: icon("M9 12l2 2 4-4M5 4h14v16H5z"),
  },
  {
    href: "/studio",
    label: "콘텐츠 스튜디오",
    icon: icon("M4 20l4-1 11-11-3-3L5 16zM14 6l3 3"),
  },
  {
    href: "/tracker",
    label: "매일 성장 기록",
    icon: icon("M4 19h16M7 16v-4M12 16V8M17 16v-7"),
  },
  { href: "/chat", label: "밀착 코치 챗봇", icon: icon("M4 5h16v11H8l-4 4z") },
];

/** V2 실행 도구: 100점 정밀 진단 · 채널 최적화 · 링크 30초 진단 · 사진→4채널 · 실행 보드 */
const NAV_V2: NavItem[] = [
  {
    href: "/checkup",
    label: "100점 정밀 진단",
    icon: icon("M8 4h8M8 4v3H5v13h14V7h-3V4M9 13l2 2 4-4"),
  },
  {
    href: "/channel-kit",
    label: "4대 채널 최적화",
    icon: icon("M4 9l1.2-4h13.6L20 9M5 9v10h14V9M9 19v-5h6v5"),
  },
  {
    href: "/quick",
    label: "링크 30초 진단",
    icon: icon("M13 3L5 13h5l-1 8 9-11h-5z"),
  },
  {
    href: "/photo",
    label: "사진 → 4채널 원고",
    icon: icon("M4 6h16v13H4zM8 12l3 3 3-3 4 4M9 10a1.2 1.2 0 100-2.4A1.2 1.2 0 000 10z"),
  },
  {
    href: "/board",
    label: "실행 보드",
    icon: icon("M4 5h6v14H4zM14 5h6v8h-6zM14 17h6v2h-6z"),
  },
];

/** 구분선 아래 [+ 새 진단하기] */
function NewDiagnosisButton({
  onNavigate,
  active,
}: {
  onNavigate?: () => void;
  active: boolean;
}) {
  return (
    <Link
      href="/interview"
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-mint px-3 text-[14px] font-semibold text-white shadow-sm hover:bg-mint-strong"
    >
      {icon("M12 5v14M5 12h14")}새 진단하기
    </Link>
  );
}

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
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-navy bg-white px-3 text-[14px] font-semibold text-navy shadow-sm hover:bg-bg ${className}`}
    >
      {icon("M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z")}
      운영자 모드
    </Link>
  );
}

/** 사이드바 맨 아래 작은 링크 → 의견 보내기 창(저장은 feedback 표 그대로) */
function FeedbackLink() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="mt-2 px-1 text-[13px] text-ink/55 underline hover:text-ink"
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

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy text-[16px] font-bold text-white">
        밀
        <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-mint" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-[16px] font-bold">{BRAND.name}</span>
        <span className="text-[12px] text-ink/50">
          매출로 이어지는 마케팅 지도
        </span>
      </span>
    </Link>
  );
}

function NavList({
  items,
  pathname,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((it) => {
        const active =
          pathname === it.href || pathname.startsWith(`${it.href}/`);
        return (
          <li key={it.href}>
            <Link
              href={it.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] ${
                active
                  ? "bg-navy font-semibold text-white"
                  : "text-ink/70 hover:bg-bg hover:text-ink"
              }`}
            >
              {it.icon}
              {it.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function Sidebar() {
  const auth = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const admin = useIsAdmin(auth.status === "in");
  const items = NAV_MAIN;
  const close = () => setOpen(false);
  if (isFullScreen(pathname)) return null;

  return (
    <>
      {/* PC: 왼쪽 고정 사이드바 */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-white px-4 py-6 shadow-sm lg:flex">
        <div className="px-1">
          <Logo />
        </div>
        <nav aria-label="주 메뉴" className="mt-8 flex-1 overflow-y-auto">
          <NavList items={items} pathname={pathname} />
          <p className="mt-5 mb-1 px-3 text-[11px] font-bold tracking-wide text-ink/40">
            실행 도구
          </p>
          <NavList items={NAV_V2} pathname={pathname} />
          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
            <NewDiagnosisButton active={pathname === "/interview"} />
            {admin && <AdminModeButton className="w-full" />}
          </div>
        </nav>
        <div className="border-t border-line pt-4">
          <AuthStatus auth={auth} />
          <FeedbackLink />
        </div>
      </aside>

      {/* 휴대폰·태블릿: 위쪽 메뉴 */}
      <header className="sticky top-0 z-20 border-b border-line bg-white shadow-sm lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            className="flex h-11 items-center gap-2 rounded-xl border border-line px-3 text-[15px] font-semibold"
          >
            {open
              ? icon("M6 6l12 12M18 6L6 18")
              : icon("M4 7h16M4 12h16M4 17h16")}
            메뉴
          </button>
        </div>
        {open && (
          <div
            id="mobile-menu"
            className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-line px-4 pt-3 pb-5"
          >
            <nav aria-label="주 메뉴">
              <NavList items={items} pathname={pathname} onNavigate={close} />
              <p className="mt-4 mb-1 px-3 text-[11px] font-bold tracking-wide text-ink/40">
                실행 도구
              </p>
              <NavList items={NAV_V2} pathname={pathname} onNavigate={close} />
              <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
                <NewDiagnosisButton
                  onNavigate={close}
                  active={pathname === "/interview"}
                />
                {admin && (
                  <AdminModeButton onNavigate={close} className="w-full" />
                )}
              </div>
            </nav>
            <div className="mt-4 border-t border-line pt-4">
              <AuthStatus auth={auth} />
              <FeedbackLink />
            </div>
          </div>
        )}
      </header>
    </>
  );
}
