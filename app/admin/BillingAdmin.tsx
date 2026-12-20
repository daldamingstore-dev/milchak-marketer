"use client";

import { useCallback, useEffect, useState } from "react";
import { authHeader } from "@/lib/supabase/client";
import { copyText } from "@/lib/clipboard";

// 대표 전용 /admin — 회원 이용권 On/Off · 만료일 연장 · 쿠폰 코드 발급/현황 · 요금제 결제 신청 1클릭 승인.
// 011 SQL 마이그레이션 전이면 dbReady:false 안내를 보여 주고 크래시 없이 넘어갑니다.

const card = "rounded-2xl border border-line bg-white shadow-sm";
const btn =
  "h-9 rounded-lg border border-line bg-white px-2.5 text-[12px] font-semibold shadow-sm hover:bg-slate-50 disabled:opacity-40";
const btnDark =
  "h-9 rounded-lg bg-navy px-3 text-[12px] font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-40";

interface Member {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  plan: string | null;
  planLabel: string;
  status: "active" | "locked";
  entitlementStatus: string | null;
  source: string | null;
  expiresAt: string | null;
  daysLeft: number | null;
  isAdmin: boolean;
}

interface Coupon {
  code: string;
  days: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string | null;
  note: string;
  createdAt: string;
  state: "active" | "off" | "expired" | "used_up";
}

interface RequestRow {
  id: number;
  userId: string;
  email: string;
  plan: "light" | "pro";
  planLabel: string;
  price: number;
  note: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  processedAt: string | null;
}

function fmt(iso: string | null): string {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" });
}

const STATE_LABEL: Record<Coupon["state"], string> = {
  active: "사용 가능",
  off: "꺼짐",
  expired: "기간 만료",
  used_up: "소진",
};

export default function BillingAdmin() {
  const [members, setMembers] = useState<Member[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [dbReady, setDbReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [busyKey, setBusyKey] = useState("");

  // 쿠폰 발급 폼
  const [cDays, setCDays] = useState("7");
  const [cMax, setCMax] = useState("1");
  const [cExpires, setCExpires] = useState("");
  const [cNote, setCNote] = useState("");

  const load = useCallback(async () => {
    try {
      const headers = await authHeader();
      const [m, c, r] = await Promise.all([
        fetch("/api/admin/members", { headers, cache: "no-store" }).then((x) => x.json()),
        fetch("/api/admin/coupons", { headers, cache: "no-store" }).then((x) => x.json()),
        fetch("/api/admin/requests", { headers, cache: "no-store" }).then((x) => x.json()),
      ]);
      setMembers(Array.isArray(m.members) ? m.members : []);
      setCoupons(Array.isArray(c.coupons) ? c.coupons : []);
      setRequests(Array.isArray(r.requests) ? r.requests : []);
      setDbReady(m.dbReady !== false && c.dbReady !== false && r.dbReady !== false);
    } catch {
      setNotice("관리 정보를 불러오지 못했어요.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function memberAction(userId: string, action: "grant" | "extend" | "revoke", plan?: string, days = 30) {
    setBusyKey(`${userId}-${action}`);
    setNotice("");
    try {
      const res = await fetch("/api/admin/members", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ userId, action, plan, days }),
      });
      const d = (await res.json()) as { ok?: boolean; message?: string };
      setNotice(d.message || (d.ok ? "처리했어요." : "처리하지 못했어요."));
      if (d.ok) await load();
    } catch {
      setNotice("처리하지 못했어요.");
    } finally {
      setBusyKey("");
    }
  }

  async function createCoupon() {
    setBusyKey("coupon-new");
    setNotice("");
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({
          days: Number(cDays) || 7,
          maxUses: Number(cMax) || 1,
          expiresAt: cExpires || null,
          note: cNote,
        }),
      });
      const d = (await res.json()) as { ok?: boolean; code?: string; message?: string };
      setNotice(d.message || (d.ok ? "쿠폰을 발급했어요." : "발급하지 못했어요."));
      if (d.ok) {
        setCNote("");
        await load();
      }
    } catch {
      setNotice("쿠폰을 발급하지 못했어요.");
    } finally {
      setBusyKey("");
    }
  }

  async function toggleCoupon(code: string, active: boolean) {
    setBusyKey(`coupon-${code}`);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ code, active }),
      });
      const d = (await res.json()) as { ok?: boolean; message?: string };
      setNotice(d.message || "");
      if (d.ok) await load();
    } catch {
      setNotice("쿠폰 상태를 바꾸지 못했어요.");
    } finally {
      setBusyKey("");
    }
  }

  async function requestAction(id: number, action: "approve" | "reject") {
    setBusyKey(`req-${id}`);
    setNotice("");
    try {
      const res = await fetch("/api/admin/requests", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ id, action }),
      });
      const d = (await res.json()) as { ok?: boolean; message?: string };
      setNotice(d.message || "");
      if (d.ok) await load();
    } catch {
      setNotice("처리하지 못했어요.");
    } finally {
      setBusyKey("");
    }
  }

  if (loading) return <p className="py-10 text-center text-ink/55">이용권·쿠폰 정보를 불러오는 중…</p>;

  const pending = requests.filter((r) => r.status === "pending");

  return (
    <div className="flex flex-col gap-6">
      {!dbReady && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
          <b>마이그레이션 필요</b> · 이용권·쿠폰 표가 아직 없어요. Supabase SQL 편집기에서{" "}
          <code className="rounded bg-white/70 px-1 font-mono text-[12px]">
            supabase/migrations/011_entitlements_coupons.sql
          </code>{" "}
          을 실행하면 쿠폰 발급·회원 관리·결제 승인이 켜집니다. (대표 계정은 지금도 항상 통과)
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-2xl bg-mint-soft px-4 py-3 text-[13px] font-semibold text-mint-strong">
          {notice}
        </p>
      )}

      {/* 1) 요금제 결제 신청 */}
      <section className={`${card} p-5`} aria-labelledby="requests">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="requests" className="text-[17px] font-bold">
            결제 신청 <span className="text-[13px] font-semibold text-mint-strong">대기 {pending.length}건</span>
          </h2>
          <span className="text-[12px] text-ink/45">라이트 월 29,000원 · 프로 월 59,000원 · 승인 시 30일 열림</span>
        </div>
        {requests.length === 0 ? (
          <p className="mt-3 text-[13.5px] text-ink/55">아직 결제 신청이 없어요.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {requests.slice(0, 30).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold">
                    #{r.id} · {r.planLabel} <span className="tabular-nums text-ink/60">{r.price.toLocaleString("ko-KR")}원</span>
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        r.status === "pending"
                          ? "bg-amber-100 text-amber-800"
                          : r.status === "approved"
                            ? "bg-mint-soft text-mint-strong"
                            : "bg-slate-100 text-ink/55"
                      }`}
                    >
                      {r.status === "pending" ? "대기" : r.status === "approved" ? "승인됨" : "거절"}
                    </span>
                  </p>
                  <p className="text-[12px] text-ink/55">
                    {r.email} · {fmt(r.createdAt)}
                    {r.note ? ` · ${r.note}` : ""}
                  </p>
                </div>
                {r.status === "pending" && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={busyKey === `req-${r.id}`}
                      onClick={() => void requestAction(r.id, "approve")}
                      className={btnDark}
                    >
                      1클릭 승인
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `req-${r.id}`}
                      onClick={() => void requestAction(r.id, "reject")}
                      className={btn}
                    >
                      거절
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2) 회원 이용권 관리 */}
      <section className={`${card} p-5`} aria-labelledby="members">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="members" className="text-[17px] font-bold">회원 이용권 관리</h2>
          <span className="text-[12px] text-ink/45">이메일은 일부 가려서 표시 · 총 {members.length}명</span>
        </div>
        {members.length === 0 ? (
          <p className="mt-3 text-[13.5px] text-ink/55">회원이 아직 없어요.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="bg-slate-50 text-[12px] text-ink/55">
                <tr>
                  <th className="px-3 py-2 font-semibold">회원</th>
                  <th className="px-3 py-2 font-semibold">이용권</th>
                  <th className="px-3 py-2 font-semibold">만료일</th>
                  <th className="px-3 py-2 text-right font-semibold">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold">{m.name || "(이름 없음)"}</p>
                      <p className="text-[11.5px] text-ink/50">{m.email} · 가입 {fmt(m.createdAt)}</p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          m.status === "active" ? "bg-mint-soft text-mint-strong" : "bg-slate-100 text-ink/55"
                        }`}
                      >
                        {m.status === "active" ? "열림" : "잠김"}
                      </span>
                      <span className="ml-1.5 text-[12px] text-ink/60">
                        {m.planLabel}
                        {m.daysLeft !== null ? ` · ${m.daysLeft}일 남음` : ""}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-ink/60 tabular-nums">{fmt(m.expiresAt)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={busyKey === `${m.id}-grant`}
                          onClick={() => void memberAction(m.id, "grant", "light", 30)}
                          className={btn}
                        >
                          라이트 30일
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${m.id}-grant`}
                          onClick={() => void memberAction(m.id, "grant", "pro", 30)}
                          className={btn}
                        >
                          프로 30일
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${m.id}-extend`}
                          onClick={() => void memberAction(m.id, "extend", undefined, 30)}
                          className={btnDark}
                        >
                          +30일 연장
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${m.id}-revoke` || m.isAdmin}
                          onClick={() => void memberAction(m.id, "revoke")}
                          className={btn}
                        >
                          끄기
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3) 쿠폰 발급·현황 */}
      <section className={`${card} p-5`} aria-labelledby="coupons">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="coupons" className="text-[17px] font-bold">무료 체험 쿠폰 발급 · 현황</h2>
          <span className="text-[12px] text-ink/45">카드 등록·자동 결제 0원 · 등록일부터 정확히 N일</span>
        </div>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-5">
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/60">무료 일수</span>
            <input
              type="number"
              min={1}
              max={365}
              value={cDays}
              onChange={(e) => setCDays(e.target.value)}
              className="mil-input !py-2 !text-[13px]"
            />
            <span className="mt-1 flex gap-1">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setCDays(String(d))}
                  className={`h-6 rounded-md border px-1.5 text-[11px] font-semibold tabular-nums ${
                    Number(cDays) === d
                      ? "border-navy bg-navy text-white"
                      : "border-line bg-white text-ink/60 hover:bg-slate-50"
                  }`}
                >
                  {d}일
                </button>
              ))}
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/60">사용 가능 횟수</span>
            <input
              type="number"
              min={1}
              value={cMax}
              onChange={(e) => setCMax(e.target.value)}
              className="mil-input !py-2 !text-[13px]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/60">쿠폰 유효기간(선택)</span>
            <input
              type="date"
              value={cExpires}
              onChange={(e) => setCExpires(e.target.value)}
              className="mil-input !py-2 !text-[13px]"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink/60">메모(선택)</span>
            <div className="flex gap-1.5">
              <input
                value={cNote}
                onChange={(e) => setCNote(e.target.value)}
                placeholder="예) 12월 오픈 기념"
                className="mil-input !py-2 !text-[13px]"
              />
              <button
                type="button"
                onClick={() => void createCoupon()}
                disabled={busyKey === "coupon-new"}
                className={`${btnDark} !h-[38px] shrink-0`}
              >
                쿠폰 발급
              </button>
            </div>
          </label>
        </div>
        {coupons.length === 0 ? (
          <p className="mt-4 text-[13.5px] text-ink/55">아직 발급한 쿠폰이 없어요.</p>
        ) : (
          <ul className="mt-4 flex flex-col divide-y divide-line">
            {coupons.map((c) => (
              <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-bold">
                    <span className="font-mono tracking-wide">{c.code}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        c.state === "active" ? "bg-mint-soft text-mint-strong" : "bg-slate-100 text-ink/55"
                      }`}
                    >
                      {STATE_LABEL[c.state]}
                    </span>
                  </p>
                  <p className="text-[12px] text-ink/55 tabular-nums">
                    {c.days}일 무료 · {c.usedCount}/{c.maxUses}회 사용 · 유효기간 {c.expiresAt ? fmt(c.expiresAt) : "무기한"}
                    {c.note ? ` · ${c.note}` : ""}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyText(c.code);
                      setNotice(ok ? `쿠폰 ${c.code} 복사했어요.` : "복사하지 못했어요.");
                    }}
                    className={btn}
                  >
                    복사
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `coupon-${c.code}`}
                    onClick={() => void toggleCoupon(c.code, !c.active)}
                    className={btn}
                  >
                    {c.active ? "끄기" : "켜기"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
