"use client";

import { useEffect, useMemo, useState } from "react";
import { BOTTLENECK_TYPES } from "@/lib/checkup";
import { intakeAnswered, intakeRows, INTAKE_TOTAL } from "@/lib/deepIntakeQuestions";
import { authHeader } from "@/lib/supabase/client";
import type { BottleneckType } from "@/types";

// /admin · 회원 1명 360° 상세 서랍 (2027-01-01 P4)
// 기본 정보/플랜 + 최신 진단·DNA + 심층 23문항(있으면) + report_logs PDF 발행 이력.
// 데이터는 GET /api/admin/members/[id] (ADMIN_EMAILS 전용) 에서 읽고,
// 없는 항목은 거짓 수치 없이 '아직 기록 없음'으로 보여 줍니다.

export interface DrawerMember {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  planLabel: string;
  status: "active" | "locked";
  expiresAt: string | null;
  daysLeft: number | null;
  isAdmin: boolean;
  storeName?: string;
  industry?: string;
  compassAngle?: number | null;
  dnaTypeName?: string;
  aiTotal?: number;
  aiMonth?: number;
  couponCode?: string;
  couponChannel?: string;
  storeCount?: number;
  storeLimit?: number;
  stores?: { id: string; name: string; recentScore: number | null }[];
  latestCheckup?: {
    createdAt: string;
    timing: string;
    total: number | null;
    areas: Record<string, number> | null;
    bottleneckType: string | null;
    weeklyInquiries: number | null;
    memo: string;
    storeIndustry: string;
    dnaType: { emoji: string; name: string; tagline: string; strategy: string } | null;
    compass: { angle: number; zoneLabel: string; primaryChannel: string; secondChannel: string } | null;
  } | null;
}

interface ReportRow {
  id: number;
  plan: string;
  reportType: string;
  variant: string;
  storeName: string;
  createdAt: string;
}

interface CheckupRow {
  id: string;
  timing: string;
  total: number | null;
  createdAt: string;
}

interface DetailPayload {
  ok?: boolean;
  dbReady?: boolean;
  intake?: Record<string, unknown> | null;
  intakeStoreId?: string;
  checkups?: CheckupRow[];
  reports?: ReportRow[];
  reportsDbReady?: boolean;
  message?: string;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function bottleneckLabel(key: string | null): string {
  if (!key) return "";
  const hit = BOTTLENECK_TYPES[key as BottleneckType];
  return hit ? `${hit.emoji} ${hit.label}` : key;
}

const REPORT_TYPE_LABEL: Record<string, string> = {
  pro_summary: "프로 · 2쪽 요약 + 4주 로드맵",
  vip_full: "VIP · 5쪽 풀 컨설팅",
};

const EMPTY = <span className="font-normal text-ink/35">아직 기록 없음</span>;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line/70 py-2 last:border-b-0">
      <dt className="shrink-0 text-[12px] font-semibold text-ink/55">{label}</dt>
      <dd className="min-w-0 text-right text-[12.5px] leading-snug font-semibold break-keep text-ink">
        {children}
      </dd>
    </div>
  );
}

export default function MemberDetailDrawer({
  member,
  onClose,
}: {
  member: DrawerMember;
  onClose: () => void;
}) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/admin/members/${member.id}`, {
          headers: await authHeader(),
          cache: "no-store",
        });
        const d = (await res.json()) as DetailPayload;
        if (!alive) return;
        if (!res.ok || !d.ok) {
          setError(d.message || "회원 상세를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.");
          setState("error");
          return;
        }
        setDetail(d);
        setState("ready");
      } catch {
        if (!alive) return;
        setError("회원 상세를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.");
        setState("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [member.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const rows = useMemo(() => intakeRows(detail?.intake ?? null), [detail?.intake]);
  const answered = useMemo(() => intakeAnswered(detail?.intake ?? null), [detail?.intake]);
  const c = member.latestCheckup ?? null;

  return (
    <div
      className="fixed inset-0 z-[140] flex justify-end bg-night/60 backdrop-blur-sm"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-drawer-title"
        className="flex h-full w-full max-w-[520px] flex-col overflow-hidden bg-white shadow-[0_0_60px_rgba(20,12,28,0.45)]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line bg-white px-4 py-3.5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.02em] text-mint-strong">
              회원 1명 360° 상세
            </p>
            <h2 id="member-drawer-title" className="mt-0.5 text-[19px] leading-snug font-extrabold text-ink">
              {member.name || "(이름 없음)"}
            </h2>
            <p className="mt-0.5 text-[11.5px] text-ink/50">
              {member.email} · 가입 {fmtDate(member.createdAt) || "-"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-[16px] text-ink/60 hover:bg-slate-50"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          {/* 1) 기본 정보 · 플랜 */}
          <section aria-label="기본 정보와 플랜" className="rounded-2xl border border-line bg-white p-3.5">
            <h3 className="text-[13.5px] font-extrabold text-ink">기본 정보 · 플랜</h3>
            <dl className="mt-1.5">
              <Row label="플랜">
                {member.planLabel}
                <span
                  className={`ml-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                    member.status === "active"
                      ? "bg-mint-soft text-mint-strong"
                      : "bg-slate-100 text-ink/55"
                  }`}
                >
                  {member.status === "active" ? "열림" : "잠김"}
                </span>
              </Row>
              <Row label="만료일">
                {member.expiresAt
                  ? `${fmtDate(member.expiresAt)}${member.daysLeft !== null ? ` · ${member.daysLeft}일 남음` : ""}`
                  : EMPTY}
              </Row>
              <Row label="가게 · 업종">
                {member.storeName || member.industry
                  ? `${member.storeName || "상호 없음"} · ${member.industry || "업종 없음"}`
                  : EMPTY}
              </Row>
              <Row label="매장 수">
                매장 {member.storeCount ?? 1}/{member.storeLimit ?? 1}
                {member.stores && member.stores.length > 0
                  ? ` (${member.stores.map((s) => `${s.name}${s.recentScore !== null ? ` ${s.recentScore}점` : ""}`).join(", ")})`
                  : ""}
              </Row>
              <Row label="AI 사용">
                누적 {member.aiTotal ?? 0}회 · 이번 달 {member.aiMonth ?? 0}회
              </Row>
              <Row label="유입 쿠폰">
                {member.couponCode ? (
                  <span>
                    {member.couponChannel && (
                      <span className="mr-1 rounded-full bg-navy px-1.5 py-0.5 text-[10.5px] font-bold text-mint">
                        {member.couponChannel}
                      </span>
                    )}
                    <span className="font-mono">{member.couponCode}</span>
                  </span>
                ) : (
                  EMPTY
                )}
              </Row>
            </dl>
          </section>

          {/* 2) 최신 진단 · DNA */}
          <section aria-label="최신 진단과 DNA" className="mt-3 rounded-2xl border border-line bg-white p-3.5">
            <h3 className="text-[13.5px] font-extrabold text-ink">최신 진단 · 비즈니스 DNA</h3>
            {c ? (
              <dl className="mt-1.5">
                <Row label="진단 점수">
                  {c.total !== null && c.total !== undefined ? (
                    <span className="text-[15px] font-extrabold text-ink tabular-nums">{c.total}점</span>
                  ) : (
                    EMPTY
                  )}
                </Row>
                <Row label="진단일">
                  {fmtDate(c.createdAt) || EMPTY}
                  {c.timing === "after" ? " · 재진단(AFTER)" : c.timing === "before" ? " · 첫 진단(BEFORE)" : ""}
                </Row>
                <Row label="병목 유형">{bottleneckLabel(c.bottleneckType) || EMPTY}</Row>
                <Row label="밀착 나침반">
                  {c.compass
                    ? `${c.compass.angle}° · ${c.compass.zoneLabel}`
                    : member.compassAngle !== null && member.compassAngle !== undefined
                      ? `${member.compassAngle}°`
                      : EMPTY}
                </Row>
                <Row label="1순위 · 2순위 채널">
                  {c.compass ? `${c.compass.primaryChannel} → ${c.compass.secondChannel}` : EMPTY}
                </Row>
                <Row label="비즈니스 DNA">
                  {c.dnaType ? `${c.dnaType.emoji} ${c.dnaType.name}` : member.dnaTypeName || EMPTY}
                </Row>
                <Row label="주간 문의">
                  {c.weeklyInquiries !== null && c.weeklyInquiries !== undefined
                    ? `${c.weeklyInquiries}건`
                    : EMPTY}
                </Row>
                <Row label="영역 점수">
                  {c.areas
                    ? `유입 ${c.areas.inflow ?? "-"} · 신뢰 ${c.areas.trust ?? "-"} · 전환 ${c.areas.conversion ?? "-"}`
                    : EMPTY}
                </Row>
              </dl>
            ) : (
              <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[12.5px] text-ink/55">
                아직 진단 기록이 없어요.
              </p>
            )}
            {state === "ready" && (detail?.checkups?.length ?? 0) > 0 && (
              <div className="mt-2.5">
                <p className="text-[11.5px] font-bold text-ink/55">진단 이력 (최근 {detail?.checkups?.length}건)</p>
                <ul className="mt-1 flex flex-col gap-1">
                  {(detail?.checkups ?? []).map((k) => (
                    <li
                      key={k.id || `${k.createdAt}-${k.timing}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11.5px] text-ink/70 tabular-nums"
                    >
                      <span>{fmtDate(k.createdAt)}</span>
                      <span className="font-semibold text-ink/50">
                        {k.timing === "after" ? "재진단 AFTER" : "진단 BEFORE"}
                      </span>
                      <span className="font-bold text-ink">{k.total !== null ? `${k.total}점` : "-"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 3) 심층 23문항 */}
          <section aria-label="심층 질문지 23문항" className="mt-3 rounded-2xl border border-line bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-extrabold text-ink">심층 질문지 23문항</h3>
              <span className="rounded-full bg-mint-soft px-2 py-0.5 text-[11px] font-bold text-mint-strong tabular-nums">
                {state === "ready" ? `답한 문항 ${answered}/${INTAKE_TOTAL}` : "불러오는 중"}
              </span>
            </div>
            {state === "loading" && (
              <p className="mt-2 text-[12.5px] text-ink/55">23문항 응답을 불러오는 중…</p>
            )}
            {state === "error" && (
              <p className="mt-2 rounded-xl bg-red-50 px-3 py-2.5 text-[12.5px] text-red-800">{error}</p>
            )}
            {state === "ready" && (
              <>
                {!detail?.intake && (
                  <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[12.5px] text-ink/55">
                    아직 심층 질문지(23문항) 응답이 없어요. 아래는 문항별 기록 상태예요.
                  </p>
                )}
                <ol className="mt-2 flex flex-col">
                  {rows.map((r) => (
                    <li key={r.no} className="border-b border-line/70 py-2 last:border-b-0">
                      <p className="text-[11px] font-bold text-ink/45 tabular-nums">
                        {r.no} · {r.title}
                      </p>
                      <p
                        className={`mt-0.5 text-[12.5px] leading-snug font-semibold break-keep ${
                          r.value ? "text-ink" : "font-normal text-ink/35"
                        }`}
                      >
                        {r.value || "아직 기록 없음"}
                      </p>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>

          {/* 4) PDF 발행 이력 */}
          <section aria-label="PDF 리포트 발행 이력" className="mt-3 rounded-2xl border border-line bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-extrabold text-ink">PDF 리포트 발행 이력</h3>
              <span className="text-[11px] font-bold text-ink/45 tabular-nums">
                {state === "ready" ? `${detail?.reports?.length ?? 0}건` : ""}
              </span>
            </div>
            {state === "ready" && detail?.reportsDbReady === false && (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[12px] text-amber-900">
                발행 기록 표(report_logs)가 아직 없어요.
              </p>
            )}
            {state === "ready" && detail?.reportsDbReady !== false && (
              (detail?.reports?.length ?? 0) === 0 ? (
                <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[12.5px] text-ink/55">
                  아직 PDF 발행 기록이 없어요.
                </p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {(detail?.reports ?? []).map((r) => (
                    <li
                      key={r.id}
                      className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 px-2.5 py-2 text-[11.5px]"
                    >
                      <span className="min-w-0">
                        <span className="block font-bold text-ink">
                          {REPORT_TYPE_LABEL[r.reportType] ?? r.reportType}
                          {r.variant === "full" ? " · 풀" : " · 요약"}
                        </span>
                        <span className="text-ink/50">{r.storeName || "가게 이름 없음"}</span>
                      </span>
                      <span className="shrink-0 text-ink/55 tabular-nums">{fmtDateTime(r.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )
            )}
          </section>
        </div>

        <div className="shrink-0 border-t border-line bg-white px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-11 w-full rounded-xl bg-navy text-[14px] font-bold text-white"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
