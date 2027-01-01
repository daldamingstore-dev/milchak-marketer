"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  STORE_CHANGED_EVENT,
  addStore,
  defaultStoreName,
  readStores,
  renameStore,
  setActiveStore,
  storeLimitForPlan,
  type StoresState,
} from "@/lib/stores";
import { useAuth } from "@/lib/supabase/useAuth";
import { useEntitlement } from "@/lib/useEntitlement";

// 멀티 매장 전환 드롭다운 (2027-01-01)
// 상단 헤더·사이드바에 [1호점 ▾] 하나로 놓입니다.
// - 매장 전환 / + 매장 추가 (1/2) / 이름 수정
// - 매장 한도: 라이트·미구독 1곳 · 프로 2곳 · VIP·대표 5곳
// - 전환하면 기억 카드·캡처 수치·글 기록이 매장별로 갈라집니다(기존 1호점 데이터는 그대로).

export default function StoreSwitcher({
  variant = "header",
  onNavigate,
}: {
  variant?: "header" | "sidebar";
  onNavigate?: () => void;
}) {
  const auth = useAuth();
  const ent = useEntitlement();
  const [state, setState] = useState<StoresState | null>(null);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [notice, setNotice] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => {
      if (alive) setState(readStores());
    });
    const onChange = () => {
      if (alive) setState(readStores());
    };
    window.addEventListener(STORE_CHANGED_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      alive = false;
      window.removeEventListener(STORE_CHANGED_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  // 바깥을 누르면 닫기
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
        setAdding(false);
        setRenamingId(null);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // 매장은 로그인한 회원에게만 보입니다(비회원 체험은 1호점 데이터로 그대로 동작).
  if (auth.status !== "in") return null;

  const st = state ?? { stores: [], activeStoreId: "" };
  const active = st.stores.find((s) => s.id === st.activeStoreId) ?? st.stores[0];
  if (!active) return null;
  const count = st.stores.length;
  const planForLimit = ent.status === "active" ? ent.plan : null;
  const limit = storeLimitForPlan(planForLimit);
  const planLabel = ent.status === "active" ? ent.planLabel : "";
  const atLimit = count >= limit;

  function choose(id: string) {
    setState(setActiveStore(id));
    setOpen(false);
    setAdding(false);
    setRenamingId(null);
    setNotice("");
    onNavigate?.();
  }

  function submitAdd() {
    const res = addStore(newName || defaultStoreName(count), limit, planLabel);
    if (!res.ok) {
      setNotice(res.message);
      return;
    }
    setState(res.state);
    setNewName("");
    setAdding(false);
    setNotice("");
    setOpen(false);
    onNavigate?.();
  }

  function submitRename(id: string) {
    if (!renameText.trim()) return;
    setState(renameStore(id, renameText));
    setRenamingId(null);
    setRenameText("");
  }

  const triggerClass =
    variant === "sidebar"
      ? "flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 text-[13.5px] font-bold text-ink shadow-sm hover:bg-slate-50"
      : "flex h-9 max-w-[104px] min-w-0 items-center gap-1 rounded-xl border border-line bg-white px-2 text-[12.5px] font-bold text-ink shadow-sm";

  return (
    <div ref={boxRef} className={`relative ${variant === "sidebar" ? "w-full" : "min-w-0"}`}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setNotice("");
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`매장 전환 · 현재 ${active.name} · 매장 ${count}/${limit}`}
        className={triggerClass}
      >
        <span className="truncate">{active.name}</span>
        <span aria-hidden className="shrink-0 text-[10px] text-ink/45">
          ▾
        </span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="매장 목록"
          className={`absolute z-50 mt-1.5 rounded-2xl border border-line bg-white p-2 shadow-[0_18px_40px_-18px_rgba(36,18,54,0.45)] ${
            variant === "sidebar" ? "inset-x-0" : "right-0 w-[248px]"
          }`}
        >
          <p className="px-2 pt-1 pb-1.5 text-[11px] font-bold text-ink/45">
            내 매장 {count}/{limit}
          </p>
          <ul className="flex flex-col gap-1">
            {st.stores.map((s, i) => {
              const isActive = s.id === active.id;
              const renaming = renamingId === s.id;
              return (
                <li key={s.id} className="rounded-xl border border-line/70 bg-white">
                  {renaming ? (
                    <div className="flex items-center gap-1.5 p-1.5">
                      <input
                        type="text"
                        value={renameText}
                        maxLength={20}
                        aria-label="매장 이름"
                        onChange={(e) => setRenameText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") submitRename(s.id);
                        }}
                        className="h-8 min-w-0 flex-1 rounded-lg border border-line px-2 text-[13px] font-semibold outline-none focus:border-mint"
                      />
                      <button
                        type="button"
                        onClick={() => submitRename(s.id)}
                        className="h-8 shrink-0 rounded-lg bg-navy px-2.5 text-[12px] font-bold text-white"
                      >
                        저장
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={isActive}
                        onClick={() => choose(s.id)}
                        className={`flex h-10 min-w-0 flex-1 items-center gap-2 px-2.5 text-left text-[13.5px] font-bold ${
                          isActive ? "text-mint-strong" : "text-ink hover:bg-slate-50"
                        }`}
                      >
                        <span aria-hidden className="w-3 shrink-0 text-[12px]">
                          {isActive ? "✓" : ""}
                        </span>
                        <span className="truncate">{s.name}</span>
                        {i === 0 && (
                          <span className="ml-auto shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-ink/50">
                            기본
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(s.id);
                          setRenameText(s.name);
                          setAdding(false);
                        }}
                        aria-label={`${s.name} 이름 수정`}
                        className="h-8 shrink-0 rounded-lg px-2 text-[11.5px] font-semibold text-ink/55 hover:bg-slate-50"
                      >
                        이름 수정
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-2 border-t border-line pt-2">
            {adding ? (
              <div className="flex flex-col gap-1.5 p-1">
                <input
                  type="text"
                  value={newName}
                  maxLength={20}
                  aria-label="새 매장 이름"
                  placeholder={defaultStoreName(count)}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submitAdd();
                  }}
                  className="h-9 w-full rounded-lg border border-line px-2.5 text-[13px] font-semibold outline-none focus:border-mint"
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={submitAdd}
                    className="h-9 flex-1 rounded-lg bg-navy px-3 text-[12.5px] font-bold text-white"
                  >
                    이 이름으로 추가
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdding(false);
                      setNewName("");
                    }}
                    className="h-9 rounded-lg border border-line px-3 text-[12.5px] font-semibold text-ink/70"
                  >
                    취소
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (atLimit) {
                    setNotice(
                      planLabel
                        ? `${planLabel} · 매장은 ${limit}곳까지예요. 매장 5곳은 VIP 올인원에서 열려요.`
                        : `지금 요금제는 매장 ${limit}곳까지예요.`,
                    );
                    return;
                  }
                  setNewName(defaultStoreName(count));
                  setAdding(true);
                  setNotice("");
                }}
                className={`flex h-10 w-full items-center justify-between rounded-xl px-2.5 text-[13px] font-bold ${
                  atLimit
                    ? "bg-slate-50 text-ink/45"
                    : "bg-mint-soft text-mint-strong hover:brightness-95"
                }`}
              >
                <span>+ 매장 추가 ({count}/{limit})</span>
                {atLimit && <span className="text-[11px] font-semibold">한도</span>}
              </button>
            )}
            {atLimit && !adding && (
              <p className="mt-1 px-2 text-[11px] leading-snug text-ink/50">
                매장을 더 쓰려면{" "}
                <Link href="/pricing" className="font-bold text-mint-strong underline">
                  요금제
                </Link>
                를 확인하세요. (프로 2곳 · VIP 5곳)
              </p>
            )}
            {notice && (
              <p role="status" className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1.5 text-[11.5px] leading-snug text-amber-900">
                {notice}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
