"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { printFeedbackReport } from "@/lib/feedbackReportHtml";
import {
  buildCustomerReport,
  readLocalReportSources,
  toDiagnosisLite,
  type CustomerDiagnosisLite,
  type CustomerReportBuild,
  type CustomerReportSources,
} from "@/lib/customerReport";
import { readCheckupRecord, sortCheckups } from "@/lib/checkup";
import { authHeader } from "@/lib/supabase/client";
import { useEntitlement } from "@/lib/useEntitlement";
import type { CheckupRecord } from "@/types";

// 고객 화면 '📄 PDF 받기' 카드 (2027-01-01 P2)
// - 프로: 2쪽 요약 + 100점 진단표 + 4주 실행 로드맵 PDF (브라우저 인쇄 → PDF 저장)
// - VIP · 대표: 5쪽 풀 컨설팅 보고서 PDF
// - 라이트 · 7일 체험 · 잠김: 프로·VIP 전용 혜택 안내 + 요금제(/pricing) 링크
// - PDF를 누르면 이 기기(또는 서버에서 받아 둔) 내 가게 자료로 리포트를 만들고,
//   인쇄 창을 연 직후 /api/report/log 로 발행 기록을 남깁니다(표 018 전이어도 PDF는 그대로 열림).

const PRIMARY_BTN =
  "flex h-12 w-full items-center justify-center rounded-xl bg-navy px-4 text-[15px] font-bold tracking-[-0.01em] text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50";

export default function CustomerReportCard({
  className = "",
}: {
  /** 바깥 여백 조정용 (예: "mt-1") */
  className?: string;
}) {
  const ent = useEntitlement();
  const [remoteCheckup, setRemoteCheckup] = useState<CheckupRecord | null>(null);
  const [remoteDiag, setRemoteDiag] = useState<CustomerDiagnosisLite | null>(null);
  const [meta, setMeta] = useState<CustomerReportBuild | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [tone, setTone] = useState<"ok" | "info" | "error">("info");

  const plan = ent.status === "active" ? ent.plan : null;
  const isPro = plan === "pro";
  const isVip = plan === "vip" || plan === "admin";
  const unlocked = isPro || isVip;
  const variant: "summary" | "full" = isPro ? "summary" : "full";

  function currentSources(): CustomerReportSources {
    const local = readLocalReportSources();
    return {
      ...local,
      checkup: local.checkup ?? remoteCheckup,
      diagnosis: local.diagnosis ?? remoteDiag,
    };
  }

  // 다른 기기에서 진단한 회원을 위해: 이 기기에 진단 기록이 없으면 서버(내 계정)의 최신 기록을 미리 받아 둡니다.
  useEffect(() => {
    if (!unlocked) return;
    let alive = true;
    (async () => {
      try {
        const local = readLocalReportSources();
        const headers = await authHeader();
        if (!local.checkup) {
          const res = await fetch("/api/checkup", { headers, cache: "no-store" });
          const d = (await res.json()) as { ok?: boolean; checkups?: unknown[] };
          if (alive && d.ok && Array.isArray(d.checkups) && d.checkups.length) {
            const list = sortCheckups(
              d.checkups
                .map((v) => readCheckupRecord(v))
                .filter((r): r is CheckupRecord => r !== null),
            );
            setRemoteCheckup(list[0] ?? null);
          }
        }
        if (!local.diagnosis) {
          const res = await fetch("/api/diagnosis/latest", { headers, cache: "no-store" });
          const d = (await res.json()) as { ok?: boolean; diagnosis?: unknown };
          if (alive && d.ok) setRemoteDiag(toDiagnosisLite(d.diagnosis));
        }
      } catch {
        // 서버 기록을 못 받아도 이 기기 자료만으로 동작합니다.
      }
    })();
    return () => {
      alive = false;
    };
  }, [unlocked]);

  // 리포트에 실제로 채워지는 자료 미리보기 (누르기 전에 무엇이 들어가는지 보여 줌)
  useEffect(() => {
    if (!unlocked) return;
    let alive = true;
    const run = () => {
      if (!alive) return;
      setMeta(buildCustomerReport(currentSources()));
    };
    Promise.resolve().then(run);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, remoteCheckup, remoteDiag]);

  async function handleDownload() {
    if (busy || !unlocked) return;
    setBusy(true);
    setNotice("");
    try {
      const built = buildCustomerReport(currentSources());
      setMeta(built);
      // 1) 인쇄 창은 클릭 바로 안에서 엽니다(모바일 브라우저가 사용자 동작으로 인정하도록).
      printFeedbackReport(built.input, variant);
      // 2) 발행 기록은 서버에 남깁니다. 표 018 전이어도 dbReady:false 로 알려 주고 PDF는 그대로 열립니다.
      const res = await fetch("/api/report/log", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ snapshot: built.input }),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        logged?: boolean;
        dbReady?: boolean;
        message?: string;
      };
      if (res.status === 401 || res.status === 403) {
        setTone("error");
        setNotice(d.message || "PDF 리포트는 프로·VIP 전용 혜택이에요.");
      } else if (!d.ok) {
        setTone("error");
        setNotice(d.message || "발행 기록은 남기지 못했어요. PDF는 그대로 저장할 수 있어요.");
      } else if (d.dbReady === false || d.logged === false) {
        setTone("info");
        setNotice("PDF 인쇄 창을 열었어요. 발행 기록 표가 준비되기 전이라 운영자 보드에는 아직 기록되지 않아요.");
      } else {
        setTone("ok");
        setNotice("PDF 인쇄 창을 열었어요. 인쇄 대상에서 ‘PDF로 저장’을 고르면 파일로 받을 수 있어요.");
      }
    } catch {
      setTone("error");
      setNotice("PDF를 여는 중 문제가 생겼어요. 한 번 더 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const filledLine = meta
    ? [
        meta.input.total !== null ? `100점 진단 ${meta.input.total}점` : "",
        meta.input.compassAngle !== null && meta.input.dnaTypeName
          ? `나침반 ${meta.input.compassAngle}° · ${meta.input.dnaTypeName}`
          : "",
        meta.input.primaryChannel ? `1순위 ${meta.input.primaryChannel}` : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <section
      aria-label="내 진단 리포트 PDF"
      className={`rounded-[20px] border border-[#EADFF0] bg-white p-4 shadow-[0_10px_28px_-20px_rgba(36,18,54,0.35),0_1px_2px_rgba(36,18,54,0.04)] ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[16px] leading-snug font-extrabold tracking-[-0.02em] text-ink">
          📄 내 진단 리포트 PDF
        </h2>
        {isVip ? (
          <span className="rounded-full bg-[#241236] px-2.5 py-1 text-[11px] font-bold text-[#FFE1EC]">
            VIP · 5쪽 풀 컨설팅
          </span>
        ) : isPro ? (
          <span className="rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-bold text-mint-strong">
            프로 · 2쪽 요약
          </span>
        ) : (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-ink/55">
            🔒 프로 · VIP 전용
          </span>
        )}
      </div>

      {!unlocked ? (
        <>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink/65">
            {ent.status === "loading"
              ? "이용권을 확인하고 있어요."
              : ent.plan === "light"
                ? "라이트 플랜에는 아직 PDF 리포트가 없어요. 프로에서 100점 진단표와 4주 실행 로드맵을 담은 2쪽 요약 PDF, VIP에서 5쪽 풀 컨설팅 보고서 PDF를 받을 수 있어요."
                : ent.plan === "coupon"
                  ? "7일 무료 체험에는 PDF 리포트가 포함되지 않아요. 프로·VIP에서 내 진단을 PDF로 받을 수 있어요."
                  : ent.plan === null && ent.expired
                    ? "이용권이 끝나 PDF 리포트를 받을 수 없어요. 요금제를 선택하시면 기록 그대로 이어서 받을 수 있어요."
                    : "PDF 리포트는 프로·VIP 전용 혜택이에요. 요금제를 선택하면 내 진단을 PDF로 받을 수 있어요."}
          </p>
          <Link
            href="/pricing"
            className="mt-3 flex h-12 w-full items-center justify-center rounded-xl border border-navy bg-white px-4 text-[14.5px] font-bold tracking-[-0.01em] text-navy transition hover:bg-slate-50 active:scale-[0.99]"
          >
            요금제 보기 <span aria-hidden>→</span>
          </Link>
        </>
      ) : (
        <>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink/65">
            {isPro
              ? "내 100점 진단표, 밀착 나침반·비즈니스 DNA, 4주 실행 로드맵을 A4 2쪽으로 정리했어요."
              : "1:1 서면 피드백과 비즈니스 캔버스, 4주 실행 로드맵까지 담은 VIP 전용 A4 5쪽 보고서예요."}
          </p>
          {filledLine && (
            <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-[12px] leading-relaxed font-semibold text-ink/70 tabular-nums">
              지금 담길 내용 · {filledLine}
            </p>
          )}
          {meta && meta.missing.length > 0 && (
            <p className="mt-2 text-[12px] leading-relaxed text-ink/55">
              아직 비어 있는 칸: {meta.missing.join(", ")}. 비어 있어도 리포트는 만들어지고, 채우면 그 자리에 실제 값이 들어가요.
            </p>
          )}
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={busy}
            className={`${PRIMARY_BTN} mt-3`}
          >
            {busy
              ? "리포트를 준비하는 중…"
              : isPro
                ? "📄 2쪽 요약 리포트 PDF 받기"
                : "📄 5쪽 풀 컨설팅 보고서 PDF 받기"}
          </button>
          <p className="mt-2 text-[11.5px] leading-relaxed text-ink/45">
            누르면 브라우저 인쇄 창이 열려요. 인쇄 대상을 ‘PDF로 저장’으로 고르면 파일로 받아지고, 운영자 보드에 발행 기록이 남아요.
          </p>
        </>
      )}

      {notice && (
        <p
          role="status"
          className={`mt-2 rounded-lg px-3 py-2 text-[12px] leading-relaxed font-semibold ${
            tone === "error"
              ? "bg-red-50 text-red-700"
              : tone === "ok"
                ? "bg-mint-soft text-mint-strong"
                : "bg-slate-100 text-ink/70"
          }`}
        >
          {notice}
        </p>
      )}
    </section>
  );
}
