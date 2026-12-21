"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { copyText } from "@/lib/clipboard";
import {
  buildInviteMessage,
  EMPTY_REFERRAL_SUMMARY,
  normalizeReferralCode,
  REFERRAL_CACHE_KEY,
  REFERRAL_RESET_AMOUNT,
  referralInviteUrl,
  type ReferralSummary,
} from "@/lib/referralShared";
import { authHeader } from "@/lib/supabase/client";
import { announceRemaining } from "@/lib/usageEvents";

// /referral — 친구 초대하고 'AI 10회 즉시 리셋권' 받기
// - 회원마다 고유 추천인 코드(예: MING-7K2P) · [카톡·링크 복사] 원클릭 초대장
// - 추천 1명 성공 → 추천인에게 리셋권 1장 누적 → 버튼 한 번으로 즉시 AI +10회 충전
// - 추천인 코드를 입력한 신규 친구에게 첫 AI +10회 보너스
// - 015_referral_reset.sql 전이거나 연결이 끊겨도 500·크래시 없이 '준비 중' 안내 +
//   기기에 저장한 마지막 상태(localStorage)로 방어합니다.

type Notice = { kind: "ok" | "err" | "info"; text: string } | null;

function loadCache(): ReferralSummary | null {
  try {
    const raw = localStorage.getItem(REFERRAL_CACHE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<ReferralSummary>;
    if (!o || typeof o !== "object") return null;
    return { ...EMPTY_REFERRAL_SUMMARY, ...o };
  } catch {
    return null;
  }
}

function saveCache(s: ReferralSummary) {
  try {
    localStorage.setItem(REFERRAL_CACHE_KEY, JSON.stringify(s));
  } catch {
    // 저장 공간이 없어도 화면은 그대로
  }
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return "";
    return d.toLocaleDateString("ko-KR", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

export default function ReferralView() {
  const [sum, setSum] = useState<ReferralSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [busyReset, setBusyReset] = useState(false);
  const [busyApply, setBusyApply] = useState(false);
  const [resetNotice, setResetNotice] = useState<Notice>(null);
  const [applyNotice, setApplyNotice] = useState<Notice>(null);
  const [applyCode, setApplyCode] = useState("");
  const [copied, setCopied] = useState<"invite" | "code" | "link" | null>(null);
  const [canShare, setCanShare] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (opts: { silent?: boolean } = {}) => {
    if (!opts.silent) setLoading(true);
    try {
      const res = await fetch("/api/referral", {
        headers: await authHeader(),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = (await res.json()) as Partial<ReferralSummary>;
      if (!d || typeof d !== "object") throw new Error("bad shape");
      const next = { ...EMPTY_REFERRAL_SUMMARY, ...d };
      setSum(next);
      saveCache(next);
      setFetchFailed(false);
    } catch {
      setFetchFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    async function init() {
      // 첫 틱 뒤로 미뤄(마이크로태스크) 화면 깜빡임 없이 기기에 저장된 마지막 상태를 먼저 보여 줍니다.
      await Promise.resolve();
      if (!alive) return;
      const cached = loadCache();
      if (cached) setSum(cached);
      setCanShare(
        typeof navigator !== "undefined" && typeof navigator.share === "function",
      );
      await load({ silent: !!cached });
    }
    void init();
    return () => {
      alive = false;
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    };
  }, [load]);

  const code = sum?.code ?? null;
  const dbReady = sum ? sum.dbReady !== false : true;
  const inviteMsg = code
    ? buildInviteMessage(code, typeof window !== "undefined" ? window.location.origin : undefined)
    : "";
  const inviteUrl = code
    ? referralInviteUrl(
        code,
        typeof window !== "undefined" ? window.location.origin : undefined,
      )
    : "";

  function flashCopied(kind: "invite" | "code" | "link") {
    setCopied(kind);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(null), 2200);
  }

  async function copyInvite() {
    if (!inviteMsg) return;
    const ok = await copyText(inviteMsg);
    if (ok) flashCopied("invite");
    else setResetNotice({ kind: "err", text: "복사가 안 됐어요. 아래 초대장 미리보기를 길게 눌러 복사해 주세요." });
  }

  async function copyCode() {
    if (!code) return;
    if (await copyText(code)) flashCopied("code");
  }

  async function copyLink() {
    if (!inviteUrl) return;
    if (await copyText(inviteUrl)) flashCopied("link");
  }

  async function shareInvite() {
    if (!canShare || !code) return;
    try {
      await navigator.share({
        title: "밀착마케터 초대장",
        text: inviteMsg.replace(`\n${inviteUrl}`, ""),
        url: inviteUrl,
      });
    } catch {
      // 사용자가 공유 창을 닫은 경우 포함 — 조용히 넘어갑니다
    }
  }

  async function redeemToken() {
    if (busyReset) return;
    setBusyReset(true);
    setResetNotice(null);
    try {
      const res = await fetch("/api/referral/reset", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: "{}",
      });
      const d = (await res.json()) as {
        ok?: boolean;
        message?: string;
        remaining?: number;
        bonus?: number;
        tokenAvailable?: number;
        dbReady?: boolean;
      };
      setResetNotice({
        kind: d.ok ? "ok" : "err",
        text: d.message || (d.ok ? "AI 10회가 충전됐어요." : "리셋권을 사용하지 못했어요."),
      });
      if (d.ok && typeof d.remaining === "number") announceRemaining(d.remaining);
      if (d.dbReady === false) {
        setSum((prev) => (prev ? { ...prev, dbReady: false } : prev));
      }
      await load({ silent: true });
    } catch {
      setResetNotice({
        kind: "err",
        text: "연결이 원활하지 않아요. 잠시 뒤 다시 시도해 주세요.",
      });
    } finally {
      setBusyReset(false);
    }
  }

  async function applyReferral() {
    if (busyApply) return;
    const c = normalizeReferralCode(applyCode);
    if (c.length < 3) {
      setApplyNotice({ kind: "err", text: "추천인 코드를 정확히 입력해 주세요." });
      return;
    }
    setBusyApply(true);
    setApplyNotice(null);
    try {
      const res = await fetch("/api/referral/apply", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ code: c }),
      });
      const d = (await res.json()) as { ok?: boolean; message?: string; dbReady?: boolean };
      setApplyNotice({
        kind: d.ok ? "ok" : "err",
        text: d.message || (d.ok ? "추천인 코드가 등록됐어요." : "추천인 코드를 등록하지 못했어요."),
      });
      if (d.ok) setApplyCode("");
      if (d.dbReady === false) {
        setSum((prev) => (prev ? { ...prev, dbReady: false } : prev));
      }
      if (d.ok) await load({ silent: true });
    } catch {
      setApplyNotice({
        kind: "err",
        text: "연결이 원활하지 않아요. 잠시 뒤 다시 시도해 주세요.",
      });
    } finally {
      setBusyApply(false);
    }
  }

  const tokenAvailable = sum?.tokenAvailable ?? 0;
  const scope = sum?.scope ?? null;
  const canUseToken =
    !!sum && dbReady && tokenAvailable > 0 && scope !== "locked" && scope !== "unlimited" && !busyReset;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 pt-6 pb-6">
      <header className="px-0.5">
        <p className="text-[11px] font-bold tracking-[0.16em] text-mint-strong">
          INVITE &amp; RESET
        </p>
        <h1 className="mt-1 text-[25px] leading-snug font-extrabold tracking-tight">
          친구 초대하고{" "}
          <span className="text-mint-strong">AI {REFERRAL_RESET_AMOUNT}회 리셋권</span> 받기
        </h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink/60">
          추천 1명이 성공할 때마다 <b className="text-ink">AI {REFERRAL_RESET_AMOUNT}회 즉시 리셋권</b>
          이 1장씩 쌓여요. 한도가 아쉬울 때 버튼 한 번으로 AI 생성 횟수 +
          {REFERRAL_RESET_AMOUNT}회 충전! 추천인 코드를 넣고 가입한 친구에게도 첫 AI +
          {REFERRAL_RESET_AMOUNT}회 보너스가 들어가요.
        </p>
      </header>

      {sum && !dbReady && (
        <section
          role="status"
          className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-[13px] leading-relaxed text-amber-900"
        >
          <b>추천인 리셋권 시스템을 준비 중이에요.</b> 곧 열리면 이 화면에서 바로 내
          추천인 코드와 리셋권을 쓸 수 있어요.
          <span className="mt-1 block text-[11.5px] text-amber-800/70">
            관리자 안내: Supabase에 <code className="font-mono">015_referral_reset.sql</code>{" "}
            실행 후 활성화됩니다.
          </span>
        </section>
      )}

      {fetchFailed && (
        <p
          role="status"
          className="rounded-xl border border-line bg-white px-4 py-2.5 text-[12.5px] leading-relaxed text-ink/60"
        >
          지금 연결이 원활하지 않아 기기에 저장된 마지막 정보를 보여 드리고 있어요. 잠시 뒤
          화면을 새로고침해 주세요.
        </p>
      )}

      {!sum && loading && (
        <p className="mil-card px-5 py-8 text-center text-[14px] text-ink/55">
          내 추천인 코드를 불러오는 중…
        </p>
      )}

      {sum && (
        <>
          {/* 1) 내 추천인 코드 + 원클릭 초대장 */}
          <section className="mil-card p-5" aria-label="내 추천인 코드">
            <p className="text-[12px] font-bold text-mint-strong">내 추천인 코드</p>
            <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl bg-night px-4 py-3.5 text-white">
              <span className="font-mono text-[25px] leading-none font-bold tracking-[0.08em] text-mint tabular-nums">
                {code ?? "—"}
              </span>
              <button
                type="button"
                onClick={() => void copyCode()}
                disabled={!code}
                className="h-9 shrink-0 rounded-xl border border-white/25 bg-white/[0.06] px-3 text-[12.5px] font-bold text-white transition hover:bg-white/10 disabled:opacity-40"
              >
                {copied === "code" ? "✓ 복사됨" : "코드 복사"}
              </button>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void copyInvite()}
                disabled={!code}
                className="mil-cta-rose inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-[15px] font-extrabold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-50"
              >
                {copied === "invite"
                  ? "✓ 초대장을 복사했어요 — 카톡에 붙여넣기!"
                  : "💬 카톡·링크 복사로 초대장 보내기"}
              </button>
              <div className={`grid gap-2 ${canShare ? "grid-cols-2" : "grid-cols-1"}`}>
                {canShare && (
                  <button
                    type="button"
                    onClick={() => void shareInvite()}
                    disabled={!code}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-line bg-white px-3 text-[13.5px] font-bold text-ink shadow-sm transition hover:bg-bg disabled:opacity-50"
                  >
                    📤 공유하기
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  disabled={!code}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-line bg-white px-3 text-[13.5px] font-bold text-ink shadow-sm transition hover:bg-bg disabled:opacity-50"
                >
                  {copied === "link" ? "✓ 링크 복사됨" : "🔗 초대 링크만 복사"}
                </button>
              </div>
            </div>

            {inviteMsg && (
              <details className="mt-3 rounded-xl border border-line bg-bg/60 p-3.5">
                <summary className="cursor-pointer text-[12.5px] font-bold text-ink/70">
                  초대장 미리보기
                </summary>
                <pre className="mt-2 rounded-lg bg-white p-3 text-[12.5px] leading-relaxed whitespace-pre-wrap text-ink/75 select-all">
                  {inviteMsg}
                </pre>
              </details>
            )}
            <p className="mt-2.5 text-[12px] leading-relaxed text-ink/50">
              친구가 이 링크·코드로 가입하면 ① 내게 리셋권 1장 적립 ② 친구에게 첫 AI +
              {REFERRAL_RESET_AMOUNT}회 보너스. 추천 보너스는 계정당 1회예요.
            </p>
          </section>

          {/* 2) 보유 리셋권 → 즉시 충전 */}
          <section className="mil-card p-5" aria-label="AI 10회 즉시 리셋권">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[12px] font-bold text-mint-strong">
                  AI {REFERRAL_RESET_AMOUNT}회 즉시 리셋권
                </p>
                <p className="mt-1.5 text-[32px] leading-none font-extrabold tabular-nums">
                  {tokenAvailable}
                  <span className="text-[15px] font-semibold text-ink/50"> 장 보유</span>
                </p>
              </div>
              {sum.remaining !== null && (
                <span className="shrink-0 rounded-full bg-mint-soft px-2.5 py-1 text-[11.5px] font-bold text-mint-strong tabular-nums">
                  남은 AI {sum.remaining}회
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[12.5px] text-ink/55">
              누적 {sum.tokenTotal}장 · 사용 {sum.tokenUsed}장 · 초대한 친구{" "}
              {sum.referredCount}명
              {sum.bonus > 0 ? ` · 이번 기간 보너스 +${sum.bonus}회 적용됨` : ""}
            </p>

            <button
              type="button"
              onClick={() => void redeemToken()}
              disabled={!canUseToken}
              className="mt-3.5 inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-xl bg-navy px-4 text-[15px] font-extrabold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-45"
            >
              {busyReset
                ? "충전 중…"
                : `⚡ AI ${REFERRAL_RESET_AMOUNT}회 즉시 리셋권 사용하기 (+${REFERRAL_RESET_AMOUNT}회 충전)`}
            </button>

            {tokenAvailable === 0 && scope !== "locked" && scope !== "unlimited" && (
              <p className="mt-2 text-[12px] leading-relaxed text-ink/50">
                아직 쌓인 리셋권이 없어요. 위에서 초대장을 보내 친구 1명이 가입하면 1장이
                바로 쌓여요.
              </p>
            )}
            {scope === "locked" && (
              <p className="mt-2 text-[12px] leading-relaxed text-ink/55">
                초대 쿠폰이나 요금제로 이용권을 먼저 열면 리셋권을 바로 쓸 수 있어요.{" "}
                <Link href="/pricing" className="font-bold text-mint-strong underline">
                  요금제 보기
                </Link>
              </p>
            )}
            {scope === "unlimited" && (
              <p className="mt-2 text-[12px] text-ink/55">
                대표 계정은 AI 횟수가 무제한이라 리셋권이 필요 없어요.
              </p>
            )}
            {resetNotice && (
              <p
                role={resetNotice.kind === "err" ? "alert" : "status"}
                className={`mt-2.5 rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  resetNotice.kind === "ok"
                    ? "bg-mint-soft text-mint-strong"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {resetNotice.text}
              </p>
            )}
            <p className="mt-2.5 text-[11.5px] leading-relaxed text-ink/45">
              리셋권을 쓰면 이번 기간 AI 한도에 +{REFERRAL_RESET_AMOUNT}회가 바로 더해져요.
              월 요금제는 매월 1일(한국 시간)에 새로 시작되고, 리셋권 자체는 쓰기 전까지
              쌓여 있어요.
            </p>
          </section>

          {/* 3) 추천인 코드 입력 (가입할 때 못 넣은 경우) */}
          {!sum.applied ? (
            <section className="mil-card p-5" aria-label="추천인 코드 입력">
              <p className="text-[12px] font-bold text-mint-strong">
                추천인 코드가 있나요?
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink/60">
                친구에게 받은 추천인 코드를 넣으면{" "}
                <b className="text-ink">첫 AI +{REFERRAL_RESET_AMOUNT}회 보너스</b>가 바로
                적용돼요. (계정당 1회)
              </p>
              <div className="mt-3 flex gap-2">
                <input
                  value={applyCode}
                  onChange={(e) => setApplyCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void applyReferral();
                    }
                  }}
                  placeholder="예) MING-7K2P"
                  autoComplete="off"
                  maxLength={24}
                  aria-label="추천인 코드"
                  className="mil-input flex-1 font-mono tracking-wide uppercase"
                />
                <button
                  type="button"
                  onClick={() => void applyReferral()}
                  disabled={busyApply || !dbReady || applyCode.trim().length < 3}
                  className="h-[46px] shrink-0 rounded-xl bg-mint px-4 text-[14px] font-bold text-night shadow-sm transition active:scale-[0.98] disabled:opacity-45"
                >
                  {busyApply ? "확인 중…" : "코드 등록"}
                </button>
              </div>
              {applyNotice && (
                <p
                  role={applyNotice.kind === "err" ? "alert" : "status"}
                  className={`mt-2.5 rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                    applyNotice.kind === "ok"
                      ? "bg-mint-soft text-mint-strong"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {applyNotice.text}
                </p>
              )}
            </section>
          ) : (
            <section
              role="status"
              className="rounded-2xl border border-mint bg-mint-soft px-4 py-3.5 text-[13px] leading-relaxed text-mint-strong"
            >
              ✓ 추천인 코드 등록 완료
              {sum.appliedAt ? ` (${formatDate(sum.appliedAt)})` : ""} · 첫 AI +
              {REFERRAL_RESET_AMOUNT}회 보너스
              {sum.bonusPending > 0
                ? ` ${sum.bonusPending}회가 이용권을 열면 바로 적용돼요.`
                : "가 적용됐어요."}
            </section>
          )}

          {/* 4) 내가 초대한 친구 */}
          <section className="mil-card p-5" aria-label="내가 초대한 친구">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-bold text-mint-strong">내가 초대한 친구</p>
              <span className="text-[12px] font-bold text-ink/45 tabular-nums">
                {sum.referredCount}명
              </span>
            </div>
            {sum.referrals.length > 0 ? (
              <ul className="mt-2 divide-y divide-line">
                {sum.referrals.slice(0, 20).map((r, i) => (
                  <li
                    key={`${r.createdAt}-${i}`}
                    className="flex items-center justify-between gap-2 py-2.5 text-[13px]"
                  >
                    <span className="text-ink/75">{formatDate(r.createdAt)} 가입 완료</span>
                    <span className="rounded-full bg-mint-soft px-2.5 py-0.5 text-[11.5px] font-bold text-mint-strong">
                      리셋권 +1장 적립
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink/55">
                아직 초대한 친구가 없어요. 위의 [카톡·링크 복사로 초대장 보내기]를 눌러
                카톡방에 붙여넣어 보세요.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
