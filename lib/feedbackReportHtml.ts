// /admin — 1:1 서면 피드백 리포트 PDF 저장용 HTML (브라우저 인쇄 → PDF).
// 화면 밖 숨은 iframe 에 이 HTML 을 써 넣고 print() 를 부릅니다. 서버·외부 전송 없음.
// · VIP용 "full": A4 5쪽 풀 컨설팅 리포트 (1쪽 커버·도넛·막대·총평 / 2쪽 3D 나침반·16유형 DNA·캔버스 표 /
//   3쪽 강점·약점·캔버스 요약 / 4쪽 채널 실행 체크리스트 / 5쪽 1~4주차 로드맵·해결책·1:1 편지)
// · 프로용 "summary": A4 2쪽 요약 리포트 (1쪽 100점 진단표·총평·강점·약점·1~4주차 실행 로드맵 /
//   2쪽 밀착 나침반·채널 실행표·해결책·1:1 편지)
// 인쇄 시 print-color-adjust: exact 로 배경색·링 차트·나침반이 그대로 나옵니다.

import { compassPointAtAngle } from "@/lib/compass";
import { DNA_TYPES } from "@/lib/dna";

export interface FeedbackRoadmapItem {
  week: string;
  focus: string;
  task: string;
}

export interface FeedbackReportData {
  overview?: string;
  strengths: string;
  bottleneck: string;
  solution: string;
  actions: string[];
  roadmap?: FeedbackRoadmapItem[];
  clientMessage: string;
}

export interface FeedbackLeanCanvasLike {
  pain?: { choice?: string; custom?: string };
  outcome?: { choice?: string; custom?: string };
  edge?: { choice?: string; custom?: string };
  retention?: { choice?: string; custom?: string };
}

export interface FeedbackReportPdfInput {
  storeName: string;
  industry: string;
  area: string;
  ownerLabel?: string;
  dateStr: string;
  timingLabel: string;
  total: number | null;
  areas: { inflow?: number; trust?: number; conversion?: number } | null;
  bottleneckLabel?: string;
  compassAngle: number | null;
  dnaTypeName: string;
  dnaTagline: string;
  dnaStrategy?: string;
  zoneLabel: string;
  primaryChannel: string;
  secondChannel: string;
  storeMeta?: { tenure?: string; staff?: string; marketingBudget?: string };
  lean?: FeedbackLeanCanvasLike | null;
  report: FeedbackReportData;
}

export type FeedbackReportVariant = "full" | "summary";

function esc(v: string): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function paragraphs(v: string): string {
  const parts = String(v ?? "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!parts.length) return "<p>–</p>";
  return parts.map((p) => `<p>${esc(p)}</p>`).join("");
}

function clampPct(v: number | undefined, max: number): number {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round((n / max) * 100)));
}

/** 100점 종합 점수 도넛 링 (SVG) */
function donutSvg(total: number | null, size = 136): string {
  const R = 50;
  const C = 2 * Math.PI * R;
  const score = total === null ? 0 : Math.max(0, Math.min(100, total));
  const dash = (score / 100) * C;
  return `<svg width="${size}" height="${size}" viewBox="0 0 128 128" role="img" aria-label="100점 종합 점수 ${total ?? 0}점">
    <defs>
      <linearGradient id="scoreGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#34d399" />
        <stop offset="55%" stop-color="#10b981" />
        <stop offset="100%" stop-color="#0f172a" />
      </linearGradient>
    </defs>
    <circle cx="64" cy="64" r="${R}" fill="none" stroke="#e2e8f0" stroke-width="14" />
    <circle cx="64" cy="64" r="${R}" fill="none" stroke="url(#scoreGrad)" stroke-width="14"
      stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${(C - dash).toFixed(1)}"
      transform="rotate(-90 64 64)" />
    <circle cx="64" cy="64" r="35" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1" />
    <text x="64" y="64" text-anchor="middle" font-size="30" font-weight="800" fill="#0f172a">${total !== null ? esc(String(total)) : "–"}</text>
    <text x="64" y="81" text-anchor="middle" font-size="11" font-weight="700" fill="#64748b">/ 100점</text>
  </svg>`;
}

/** 실제 각도가 찍힌 3D 밀착 나침반 (SVG) — 0° 위(실력·검증) 기준 시계 방향 */
function compassSvg(angle: number | null, size = 196): string {
  const cx = 100;
  const cy = 100;
  const R = 70;
  const a = typeof angle === "number" && Number.isFinite(angle) ? ((angle % 360) + 360) % 360 : 0;
  const rad = (a * Math.PI) / 180;
  const nx = cx + R * Math.sin(rad);
  const ny = cy - R * Math.cos(rad);
  const tx = cx + (R + 10) * Math.sin(rad);
  const ty = cy - (R + 10) * Math.cos(rad);
  let ticks = "";
  for (let deg = 0; deg < 360; deg += 15) {
    const t = (deg * Math.PI) / 180;
    const r1 = deg % 45 === 0 ? 75 : 80;
    const r2 = 86;
    const x1 = cx + r1 * Math.sin(t);
    const y1 = cy - r1 * Math.cos(t);
    const x2 = cx + r2 * Math.sin(t);
    const y2 = cy - r2 * Math.cos(t);
    ticks += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${deg % 45 === 0 ? "#34d399" : "#64748b"}" stroke-width="${deg % 45 === 0 ? 2.2 : 1}" />`;
  }
  const hasAngle = typeof angle === "number" && Number.isFinite(angle);
  return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" role="img" aria-label="밀착 나침반 ${hasAngle ? `${angle}도` : "기록 없음"}">
    <defs>
      <radialGradient id="bezelGrad" cx="35%" cy="28%" r="80%">
        <stop offset="0%" stop-color="#475569" />
        <stop offset="45%" stop-color="#1e293b" />
        <stop offset="100%" stop-color="#020617" />
      </radialGradient>
      <radialGradient id="faceGrad" cx="38%" cy="30%" r="75%">
        <stop offset="0%" stop-color="#1e293b" />
        <stop offset="70%" stop-color="#0f172a" />
        <stop offset="100%" stop-color="#0b1120" />
      </radialGradient>
      <linearGradient id="pulseGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#6ee7b7" />
        <stop offset="100%" stop-color="#059669" />
      </linearGradient>
      <radialGradient id="glassHi" cx="30%" cy="22%" r="55%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity=".28" />
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
      </radialGradient>
    </defs>
    <!-- 베젤(3D 테두리) -->
    <circle cx="${cx}" cy="${cy}" r="97" fill="url(#bezelGrad)" stroke="#020617" stroke-width="1.5" />
    <circle cx="${cx}" cy="${cy}" r="90" fill="none" stroke="#34d399" stroke-opacity=".55" stroke-width="2" />
    <circle cx="${cx}" cy="${cy}" r="87" fill="url(#faceGrad)" />
    <!-- 유리 하이라이트 -->
    <ellipse cx="76" cy="60" rx="52" ry="30" fill="url(#glassHi)" transform="rotate(-28 76 60)" />
    <circle cx="${cx}" cy="${cy}" r="70" fill="none" stroke="#334155" stroke-width="1.2" stroke-dasharray="3 5" />
    <line x1="${cx}" y1="22" x2="${cx}" y2="178" stroke="#334155" stroke-width="1" />
    <line x1="22" y1="${cy}" x2="178" y2="${cy}" stroke="#334155" stroke-width="1" />
    ${ticks}
    <text x="100" y="41" text-anchor="middle" font-size="9" font-weight="700" fill="#94a3b8">실력·검증</text>
    <text x="100" y="166" text-anchor="middle" font-size="9" font-weight="700" fill="#94a3b8">감성·분위기</text>
    <text x="39" y="103" text-anchor="middle" font-size="9" font-weight="700" fill="#94a3b8">동네</text>
    <text x="161" y="103" text-anchor="middle" font-size="9" font-weight="700" fill="#94a3b8">온라인</text>
    ${
      hasAngle
        ? `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="url(#pulseGrad)" stroke-width="5" stroke-linecap="round" />
    <line x1="${cx}" y1="${cy}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="#6ee7b7" stroke-width="2" stroke-linecap="round" />
    <circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="7.5" fill="#10b981" stroke="#ffffff" stroke-width="2" />
    <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="2.6" fill="#ffffff" />`
        : ""
    }
    <circle cx="${cx}" cy="${cy}" r="9" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5" />
    <circle cx="${cx}" cy="${cy}" r="3.8" fill="#0f172a" />
  </svg>`;
}

const LEAN_LABELS: [keyof FeedbackLeanCanvasLike, string, string][] = [
  ["pain", "① 고객의 가장 아픈 고민", "😖"],
  ["outcome", "② 고객이 진짜 원하는 결과", "🎁"],
  ["edge", "③ 우리만의 한 끗 차별점", "✨"],
  ["retention", "④ 재방문·객단가 장치(CR)", "🔁"],
];

function pageHead(d: FeedbackReportPdfInput, pageLabel: string): string {
  return `<div class="run-head">
    <span><b>드리밍모먼트 · 박미희 대표 1:1 마케팅 진단 리포트</b></span>
    <span>${esc(d.storeName || "고객")} · ${pageLabel}</span>
  </div>`;
}

function pageFoot(d: FeedbackReportPdfInput, pageNo: string): string {
  return `<div class="run-foot">
    <span>밀착마케터 · milchak-marketer.vercel.app</span>
    <span>${esc(d.storeName || "")} · ${esc(pageNo)}</span>
  </div>`;
}

export function buildFeedbackReportHtml(
  d: FeedbackReportPdfInput,
  variant: FeedbackReportVariant = "full",
): string {
  const areas = d.areas ?? {};
  const areaRows: [string, number | undefined, number, string][] = [
    ["유입", areas.inflow, 30, "#0ea5e9"],
    ["신뢰", areas.trust, 40, "#10b981"],
    ["전환", areas.conversion, 30, "#8b5cf6"],
  ];
  const dateLine = [d.dateStr, d.timingLabel].filter(Boolean).join(" · ");
  const hasCompass = d.compassAngle !== null && !!d.dnaTypeName;
  const storeName = d.storeName || "(상호 없음)";
  const actions = d.report.actions.filter((a) => a.trim());
  const overview =
    d.report.overview?.trim() ||
    `${storeName}의 현재 진단 점수는 ${d.total ?? "–"}점이며, 이번 컨설팅의 핵심은 1순위 채널 최적화와 비즈니스 캔버스 실행입니다.`;

  // 나침반 각도별 맞춤 체크리스트 (있으면 표에 함께)
  let compassChecklist: string[] = [];
  let compassPrescription = "";
  if (d.compassAngle !== null) {
    try {
      const pt = compassPointAtAngle(d.compassAngle);
      compassChecklist = pt.actions ?? [];
      compassPrescription = pt.prescription ?? "";
    } catch {
      compassChecklist = [];
    }
  }

  const roadmap: FeedbackRoadmapItem[] =
    d.report.roadmap && d.report.roadmap.length
      ? d.report.roadmap.slice(0, 4)
      : [1, 2, 3, 4].map((n) => ({
          week: `${n}주차`,
          focus: n === 1 ? "1순위 채널 기본 세팅" : n === 2 ? "채널 반응 점검·글감 발행" : n === 3 ? "캔버스 소재로 콘텐츠 확장" : "성과 돌아보기·재진단",
          task: n === 1 ? actions[0] || "1순위 채널 소개글·키워드 정리" : n === 2 ? actions[1] || "주 2회 콘텐츠 발행" : n === 3 ? "고객 고민·차별점 콘텐츠 2편 발행" : "반응 좋은 글감 분석 후 다음 달 계획",
        }));

  const bottleneckTag = d.bottleneckLabel ? esc(d.bottleneckLabel) : "";
  const dna = hasCompass
    ? (() => {
        try {
          return DNA_TYPES.find((t) => t.name === d.dnaTypeName) ?? null;
        } catch {
          return null;
        }
      })()
    : null;

  // ── 공통 조각 ───────────────────────────────────────────────
  const scoreBlock = `
    <section class="card">
      <div class="label">100점 마케팅 건강 진단</div>
      <div class="score-wrap">
        ${donutSvg(d.total, variant === "full" ? 150 : 132)}
        <div class="bars">
          ${areaRows
            .map(
              ([label, v, max, color]) => `
          <div class="bar-row">
            <div class="bar-head"><span>${label}</span><b>${Number(v ?? 0)} / ${max}</b></div>
            <div class="bar"><span style="width:${clampPct(v, max)}%;background:${color}"></span></div>
          </div>`,
            )
            .join("")}
          ${bottleneckTag ? `<div class="bottleneck">병목 유형 · ${bottleneckTag}</div>` : ""}
        </div>
      </div>
    </section>`;

  const compassBlock = `
    <section class="card dark">
      <div class="label">밀착 나침반 각도 · 비즈니스 DNA</div>
      <div class="compass-wrap">
        ${compassSvg(d.compassAngle, variant === "full" ? 210 : 184)}
        <div class="compass-side">
          ${
            hasCompass
              ? `<div class="compass-angle">${d.compassAngle}°</div>
          <div class="dna-badge">${dna?.emoji ?? "🧭"} ${esc(d.dnaTypeName)}</div>
          ${d.dnaTagline ? `<div class="compass-tag">${esc(d.dnaTagline)}</div>` : ""}
          ${
            d.zoneLabel || d.primaryChannel
              ? `<div class="compass-line">${d.zoneLabel ? `${esc(d.zoneLabel)}<br />` : ""}1순위 <b>${esc(d.primaryChannel || "–")}</b>${d.secondChannel ? ` · 2순위 ${esc(d.secondChannel)}` : ""}</div>`
              : ""
          }`
              : `<div class="compass-tag">밀착 나침반 기록 없음</div>`
          }
        </div>
      </div>
    </section>`;

  const strengthBox = `
    <section class="point strength">
      <div class="kicker">01 · DATA STRENGTH</div>
      <h2>📊 데이터 기반 강점</h2>
      ${paragraphs(d.report.strengths)}
    </section>`;

  const weakBox = `
    <section class="point weak">
      <div class="kicker">02 · REVENUE BOTTLENECK</div>
      <h2>⚠️ 매출 막는 약점</h2>
      ${paragraphs(d.report.bottleneck)}
    </section>`;

  const solveContent = `
      <div class="kicker">03 · ACTION PLAN</div>
      <h2>🎯 대표님 확답·해결책</h2>
      ${paragraphs(d.report.solution)}
      ${
        actions.length
          ? `<ol class="actions">${actions.map((a, i) => `<li><span class="n">실행 ${i + 1}</span><span>${esc(a)}</span></li>`).join("")}</ol>`
          : ""
      }`;

  const letterContent = `
      <div class="kicker">04 · PRESIDENT'S LETTER</div>
      <h2>💌 박미희 대표 1:1 서면 피드백</h2>
      ${paragraphs(d.report.clientMessage)}
      <div class="sig">밀착마케터 박미희 드림</div>`;

  const channelTableRows = [
    `<tr>
      <td class="tag">1순위 주력 채널</td>
      <td><b>${esc(d.primaryChannel || "–")}</b>${d.zoneLabel ? ` <span class="muted">· ${esc(d.zoneLabel)}</span>` : ""}</td>
      <td class="chk">◎ 집중 최적화</td>
    </tr>`,
    d.secondChannel
      ? `<tr>
      <td class="tag">2순위 채널</td>
      <td>${esc(d.secondChannel)}</td>
      <td class="chk">○ 후속 확장</td>
    </tr>`
      : "",
    ...compassChecklist.map(
      (c, i) => `<tr>
      <td class="tag">채널 체크 ${i + 1}</td>
      <td>${esc(c)}</td>
      <td class="chk">☐ 실행</td>
    </tr>`,
    ),
    ...actions.map(
      (a, i) => `<tr>
      <td class="tag">우선 실행 ${i + 1}</td>
      <td>${esc(a)}</td>
      <td class="chk">☐ 완료</td>
    </tr>`,
    ),
  ]
    .filter(Boolean)
    .join("");

  const channelTable = `
    <table class="plan">
      <thead><tr><th>구분</th><th>1·2순위 채널 최적화 실행 체크리스트</th><th>체크</th></tr></thead>
      <tbody>${channelTableRows}</tbody>
    </table>`;

  const canvasTable = `
    <table class="plan canvas">
      <thead><tr><th>비즈니스 캔버스 4문항</th><th>칩 선택</th><th>기타(직접 입력)</th></tr></thead>
      <tbody>
        ${LEAN_LABELS.map(([key, label, icon]) => {
          const ans = d.lean?.[key];
          const choice = ans?.choice?.trim() || "–";
          const custom = ans?.custom?.trim() || "–";
          return `<tr>
            <td class="tag canvas-label">${icon} ${esc(label)}</td>
            <td>${esc(choice)}</td>
            <td>${esc(custom)}</td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>`;

  const roadmapTable = `
    <table class="plan roadmap">
      <thead><tr><th>주차</th><th>핵심 목표</th><th>실행 과제</th></tr></thead>
      <tbody>
        ${roadmap
          .map(
            (w, i) => `<tr>
            <td class="tag week">${esc(w.week || `${i + 1}주차`)}</td>
            <td><b>${esc(w.focus || "-")}</b></td>
            <td>${esc(w.task || "-")}</td>
          </tr>`,
          )
          .join("")}
      </tbody>
    </table>`;

  const dnaGrid = `
    <div class="dna-grid">
      ${DNA_TYPES.map((t) => {
        const cur = hasCompass && t.name === d.dnaTypeName;
        return `<div class="dna-cell ${cur ? "cur" : ""}">
          <span class="e">${t.emoji}</span>
          <span class="n">${esc(t.name)}</span>
          <span class="deg">${t.center}°</span>
        </div>`;
      }).join("")}
    </div>`;

  const dnaDetailBox = hasCompass
    ? `<section class="card dark dna-detail">
        <div class="label">내 비즈니스 DNA 유형 상세 해설</div>
        <div class="dna-title">${dna?.emoji ?? "🧭"} ${esc(d.dnaTypeName)} <span class="angle-chip">${d.compassAngle}°</span></div>
        ${d.dnaTagline ? `<p class="dna-tag">${esc(d.dnaTagline)}</p>` : ""}
        <p class="dna-strategy">${esc(d.dnaStrategy || dna?.strategy || "")}</p>
        <div class="dna-meta">${d.zoneLabel ? `구역 <b>${esc(d.zoneLabel)}</b> · ` : ""}1순위 <b>${esc(d.primaryChannel || "–")}</b>${d.secondChannel ? ` · 2순위 <b>${esc(d.secondChannel)}</b>` : ""}</div>
      </section>`
    : `<section class="card"><div class="label">비즈니스 DNA</div><p class="dna-tag">밀착 나침반 기록이 없어 유형을 계산하지 못했어요.</p></section>`;

  const coverHeader = `
    <header class="top">
      <div>
        <div class="brand">드리밍모먼트 · 박미희 대표</div>
        <h1>1:1 마케팅 진단 리포트</h1>
        <div class="sub">${variant === "full" ? "VIP 전용 5쪽 풀 컨설팅 보고서" : "프로 2쪽 요약 리포트"} · ${variant === "full" ? "100점 진단 · 밀착 나침반 · 비즈니스 DNA · 비즈니스 캔버스 기반" : "100점 진단표 · 4주 실행 로드맵 · 밀착 나침반 · 비즈니스 DNA"}</div>
      </div>
      <div class="meta">
        <b>${esc(storeName)}</b>
        ${esc(d.industry || "업종 미입력")}${d.area ? ` · ${esc(d.area)}` : ""}<br />
        진단일 ${esc(dateLine || "–")}
        ${d.total !== null ? `<br /><span class="pill">종합 ${d.total} / 100점</span>` : ""}
      </div>
    </header>`;

  const customerStrip = `
    <section class="customer">
      <div class="cust-item"><span>상호명</span><b>${esc(storeName)}</b></div>
      <div class="cust-item"><span>업종</span><b>${esc(d.industry || "–")}</b></div>
      <div class="cust-item"><span>지역/상권</span><b>${esc(d.area || "–")}</b></div>
      ${d.storeMeta?.tenure ? `<div class="cust-item"><span>운영 기간</span><b>${esc(d.storeMeta.tenure)}</b></div>` : ""}
      ${d.storeMeta?.staff ? `<div class="cust-item"><span>종사자</span><b>${esc(d.storeMeta.staff)}</b></div>` : ""}
      ${d.storeMeta?.marketingBudget ? `<div class="cust-item"><span>월 마케팅 비용</span><b>${esc(d.storeMeta.marketingBudget)}</b></div>` : ""}
      <div class="cust-item"><span>고객</span><b>${esc(d.ownerLabel || storeName)}</b></div>
    </section>`;

  // ── 본문 (full: 4쪽 / summary: 2쪽) ─────────────────────────
  const pages: string[] = [];

  if (variant === "full") {
    // PAGE 1 — VIP 진단서 커버 · 도넛 게이지 · 막대 통계 · 종합 총평
    pages.push(`
      ${pageHead(d, "01 / 05 · 표지 · 진단 요약")}
      ${coverHeader}
      ${customerStrip}
      <div class="p1-row">
        ${scoreBlock}
        <section class="cover-side">
          <div class="vip-mark">VIP 1:1 컨설팅 리포트</div>
          <p class="cover-line">${esc(dateLine)}</p>
          <div class="key-metrics">
            <div><span>종합 점수</span><b>${d.total !== null ? `${d.total}` : "–"}<small>점</small></b></div>
            <div><span>밀착 나침반</span><b>${hasCompass ? `${d.compassAngle}°` : "–"}</b></div>
            <div><span>비즈니스 DNA</span><b class="sm">${hasCompass ? esc(d.dnaTypeName) : "–"}</b></div>
            <div><span>1순위 채널</span><b class="sm">${esc(d.primaryChannel || "–")}</b></div>
          </div>
        </section>
      </div>
      <section class="point overview">
        <div class="kicker">EXECUTIVE SUMMARY</div>
        <h2>🧭 종합 총평</h2>
        ${paragraphs(overview)}
      </section>
      <section class="mini-legend">
        <div><b>유입 30</b> 손님이 가게를 발견하는 힘</div>
        <div><b>신뢰 40</b> 들어온 손님이 믿는 힘</div>
        <div><b>전환 30</b> 문의·예약으로 이어지는 힘</div>
      </section>
      ${pageFoot(d, "1 / 5")}`);
  } else {
    pages.push(`
      ${pageHead(d, "01 / 02 · 요약")}
      ${coverHeader}
      ${customerStrip}
      ${scoreBlock}
      <section class="point overview"><div class="kicker">EXECUTIVE SUMMARY</div><h2>🧭 종합 총평</h2>${paragraphs(overview)}</section>
      ${strengthBox}
      ${weakBox}
      <h3 class="sec-title roadmap-title">🗓️ 1~4주차 실행 로드맵</h3>
      ${roadmapTable}
      ${pageFoot(d, "1 / 2")}`);
  }

  if (variant === "full") {
    // PAGE 2 — 3D 밀착 나침반 · 비즈니스 DNA 상세 해설 · 16유형 DNA 지도
    pages.push(`
      ${pageHead(d, "02 / 05 · 3D 밀착 나침반 · 비즈니스 DNA")}
      ${compassBlock}
      ${dnaDetailBox}
      <h3 class="sec-title">🧬 16유형 비즈니스 DNA 지도 — <span>${hasCompass ? esc(d.dnaTypeName) : "미진단"}</span> 위치</h3>
      ${dnaGrid}
      <section class="point tip">
        <div class="kicker">HOW TO READ</div>
        <h2>🧭 나침반 읽는 법</h2>
        <p>가로축은 <b>동네 상권 ↔ 온라인 확장</b>, 세로축은 <b>실력·검증 ↔ 분위기·감성</b>입니다. 지금 각도(${hasCompass ? `${d.compassAngle}°` : "–"})가 가리키는 방향의 채널·콘텐츠가 가장 먼저 반응하는 곳이에요. ${hasCompass ? `현재 위치는 <b>${esc(d.zoneLabel || d.dnaTypeName)}</b>이며, 1순위 <b>${esc(d.primaryChannel || "–")}</b>부터 손보는 것이 가장 빠릅니다.` : ""}</p>
      </section>
      ${pageFoot(d, "2 / 5")}`);
  } else {
    // SUMMARY PAGE 2 — 나침반 + DNA 해설(한 줄) + 채널 표 + 해결책 + 편지 (2쪽에 맞게 압축)
    pages.push(`
      ${pageHead(d, "02 / 02 · 처방 요약")}
      ${compassBlock}
      ${
        hasCompass
          ? `<section class="card dark compact-dna">
        <div class="label">비즈니스 DNA 상세 해설</div>
        <p class="dna-strategy">${esc(d.dnaStrategy || dna?.strategy || "")}</p>
      </section>`
          : ""
      }
      ${channelTable}
      <section class="point solve">${solveContent}</section>
      <section class="point letter">${letterContent}</section>
      ${pageFoot(d, "2 / 2")}`);
  }

  if (variant === "full") {
    // PAGE 3 — 비즈니스 캔버스 요약 표 · 강점 박스 · 약점 박스
    pages.push(`
      ${pageHead(d, "03 / 05 · 비즈니스 캔버스 · 강점/약점")}
      <h3 class="sec-title">🧩 비즈니스 캔버스 요약 표</h3>
      ${canvasTable}
      ${strengthBox}
      ${weakBox}
      ${pageFoot(d, "3 / 5")}`);

    // PAGE 4 — 1·2순위 채널 실행 표
    pages.push(`
      ${pageHead(d, "04 / 05 · 1·2순위 채널 실행 표")}
      <h3 class="sec-title">🎯 1·2순위 채널 최적화 실행 체크리스트</h3>
      ${channelTable}
      <div class="grid2">
        <section class="card">
          <div class="label">1순위 주력 채널</div>
          <div class="ch-name">${esc(d.primaryChannel || "–")}</div>
          <p class="ch-desc">${esc(d.zoneLabel || (hasCompass ? d.dnaTypeName : "밀착 나침반"))} 기준 가장 먼저 반응하는 채널입니다. 이번 달 마케팅 시간의 70% 이상을 이 채널 소개글·키워드·소식글 정리에 집중하세요.</p>
        </section>
        <section class="card">
          <div class="label">2순위 확장 채널</div>
          <div class="ch-name">${esc(d.secondChannel || "–")}</div>
          <p class="ch-desc">1순위 채널이 안정되면 같은 메시지·같은 사진으로 확장하는 채널입니다. 1순위에서 반응 좋은 글감을 그대로 다듬어 옮겨 올리세요.</p>
        </section>
      </div>
      ${compassPrescription ? `<section class="point tip"><div class="kicker">CHANNEL PRESCRIPTION</div><h2>💡 1순위 채널 처방</h2>${paragraphs(compassPrescription)}</section>` : ""}
      ${pageFoot(d, "4 / 5")}`);

    // PAGE 5 — 1~4주차 로드맵 표 · 대표님 1:1 확답 · 편지 & 서명 푸터
    pages.push(`
      ${pageHead(d, "05 / 05 · 4주 로드맵 · 1:1 서면 확답 편지 · 서명")}
      <h3 class="sec-title">🗓️ 1~4주차 실행 로드맵</h3>
      ${roadmapTable}
      <section class="point solve">${solveContent}</section>
      <section class="point letter">${letterContent}
        <div class="letter-sign">
          <div class="sign-name">박미희</div>
          <div class="sign-role">드리밍모먼트 대표 · 밀착마케터 창립자<br />『인스타그램 마케팅 밀착과외』 저자 · 7년 1,500명 1:1 컨설팅</div>
        </div>
      </section>
      ${pageFoot(d, "5 / 5")}`);
  }

  return `<!doctype html>
<html lang="ko" class="variant-${variant}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(storeName)} · 1:1 마케팅 진단 리포트 (${variant === "full" ? "VIP 5쪽" : "요약 2쪽"})</title>
<style>
  @page { size: A4; margin: 10mm 10mm 9mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Nanum Gothic", sans-serif;
    color: #0f172a; font-size: 9.4pt; line-height: 1.55; -webkit-font-smoothing: antialiased;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .sheet { break-after: page; page-break-after: always; display: flex; flex-direction: column; gap: 8px; }
  .sheet:last-child { break-after: auto; page-break-after: auto; }
  .run-head { display: flex; justify-content: space-between; gap: 10px; font-size: 7.8pt; color: #64748b; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 2px; }
  .run-head b { color: #0f172a; }
  .run-foot { margin-top: auto; padding-top: 5px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 7.6pt; color: #64748b; }
  /* 헤더 */
  .top { display: flex; justify-content: space-between; align-items: stretch; gap: 12px; padding: 13px 16px 12px; border-radius: 14px; background: #0f172a; color: #ffffff; border-bottom: 4px solid #10b981; }
  .brand { font-size: 8.2pt; font-weight: 800; letter-spacing: .03em; color: #34d399; }
  .top h1 { margin: 4px 0 0; font-size: 18pt; line-height: 1.2; letter-spacing: -.01em; }
  .top .sub { margin-top: 3px; font-size: 8pt; color: rgba(255,255,255,.62); }
  .top .meta { text-align: right; font-size: 8.2pt; color: rgba(255,255,255,.72); white-space: nowrap; border-left: 1px solid rgba(255,255,255,.16); padding-left: 12px; }
  .top .meta b { display: block; color: #ffffff; font-size: 12pt; line-height: 1.3; }
  .top .meta .pill { display: inline-block; margin-top: 5px; padding: 2px 8px; border-radius: 999px; background: rgba(52,211,153,.18); color: #6ee7b7; font-weight: 800; font-size: 8pt; }
  .customer { display: flex; flex-wrap: wrap; gap: 5px 16px; padding: 8px 12px; border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc; }
  .cust-item { display: flex; align-items: baseline; gap: 5px; font-size: 8.6pt; }
  .cust-item span { color: #64748b; font-weight: 600; }
  .cust-item b { color: #0f172a; font-weight: 800; }
  /* 카드 공통 */
  .card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 11px 13px; break-inside: avoid; page-break-inside: avoid; }
  .card.dark { background: #0f172a; border-color: #0f172a; color: #ffffff; }
  .label { font-size: 7.9pt; font-weight: 800; letter-spacing: .04em; color: #059669; }
  .card.dark .label { color: #34d399; }
  .score-wrap { display: flex; align-items: center; gap: 14px; margin-top: 5px; }
  .bars { flex: 1; min-width: 0; }
  .bar-row { margin-top: 6px; }
  .bar-head { display: flex; justify-content: space-between; font-size: 8.6pt; color: #475569; }
  .bar-head b { color: #0f172a; }
  .bar { margin-top: 3px; height: 8px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
  .bar > span { display: block; height: 100%; border-radius: 999px; }
  .bottleneck { margin-top: 8px; padding: 5px 8px; border-radius: 8px; background: #fffbeb; border: 1px solid #fde68a; font-size: 8.7pt; font-weight: 700; color: #92400e; }
  /* 1쪽 커버 */
  .p1-row { display: grid; grid-template-columns: 1.35fr 1fr; gap: 8px; }
  .cover-side { border: 1px solid #e2e8f0; border-radius: 12px; padding: 11px 13px; background: #f8fafc; display: flex; flex-direction: column; gap: 6px; }
  .vip-mark { align-self: flex-start; padding: 3px 9px; border-radius: 999px; background: #0f172a; color: #34d399; font-size: 8pt; font-weight: 800; }
  .cover-line { font-size: 8.2pt; color: #64748b; }
  .key-metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 2px; }
  .key-metrics > div { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 9px; padding: 6px 8px; }
  .key-metrics span { display: block; font-size: 7.6pt; color: #64748b; font-weight: 700; }
  .key-metrics b { display: block; margin-top: 1px; font-size: 14pt; font-weight: 800; color: #0f172a; line-height: 1.15; }
  .key-metrics b small { font-size: 8.4pt; font-weight: 700; color: #64748b; margin-left: 1px; }
  .key-metrics b.sm { font-size: 9.6pt; line-height: 1.25; }
  .mini-legend { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; }
  .mini-legend > div { font-size: 8pt; color: #475569; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px 8px; }
  .mini-legend b { display: block; color: #0f172a; font-size: 8.6pt; }
  /* 나침반 */
  .compass-wrap { display: flex; align-items: center; gap: 14px; margin-top: 4px; }
  .compass-side { flex: 1; min-width: 0; }
  .compass-angle { font-size: 25pt; font-weight: 800; line-height: 1.05; color: #ffffff; }
  .dna-badge { display: inline-block; margin-top: 5px; padding: 3px 10px; border-radius: 999px; background: #10b981; color: #0f172a; font-size: 10pt; font-weight: 800; }
  .compass-tag { margin-top: 5px; font-size: 9pt; color: rgba(255,255,255,.82); }
  .compass-line { margin-top: 4px; font-size: 8.6pt; color: rgba(255,255,255,.72); line-height: 1.5; }
  .compass-line b { color: #ffffff; }
  /* DNA 해설 + 16유형 */
  .dna-detail .dna-title { margin-top: 3px; font-size: 14pt; font-weight: 800; color: #ffffff; }
  .dna-detail .angle-chip { display: inline-block; margin-left: 4px; padding: 1px 7px; border-radius: 999px; background: rgba(52,211,153,.2); color: #6ee7b7; font-size: 9pt; vertical-align: middle; }
  .dna-detail .dna-tag { margin: 3px 0 0; font-size: 9pt; color: rgba(255,255,255,.86); font-weight: 600; }
  .dna-detail .dna-strategy { margin: 4px 0 0; font-size: 8.7pt; line-height: 1.55; color: rgba(255,255,255,.8); }
  .dna-detail .dna-meta { margin-top: 5px; font-size: 8.3pt; color: rgba(255,255,255,.66); }
  .dna-detail .dna-meta b { color: #ffffff; }
  .dna-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
  .dna-cell { display: flex; align-items: center; gap: 4px; padding: 4px 6px; border: 1px solid #e2e8f0; border-radius: 7px; background: #f8fafc; font-size: 7.9pt; color: #475569; }
  .dna-cell .e { font-size: 9.5pt; line-height: 1; }
  .dna-cell .n { flex: 1; min-width: 0; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dna-cell .deg { font-size: 7pt; color: #94a3b8; font-weight: 700; }
  .dna-cell.cur { background: #0f172a; border-color: #10b981; color: #ffffff; }
  .dna-cell.cur .deg { color: #6ee7b7; }
  /* 표 */
  table.plan { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 8.9pt; break-inside: avoid; page-break-inside: avoid; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; }
  table.plan th { background: #0f172a; color: #ffffff; text-align: left; padding: 6px 9px; font-size: 8.3pt; font-weight: 700; }
  table.plan td { padding: 6px 9px; border-top: 1px solid #e2e8f0; vertical-align: top; }
  table.plan td.tag { width: 20%; font-weight: 800; color: #059669; white-space: nowrap; }
  table.plan td.chk { width: 17%; color: #475569; font-weight: 700; white-space: nowrap; }
  table.plan .muted { color: #64748b; font-weight: 400; }
  table.plan.canvas td.tag { white-space: normal; color: #0f172a; width: 30%; font-weight: 700; }
  table.plan.canvas th:nth-child(1) { width: 30%; }
  table.plan.canvas th:nth-child(2) { width: 34%; }
  table.plan.roadmap td.week { width: 13%; color: #ffffff; background: #0f172a; text-align: center; vertical-align: middle; }
  table.plan.roadmap th:nth-child(1) { width: 13%; }
  table.plan.roadmap th:nth-child(2) { width: 27%; }
  .sec-title { margin: 5px 0 0; font-size: 10.6pt; font-weight: 800; color: #0f172a; }
  .sec-title span { color: #059669; }
  /* 포인트 박스 */
  .point { border-radius: 12px; padding: 11px 14px; break-inside: avoid; page-break-inside: avoid; }
  .point h2 { margin: 0; font-size: 11pt; }
  .point p { margin: 4px 0 0; font-size: 9.5pt; color: #1e293b; }
  .point .kicker { font-size: 7.6pt; font-weight: 800; letter-spacing: .05em; margin-bottom: 1px; }
  .point.overview { background: #f8fafc; border: 1px solid #cbd5e1; }
  .point.overview .kicker { color: #475569; }
  .point.strength { background: #ecfdf5; border: 1px solid #6ee7b7; }
  .point.strength .kicker { color: #047857; }
  .point.weak { background: #fffbeb; border: 1px solid #fcd34d; }
  .point.weak .kicker { color: #b45309; }
  .point.solve { background: #eff6ff; border: 1px solid #93c5fd; }
  .point.solve .kicker { color: #1d4ed8; }
  .point.tip { background: #f0fdfa; border: 1px solid #99f6e4; }
  .point.tip .kicker { color: #0f766e; }
  .point.letter { background: #ffffff; border: 2px solid #10b981; }
  .point.letter .kicker { color: #059669; }
  .actions { margin: 6px 0 0; padding: 0; list-style: none; display: grid; gap: 4px; }
  .actions li { display: flex; gap: 7px; align-items: flex-start; padding: 5px 8px; border-radius: 7px; background: rgba(29,78,216,.07); font-size: 9pt; font-weight: 600; color: #0f172a; }
  .actions .n { flex: 0 0 auto; color: #1d4ed8; font-weight: 800; }
  .sig { margin-top: 6px; text-align: right; font-size: 9.6pt; font-weight: 800; color: #0f172a; }
  .letter-sign { margin-top: 9px; padding-top: 7px; border-top: 1px dashed #a7f3d0; display: flex; align-items: center; justify-content: flex-end; gap: 9px; }
  .sign-name { font-size: 13pt; font-weight: 800; color: #0f172a; letter-spacing: .1em; border-bottom: 2px solid #10b981; padding: 0 6px 1px; }
  .sign-role { font-size: 7.8pt; line-height: 1.45; color: #475569; text-align: right; }

  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .ch-name { margin-top: 3px; font-size: 13pt; font-weight: 800; color: #0f172a; }
  .ch-desc { margin: 4px 0 0; font-size: 8.8pt; line-height: 1.55; color: #475569; }

  /* 2쪽 요약 리포트 — 2쪽에 딱 맞도록 압축 */
  .variant-summary .sheet { gap: 4px; }
  .variant-summary .top { padding: 10px 14px 9px; }
  .variant-summary .top h1 { font-size: 16pt; }
  .variant-summary .top .sub { font-size: 7.6pt; }
  .variant-summary .customer { padding: 6px 10px; }
  .variant-summary .card { padding: 8px 11px; }
  .variant-summary .compass-wrap { gap: 10px; }
  .variant-summary .compass-wrap svg { width: 140px; height: 140px; }
  .variant-summary .compass-angle { font-size: 20pt; }
  .variant-summary .dna-badge { margin-top: 3px; padding: 2px 8px; font-size: 9pt; }
  .variant-summary .compass-tag { margin-top: 3px; font-size: 8.2pt; }
  .variant-summary .compass-line { margin-top: 2px; font-size: 7.9pt; }
  .variant-summary .compact-dna { padding: 6px 11px; }
  .variant-summary .compact-dna .label { font-size: 7.4pt; }
  .variant-summary .compact-dna .dna-strategy { margin-top: 2px; font-size: 8.1pt; line-height: 1.45; }
  .variant-summary table.plan { font-size: 8.3pt; }
  .variant-summary table.plan th { padding: 4px 8px; font-size: 7.8pt; }
  .variant-summary table.plan td { padding: 4px 8px; }
  .variant-summary table.plan.roadmap { margin-top: 2px; }
  .variant-summary table.plan.roadmap th { padding: 3px 8px; font-size: 7.4pt; }
  .variant-summary table.plan.roadmap td { padding: 3px 8px; font-size: 7.9pt; line-height: 1.4; }
  .variant-summary table.plan.roadmap td.week { font-size: 7.4pt; }
  .variant-summary .roadmap-title { margin: 1px 0 0; font-size: 9.6pt; }
  .variant-summary .point { padding: 6px 10px; }
  .variant-summary .point h2 { font-size: 9.8pt; }
  .variant-summary .point p { margin-top: 3px; font-size: 8.4pt; line-height: 1.42; }
  .variant-summary .point .kicker { font-size: 7pt; }
  .variant-summary .actions { margin-top: 4px; gap: 2px; }
  .variant-summary .actions li { padding: 3px 7px; font-size: 7.9pt; }
  .variant-summary .sig { margin-top: 4px; font-size: 8.8pt; }

  @media screen {
    body { background: #eef2f6; padding: 16px; }
    .sheet { background: #ffffff; padding: 16px; border-radius: 14px; box-shadow: 0 10px 30px rgba(15,23,42,.12); max-width: 196mm; margin: 0 auto 18px; }
  }
  @media print {
    body { background: #ffffff; }
    .sheet { padding: 0; max-width: none; box-shadow: none; border-radius: 0; }
  }
</style>
</head>
<body>
${pages.map((html) => `<div class="sheet">${html}</div>`).join("\n")}
</body>
</html>`;
}

/** 숨은 iframe 에 리포트를 써 넣고 브라우저 인쇄 창(→ PDF 저장)을 엽니다. */
export function printFeedbackReport(
  d: FeedbackReportPdfInput,
  variant: FeedbackReportVariant = "full",
): void {
  if (typeof document === "undefined") return;
  const html = buildFeedbackReportHtml(d, variant);
  const prev = document.getElementById("milchak-feedback-print-frame");
  if (prev) prev.remove();
  const frame = document.createElement("iframe");
  frame.id = "milchak-feedback-print-frame";
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("tabindex", "-1");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.style.visibility = "hidden";
  document.body.appendChild(frame);
  const doc = frame.contentWindow?.document;
  if (!doc) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  const go = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      // 인쇄 창을 못 열면 사용자가 다시 눌러 시도
    }
  };
  // 폰트·레이아웃이 그려진 뒤 인쇄합니다.
  setTimeout(go, 500);
}
