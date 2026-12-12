"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AuthStatus from "@/components/AuthStatus";
import { BRAND } from "@/lib/brand";
import { authHeader } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";

// PC(lg 이상): 왼쪽 고정 사이드바 240px.
// 휴대폰·태블릿: 위쪽 메뉴 줄 + [메뉴] 버튼을 누르면 같은 내용이 펼쳐집니다.

type NavItem = { href: string; label: string; icon: React.ReactNode };

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor"
    strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

const NAV: NavItem[] = [
  { href: "/history", label: "대시보드", icon: icon("M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z") },
  { href: "/interview", label: "새 진단", icon: icon("M12 5v14M5 12h14") },
  { href: "/result", label: "진단 결과", icon: icon("M9 12l2 2 4-4M5 4h14v16H5z") },
  { href: "/chat", label: "브랜드 코치", icon: icon("M4 5h16v11H8l-4 4z") },
  { href: "/simulator", label: "3D 꾸준함 체험", icon: icon("M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5") },
];

const ADMIN_ITEM: NavItem = {
  href: "/admin/feedback",
  label: "의견함",
  icon: icon("M4 4h16v12H4zM4 16l4 4h8l4-4"),
};

async function fetchIsAdmin(): Promise<boolean> {
  try {
    const res = await fetch("/api/admin/check", { headers: await authHeader(), cache: "no-store" });
    const data = (await res.json()) as { admin?: unknown };
    return data.admin === true;
  } catch {
    return false;
  }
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
        <span className="text-[12px] text-ink/50">사장님 대신 5분 처방</span>
      </span>
    </Link>
  );
}

function NavList({ items, pathname, onNavigate }: { items: NavItem[]; pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((it) => {
        const active = pathname === it.href || pathname.startsWith(`${it.href}/`);
        return (
          <li key={it.href}>
            <Link
              href={it.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] ${
                active ? "bg-navy font-semibold text-white" : "text-ink/70 hover:bg-bg hover:text-ink"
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
  const [admin, setAdmin] = useState(false);
  const signedIn = auth.status === "in";

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    fetchIsAdmin().then((ok) => {
      if (alive) setAdmin(ok);
    });
    return () => {
      alive = false;
    };
  }, [signedIn]);

  const items = signedIn && admin ? [...NAV, ADMIN_ITEM] : NAV;
  const close = () => setOpen(false);

  return (
    <>
      {/* PC: 왼쪽 고정 사이드바 */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-white px-4 py-6 lg:flex">
        <div className="px-1">
          <Logo />
        </div>
        <nav aria-label="주 메뉴" className="mt-8 flex-1 overflow-y-auto">
          <NavList items={items} pathname={pathname} />
        </nav>
        <div className="border-t border-line pt-4">
          <AuthStatus auth={auth} />
        </div>
      </aside>

      {/* 휴대폰·태블릿: 위쪽 메뉴 */}
      <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            className="flex h-11 items-center gap-2 rounded-xl border border-line px-3 text-[15px] font-semibold"
          >
            {open ? icon("M6 6l12 12M18 6L6 18") : icon("M4 7h16M4 12h16M4 17h16")}
            메뉴
          </button>
        </div>
        {open && (
          <div id="mobile-menu" className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-line px-4 pt-3 pb-5">
            <nav aria-label="주 메뉴">
              <NavList items={items} pathname={pathname} onNavigate={close} />
            </nav>
            <div className="mt-4 border-t border-line pt-4">
              <AuthStatus auth={auth} />
            </div>
          </div>
        )}
      </header>
    </>
  );
}
