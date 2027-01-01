"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { readStores, storeIndex } from "@/lib/stores";
import { MEMORY_FIELDS } from "@/lib/storeMemory";
import {
  DEEP_INTAKE_TOTAL,
  ENERGY_COLS,
  ENERGY_ROWS,
  ETC,
  ETC_SELECT,
  Q02_INDUSTRIES,
  Q02_YEARS,
  Q04_STORES,
  Q05_CHANNELS,
  Q06_AGENCY,
  Q07_CONSULTING,
  Q08_AI,
  Q09_Q10_TIME,
  Q12_INQUIRY,
  Q13_REVIEWS,
  Q15_HESITATION,
  Q17_EXAMPLE,
  Q18_FIRST,
  Q19_ASK_LEAD,
  Q19_ASK_TAIL,
  Q19_FLYWHEEL_LINES,
  Q19_FLYWHEEL_NOTE,
  Q19_VALUE_BLOCKS,
  Q19_YES,
  Q20_FEATURE,
  Q21_CHANGE,
  Q22_SOURCE,
  deepIntakeAnsweredFlags,
  deepIntakeSummary,
  deepIntakeToMemoryPatch,
  emptyDeepIntake,
  readDeepIntake,
  submitDeepIntake,
  writeDeepIntake,
  type DeepIntake,
  type DeepIntakeSummary,
  type EnergyRowKey,
  type MemoryPatch,
  type SummaryRow,
} from "@/lib/deepIntake";

// 심층 질문지 PART 1~4 · 01~23 (2027-01-01 최종)
// - 한 페이지 스크롤 · 상단 진행률 N/23 · 입력하는 대로 매장별 자동 저장 · 다시 오면 자동 복원
// - PART 1~4 는 색으로 구분(라벤더 · 로즈 · 피치/앰버 · 민트/세이지)
// - 모든 객관식/체크박스에 '기타:' 직접 입력칸 · Q19 확정 문구 + 7단계 플라이휠 무한 루프
// - 제출하면 응답을 '내 가게 기억 카드'(lib/storeMemory)에 자동 매핑하고
//   「돈 · 시간 · 에너지」 진단 요약 카드를 보여 줍니다.

const GRAD_BRAND = "linear-gradient(100deg, #FF66B5 0%, #F2A6BE 52%, #E8B89A 100%)";
const INPUT_CLS =
  "h-11 w-full rounded-xl border border-white bg-white px-3 text-[13.5px] font-medium text-ink outline-none placeholder:text-ink/30 focus:border-[#B84572]";
const TEXTAREA_CLS =
  "w-full resize-none rounded-xl border border-white bg-white px-3 py-2.5 text-[13.5px] leading-normal font-medium text-ink outline-none placeholder:text-ink/30 focus:border-[#B84572]";
const LABEL_CLS = "text-[11px] leading-none font-bold text-[#7A6787]";

interface PartTheme {
  bg: string;
  border: string;
  point: string;
  soft: string;
}

/** PART 1~4 색 구분: 라벤더 · 로즈 · 피치/앰버 · 민트/세이지 */
const PART_THEMES: PartTheme[] = [
  { bg: "#F6F2FA", border: "#E2D6F7", point: "#7C4DFF", soft: "#EBE2FD" },
  { bg: "#FFF1F6", border: "#FAD0E1", point: "#E83D8E", soft: "#FFDCEB" },
  { bg: "#FFF6ED", border: "#FADDC0", point: "#D97706", soft: "#FFE8D2" },
  { bg: "#EEF8F4", border: "#C9E8DD", point: "#0D9488", soft: "#D6EFE6" },
];

function rowCls(on: boolean): string {
  return `flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-[13.5px] leading-snug font-semibold tracking-[-0.01em] transition ${
    on
      ? "border-[#B84572] bg-[#FDE9F1] text-[#8E2456]"
      : "border-line bg-white text-ink/80 hover:border-[#F2A6BE]"
  }`;
}

// ── 작은 입력 부품 ────────────────────────────────────────────────

function EtcInput({
  value,
  onChange,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  ariaLabel: string;
}) {
  return (
    <input
      type="text"
      value={value}
      maxLength={120}
      onChange={(e) => onChange(e.target.value)}
      placeholder="직접 입력해 주세요"
      aria-label={ariaLabel}
      className={`${INPUT_CLS} mt-1.5`}
    />
  );
}

function PickRow({
  type,
  name,
  label,
  checked,
  onPick,
  note,
}: {
  type: "radio" | "checkbox";
  name: string;
  label: string;
  checked: boolean;
  onPick: () => void;
  note?: string;
}) {
  return (
    <label className={rowCls(checked)}>
      <input
        type={type}
        name={name}
        value={label}
        checked={checked}
        onChange={onPick}
        className="h-4 w-4 shrink-0 accent-[#B84572]"
      />
      <span className="min-w-0 break-keep">{label}</span>
      {note && <span className="ml-auto shrink-0 text-[10.5px] font-medium text-ink/35">{note}</span>}
    </label>
  );
}

function RadioGroup({
  name,
  options,
  value,
  onPick,
  ariaLabel,
}: {
  name: string;
  options: string[];
  value: string;
  onPick: (v: string) => void;
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex flex-col gap-1.5">
      {options.map((o) => (
        <PickRow
          key={o}
          type="radio"
          name={name}
          label={o}
          checked={value === o}
          onPick={() => onPick(o)}
          note={o === ETC ? "직접 입력" : undefined}
        />
      ))}
    </div>
  );
}

function CheckGroup({
  name,
  options,
  values,
  onToggle,
  ariaLabel,
}: {
  name: string;
  options: string[];
  values: string[];
  onToggle: (v: string) => void;
  ariaLabel: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-col gap-1.5">
      {options.map((o) => (
        <PickRow
          key={o}
          type="checkbox"
          name={name}
          label={o}
          checked={values.includes(o)}
          onPick={() => onToggle(o)}
          note={o === ETC ? "직접 입력" : undefined}
        />
      ))}
    </div>
  );
}

function SelectRow({
  value,
  options,
  onChange,
  ariaLabel,
  placeholder = "골라 주세요",
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  ariaLabel: string;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full appearance-none rounded-xl border border-line bg-white pr-8 pl-3 text-[13.5px] font-medium text-ink outline-none focus:border-[#B84572]"
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[10px] text-[#7A6787]"
      >
        ▼
      </span>
    </div>
  );
}

function QBlock({
  no,
  title,
  hint,
  done,
  theme,
  children,
}: {
  no: string;
  title: string;
  hint?: string;
  done: boolean;
  theme: PartTheme;
  children: React.ReactNode;
}) {
  return (
    <section
      data-q={no}
      aria-label={`Q${no} ${title}`}
      className="border-t pt-4 first:border-t-0 first:pt-0"
      style={{ borderColor: theme.border }}
    >
      <div className="flex items-start gap-2">
        <span
          className="mt-0.5 inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-lg px-1.5 text-[11px] leading-none font-extrabold text-white tabular-nums"
          style={{ background: theme.point }}
        >
          {no}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[14.5px] leading-snug font-extrabold tracking-[-0.015em] text-ink break-keep">
            {title}
          </h3>
          {hint && (
            <p className="mt-0.5 text-[11.5px] leading-[1.45] text-[#6F6279] break-keep">{hint}</p>
          )}
        </div>
        {done && (
          <span
            aria-label="답함"
            className="mt-0.5 inline-flex h-5 items-center rounded-full px-2 text-[10.5px] leading-none font-bold"
            style={{ background: theme.soft, color: theme.point }}
          >
            ✓
          </span>
        )}
      </div>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function PartHead({
  n,
  title,
  range,
  desc,
  theme,
}: {
  n: number;
  title: string;
  range: string;
  desc?: string;
  theme: PartTheme;
}) {
  return (
    <header>
      <h2 className="text-[15.5px] leading-snug font-extrabold tracking-[-0.02em] text-ink break-keep">
        <span
          className="mr-1 inline-block rounded-lg px-1.5 py-0.5 align-middle text-[11px] leading-[1.25] font-extrabold text-white"
          style={{ background: theme.point }}
        >
          PART {n}.
        </span>{" "}
        {title}{" "}
        <span className="text-[12px] font-bold tabular-nums" style={{ color: theme.point }}>
          ({range})
        </span>
      </h2>
      {desc && (
        <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#5E5268] break-keep">{desc}</p>
      )}
    </header>
  );
}

// ── Q11 5행 × 4열 에너지 표 ───────────────────────────────────────

function EnergyTable({
  value,
  onPick,
  theme,
}: {
  value: Record<EnergyRowKey, string>;
  onPick: (row: EnergyRowKey, col: string) => void;
  theme: PartTheme;
}) {
  return (
    <div className="rounded-xl border border-line bg-white pt-1.5 pr-1 pb-1.5 pl-2.5">
      <table
        aria-label="Q11 에너지 소모 5행 4열 표"
        className="w-full table-fixed border-separate border-spacing-[3px]"
      >
        <colgroup>
          <col />
          {ENERGY_COLS.map((c) => (
            <col key={c} style={{ width: 46 }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col" aria-label="에너지 항목" className="text-left" />
            {ENERGY_COLS.map((c) => (
              <th
                key={c}
                scope="col"
                className="pb-0.5 text-center align-bottom text-[10.5px] leading-[1.18] font-bold break-keep text-[#7A6787]"
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ENERGY_ROWS.map((r) => (
            <tr key={r.key}>
              <th
                scope="row"
                className="pr-1 text-left align-middle text-[10.5px] leading-[1.3] font-bold break-keep text-ink"
              >
                {r.label}
              </th>
              {ENERGY_COLS.map((c) => {
                const on = value[r.key] === c;
                return (
                  <td key={c} className="p-0 align-middle">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`${r.label} ${c}`}
                      onClick={() => onPick(r.key, c)}
                      className={`flex h-10 w-full items-center justify-center rounded-lg border transition ${
                        on ? "text-white" : "border-line bg-[#FBF7F9]"
                      }`}
                      style={on ? { borderColor: theme.point, background: theme.point } : undefined}
                    >
                      {on ? (
                        <span aria-hidden className="text-[13px] leading-none font-extrabold">
                          ✓
                        </span>
                      ) : (
                        <span aria-hidden className="h-2 w-2 rounded-full bg-[#E7D6E0]" />
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Q19 가치 확인 카드 (확정 문구 원본 그대로) ──────────────────────

function Q19ValueCard() {
  return (
    <div
      data-q19-value
      className="mil-hero-grid relative overflow-hidden rounded-[20px] border border-[#E8B89A]/30 px-4 pt-5 pb-5 shadow-[0_18px_36px_-24px_rgba(36,18,54,0.7)]"
    >
      <p
        data-q19-block="0"
        className="flex flex-col gap-0.5 text-[15px] leading-[1.55] font-semibold tracking-[-0.015em] text-white/80"
      >
        {Q19_VALUE_BLOCKS[0].map((line) => (
          <span key={line} data-q19-line className="block break-keep">
            {line}
          </span>
        ))}
      </p>
      <p data-q19-block="1" className="mt-4 flex flex-col gap-0.5">
        <span
          data-q19-line
          className="block text-[19px] leading-[1.4] font-extrabold tracking-[-0.02em] text-[#F8C6D6]"
        >
          {Q19_VALUE_BLOCKS[1][0]}
        </span>
        <span
          data-q19-line
          className="block text-[14.5px] leading-[1.5] font-semibold tracking-[-0.015em] text-white/90 break-keep"
        >
          {Q19_VALUE_BLOCKS[1][1]}
        </span>
      </p>
      <p data-q19-block="2" className="mt-4 flex flex-col gap-0.5">
        <span
          data-q19-line
          className="block text-[17px] leading-[1.4] font-extrabold tracking-[-0.02em] text-white"
        >
          {Q19_VALUE_BLOCKS[2][0]}
        </span>
        <span
          data-q19-line
          className="mil-text-rosegold block text-[19px] leading-[1.42] font-extrabold tracking-[-0.025em] break-keep"
        >
          {Q19_VALUE_BLOCKS[2][1]}
        </span>
      </p>
    </div>
  );
}

/** 7단계 플라이휠 무한 루프 시각 카드 (①~⑦ 한 줄에 하나씩) */
function FlywheelCard() {
  const steps = Q19_FLYWHEEL_LINES.length;
  return (
    <div
      data-flywheel
      aria-label="7단계 플라이휠 무한 루프"
      className="mt-3 rounded-[20px] border border-[#F2DFE8] p-4"
      style={{
        background: "linear-gradient(160deg, #FFF7FA 0%, #FDF1F5 55%, #FBF4EE 100%)",
      }}
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 items-center rounded-full bg-[#241236] px-2.5 text-[10.5px] leading-none font-extrabold text-[#FFE1EC]">
          무한 루프 ↻
        </span>
        <span className="text-[12.5px] leading-none font-extrabold tracking-[-0.015em] text-ink">
          {steps}단계 플라이휠
        </span>
      </div>

      <div className="relative mx-auto mt-2.5 h-[156px] w-[156px]">
        <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id="fw-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FF66B5" />
              <stop offset="52%" stopColor="#F2A6BE" />
              <stop offset="100%" stopColor="#E8B89A" />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="45" fill="none" stroke="#F7E6EE" strokeWidth="7" />
          <circle
            cx="60"
            cy="60"
            r="45"
            fill="none"
            stroke="url(#fw-ring)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray="236 47"
            transform="rotate(-90 60 60)"
          />
          <path d="M86.8 23.5 L78.6 23.9 L83.1 16.1 Z" fill="#E8B89A" />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[26px] leading-none font-extrabold text-[#B42A6C]">↻</span>
          <span className="mt-0.5 text-[10.5px] leading-none font-bold text-[#7A6787]">매주 반복</span>
        </div>
        {["①", "②", "③", "④", "⑤", "⑥", "⑦"].slice(0, steps).map((n, i) => {
          const rad = ((-90 + i * (360 / steps)) * Math.PI) / 180;
          const left = 50 + 37.5 * Math.cos(rad);
          const top = 50 + 37.5 * Math.sin(rad);
          return (
            <span
              key={n}
              aria-hidden
              className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[12px] leading-none font-extrabold text-[#B42A6C] shadow-[0_2px_6px_-2px_rgba(36,18,54,0.3)]"
              style={{ left: `${left}%`, top: `${top}%` }}
            >
              {n}
            </span>
          );
        })}
      </div>

      <ol className="mt-3 flex flex-col gap-1.5 text-[12.5px] leading-[1.5] font-semibold tracking-[-0.01em] text-ink break-keep">
        {Q19_FLYWHEEL_LINES.map((line) => (
          <li key={line} data-flywheel-line>
            {line}
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[12px] leading-[1.5] font-medium text-[#7A6787] break-keep italic">
        {Q19_FLYWHEEL_NOTE}
      </p>
    </div>
  );
}

// ── 「돈 · 시간 · 에너지」 진단 요약 ────────────────────────────────

function SummaryBlock({
  icon,
  title,
  unit,
  rows,
  empty,
}: {
  icon: string;
  title: string;
  unit: string;
  rows: SummaryRow[];
  empty: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] leading-none font-extrabold text-ink">
          <span aria-hidden className="mr-1">
            {icon}
          </span>
          {title}
        </span>
        <span className="text-[10.5px] leading-none font-bold text-[#9A85A6]">{unit}</span>
      </div>
      {rows.length === 0 ? (
        <p className="mt-1.5 text-[12px] text-ink/40">{empty}</p>
      ) : (
        <ul className="mt-1.5 flex flex-col gap-1">
          {rows.map((r) => (
            <li
              key={r.label}
              className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[12.5px] leading-snug"
            >
              <span className="min-w-0 text-[#7A6787]">{r.label}</span>
              <span className="shrink-0 text-right font-bold text-ink">{r.value}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SummaryScreen({
  s,
  patch,
  storeName,
  onEdit,
}: {
  s: DeepIntakeSummary;
  patch: MemoryPatch;
  storeName: string;
  onEdit: () => void;
}) {
  const mapped = MEMORY_FIELDS.filter((f) => !!patch[f.key]);
  const hardRows = s.hardest.length > 0 ? s.hardest : s.energy;
  const extras = [
    { label: "돌아온다면 먼저 하고 싶은 일", value: s.firstThing },
    { label: "3개월 안에 이루고 싶은 목표", value: s.goal3m },
    { label: "가장 기대되는 기능", value: s.features },
    { label: "가장 기대하는 변화", value: s.changes },
    { label: "써 보고 싶은 마음", value: s.willUse },
  ].filter((x) => !!x.value);
  return (
    <div className="flex flex-col gap-3 pt-2">
      <header className="px-0.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDE9F1] px-2.5 py-1 text-[11px] leading-none font-bold text-[#A82A66]">
          ✓ 심층 질문지 제출 완료 · {storeName}
        </span>
        <h1 className="mt-2 text-[24px] leading-snug font-extrabold tracking-tight">
          돈 · 시간 · 에너지 진단 요약
        </h1>
        <p className="mt-1 text-[13px] leading-[1.6] text-ink/60 break-keep">
          대표님이 고른 답만 그대로 모았어요. 고르지 않은 수치는 지어내지 않았습니다. (
          {s.answered}/{DEEP_INTAKE_TOTAL}문항 답변)
        </p>
      </header>

      <section
        aria-label="돈 · 시간 · 에너지 진단 요약"
        className="mil-card flex flex-col gap-2.5 p-4"
      >
        <h2 className="text-[15.5px] leading-snug font-extrabold tracking-[-0.02em] text-ink">
          지금 쓰고 있는 돈 · 시간 · 에너지
        </h2>
        <SummaryBlock
          icon="💸"
          title="돈"
          unit="한 달 · 총액"
          rows={s.money}
          empty="아직 답하지 않았어요."
        />
        <SummaryBlock
          icon="⏱️"
          title="시간"
          unit="1주일"
          rows={s.time}
          empty="아직 답하지 않았어요."
        />
        <SummaryBlock
          icon="🔋"
          title="에너지"
          unit={s.hardest.length > 0 ? "힘든 줄" : "5줄 점검"}
          rows={hardRows}
          empty="아직 답하지 않았어요."
        />
        {extras.length > 0 && (
          <dl className="mt-0.5 flex flex-col gap-2 rounded-xl bg-[#FBF7F9] px-3 py-2.5">
            {extras.map((x) => (
              <div key={x.label} className="flex flex-col gap-0.5">
                <dt className="text-[11.5px] leading-none font-bold text-[#9A85A6]">{x.label}</dt>
                <dd className="text-[12.5px] leading-snug font-bold break-keep text-ink">
                  {x.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section
        aria-label="내 가게 기억 카드에 반영한 내용"
        className="mil-card flex flex-col gap-2 p-4"
      >
        <h2 className="text-[15.5px] leading-snug font-extrabold tracking-[-0.02em] text-ink">
          🧠 내 가게 기억 카드에 반영했어요
        </h2>
        <p className="text-[12px] leading-[1.5] text-[#7A6787] break-keep">
          고른 답이 {storeName} 기억 카드 {mapped.length}칸에 들어갔어요. 전에 적어 둔 한 줄 기록은
          그대로 남아 있어요.
        </p>
        {mapped.length > 0 ? (
          <dl className="mt-1 grid grid-cols-2 gap-1.5">
            {mapped.map((f) => (
              <div key={f.key} className="min-w-0 rounded-xl bg-[#FBF7F9] px-2.5 py-2">
                <dt className="text-[10.5px] leading-none font-bold text-[#9A85A6]">{f.label}</dt>
                <dd className="mt-1 text-[12px] leading-snug font-semibold break-keep text-ink">
                  {String(patch[f.key] ?? "")}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-1 text-[12px] text-ink/40">반영할 답이 아직 없어요.</p>
        )}
      </section>

      <div className="flex flex-col gap-2">
        <Link
          href="/home"
          className="flex h-14 w-full items-center justify-center gap-1.5 rounded-2xl px-4 text-[16px] font-extrabold tracking-[-0.02em] whitespace-nowrap text-[#2B0A1B] shadow-[0_12px_24px_-10px_rgba(255,102,181,0.55),inset_0_1px_0_rgba(255,255,255,0.45)] transition active:scale-[0.99]"
          style={{ background: GRAD_BRAND }}
        >
          오늘 할 1가지 바로 만들기 <span aria-hidden>→</span>
        </Link>
        <Link
          href="/photo"
          className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl border border-line bg-white px-4 text-[14.5px] font-bold tracking-[-0.02em] whitespace-nowrap text-ink transition hover:border-[#F2A6BE] active:scale-[0.99]"
        >
          사진 → 5대 채널 만들기 <span aria-hidden>→</span>
        </Link>
        <button
          type="button"
          onClick={onEdit}
          className="mx-auto inline-flex h-11 items-center px-3 text-[12.5px] font-bold text-mint-strong underline underline-offset-2"
        >
          답 수정하기
        </button>
      </div>
    </div>
  );
}

// ── 화면 본체 ────────────────────────────────────────────────────

export default function DeepIntakeView() {
  const [answers, setAnswers] = useState<DeepIntake>(emptyDeepIntake);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<"form" | "summary">("form");
  const [storeName, setStoreName] = useState("1호점");
  const [storeId, setStoreId] = useState("store-1");
  const [patch, setPatch] = useState<MemoryPatch>({});

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (!alive) return;
      const st = readStores();
      const idx = storeIndex(st, st.activeStoreId);
      const a = readDeepIntake(st.activeStoreId);
      setStoreName(st.stores[idx]?.name ?? "1호점");
      setStoreId(st.activeStoreId);
      setAnswers(a);
      setPatch(deepIntakeToMemoryPatch(a));
      setView(a.submittedAt ? "summary" : "form");
      setReady(true);
    };
    Promise.resolve().then(load);
    const onStore = () => load();
    window.addEventListener("milchak:store-changed", onStore);
    return () => {
      alive = false;
      window.removeEventListener("milchak:store-changed", onStore);
    };
  }, []);

  // 입력하는 대로 이 기기에 자동 저장 (새로고침해도 그대로 복원)
  useEffect(() => {
    if (!ready || view !== "form") return;
    writeDeepIntake(answers, storeId);
  }, [answers, ready, view, storeId]);

  const flags = useMemo(() => deepIntakeAnsweredFlags(answers), [answers]);
  const answered = flags.filter(Boolean).length;
  const summary = useMemo(() => deepIntakeSummary(answers), [answers]);

  function set<K extends keyof DeepIntake>(key: K, value: DeepIntake[K]) {
    setAnswers((prev) => ({ ...prev, [key]: value }));
  }

  function toggle(key: keyof DeepIntake, option: string) {
    setAnswers((prev) => {
      const cur = (prev[key] as string[]) ?? [];
      const next = cur.includes(option) ? cur.filter((o) => o !== option) : [...cur, option];
      return { ...prev, [key]: next };
    });
  }

  function pickEnergy(row: EnergyRowKey, col: string) {
    setAnswers((prev) => ({
      ...prev,
      q11Energy: { ...prev.q11Energy, [row]: prev.q11Energy[row] === col ? "" : col },
    }));
  }

  function handleSubmit() {
    if (answered === 0) return;
    const res = submitDeepIntake(answers, storeId);
    setAnswers(res.intake);
    setPatch(res.patch);
    setView("summary");
    try {
      window.scrollTo({ top: 0 });
    } catch {
      // ignore
    }
  }

  if (!ready) {
    return <p className="pt-10 text-center text-[13px] text-ink/50">불러오는 중…</p>;
  }

  if (view === "summary") {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <SummaryScreen
          s={summary}
          patch={patch}
          storeName={storeName}
          onEdit={() => setView("form")}
        />
      </div>
    );
  }

  const T1 = PART_THEMES[0];
  const T2 = PART_THEMES[1];
  const T3 = PART_THEMES[2];
  const T4 = PART_THEMES[3];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 pt-0 pb-12">
      {/* 상단 진행률 바 (N/23) */}
      <div className="sticky top-0 z-30 -mx-5 border-b border-[#F1E3EA] bg-[#faf6f4]/95 px-5 pt-2.5 pb-2.5 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] leading-none font-bold text-[#7A6787]">
            답한 문항{" "}
            <b data-deep-progress className="text-[13px] font-extrabold text-ink tabular-nums">
              {answered}/{DEEP_INTAKE_TOTAL}
            </b>
          </span>
          <span className="text-[11px] leading-none font-bold text-[#B42A6C]">
            {answered === DEEP_INTAKE_TOTAL ? "23문항 모두 답했어요" : "약 3분 · 한 페이지 스크롤"}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="심층 질문지 답변 진행률"
          aria-valuemin={0}
          aria-valuemax={DEEP_INTAKE_TOTAL}
          aria-valuenow={answered}
          className="mt-2 h-2 overflow-hidden rounded-full bg-[#F4E8EE]"
        >
          <span
            className="block h-2 rounded-full transition-[width] duration-200"
            style={{
              width: `${Math.round((answered / DEEP_INTAKE_TOTAL) * 100)}%`,
              minWidth: answered > 0 ? 8 : 0,
              background: GRAD_BRAND,
            }}
          />
        </div>
      </div>

      <header className="px-0.5 pt-2">
        <p className="text-[12px] leading-none font-bold text-mint-strong">
          심층 질문지 · PART 1~4 · 23문항
        </p>
        <h1 className="mt-1 text-[25px] leading-snug font-extrabold tracking-tight">
          내 가게 심층 질문지
        </h1>
        <p className="mt-1.5 text-[13px] leading-[1.6] text-ink/60 break-keep">
          대표님 가게를 깊이 기억하기 위한 23문항이에요. 답하는 대로 이 기기에 자동 저장되고,
          제출하면 <b className="font-bold text-ink/85">내 가게 기억 카드</b>가 저절로 채워집니다.
        </p>
      </header>

      {/* ── PART 1. 우리 가게 기본 정보 (01~05) · 소프트 라벤더/플럼 ── */}
      <section
        aria-label="PART 1. 우리 가게 기본 정보 (01~05)"
        data-part="1"
        className="flex flex-col gap-5 rounded-[22px] border p-4 shadow-[0_10px_28px_-22px_rgba(36,18,54,0.35)]"
        style={{ background: T1.bg, borderColor: T1.border }}
      >
        <PartHead n={1} title="우리 가게 기본 정보" range="01~05" theme={T1} />

        <QBlock no="01" title="상호명 / 대표자명" hint="예: 드리밍모먼트 / 박미희" done={flags[0]} theme={T1}>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex min-w-0 flex-col gap-1">
              <span className={LABEL_CLS}>상호명</span>
              <input
                type="text"
                value={answers.q01Brand}
                maxLength={60}
                onChange={(e) => set("q01Brand", e.target.value)}
                placeholder="예: 드리밍모먼트"
                aria-label="01 상호명"
                className={INPUT_CLS}
              />
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className={LABEL_CLS}>대표자명</span>
              <input
                type="text"
                value={answers.q01Owner}
                maxLength={40}
                onChange={(e) => set("q01Owner", e.target.value)}
                placeholder="예: 박미희"
                aria-label="01 대표자명"
                className={INPUT_CLS}
              />
            </label>
          </div>
        </QBlock>

        <QBlock
          no="02"
          title="업종 · 지역 · 운영 연차"
          hint="업종과 연차는 드롭다운, 지역은 동네까지 적어 주세요."
          done={flags[1]}
          theme={T1}
        >
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-1">
              <span className={LABEL_CLS}>업종</span>
              <SelectRow
                ariaLabel="02 업종"
                value={answers.q02Industry}
                options={Q02_INDUSTRIES}
                onChange={(v) => set("q02Industry", v)}
              />
              {answers.q02Industry === ETC_SELECT && (
                <EtcInput
                  ariaLabel="02 업종 기타 직접 입력"
                  value={answers.q02IndustryEtc}
                  onChange={(v) => set("q02IndustryEtc", v)}
                />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <span className={LABEL_CLS}>지역</span>
              <input
                type="text"
                value={answers.q02Area}
                maxLength={60}
                onChange={(e) => set("q02Area", e.target.value)}
                placeholder="예: 구미 신평동"
                aria-label="02 지역"
                className={INPUT_CLS}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className={LABEL_CLS}>운영 연차</span>
              <SelectRow
                ariaLabel="02 운영 연차"
                value={answers.q02Years}
                options={Q02_YEARS}
                onChange={(v) => set("q02Years", v)}
              />
              {answers.q02Years === ETC_SELECT && (
                <EtcInput
                  ariaLabel="02 운영 연차 기타 직접 입력"
                  value={answers.q02YearsEtc}
                  onChange={(v) => set("q02YearsEtc", v)}
                />
              )}
            </div>
          </div>
        </QBlock>

        <QBlock
          no="03"
          title="대표 상품·서비스와 평균 가격대"
          hint="1줄이면 충분해요."
          done={flags[2]}
          theme={T1}
        >
          <input
            type="text"
            value={answers.q03Products}
            maxLength={120}
            onChange={(e) => set("q03Products", e.target.value)}
            placeholder="예) 딸기 라떼 5,500원 · 크루아상 3,800원"
            aria-label="03 대표 상품·서비스와 평균 가격대"
            className={INPUT_CLS}
          />
        </QBlock>

        <QBlock no="04" title="매장 수" done={flags[3]} theme={T1}>
          <RadioGroup
            name="q04Stores"
            ariaLabel="04 매장 수"
            options={Q04_STORES}
            value={answers.q04Stores}
            onPick={(v) => set("q04Stores", v)}
          />
          {answers.q04Stores === ETC && (
            <EtcInput
              ariaLabel="04 매장 수 기타 직접 입력"
              value={answers.q04StoresEtc}
              onChange={(v) => set("q04StoresEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="05"
          title="지금 운영 중인 채널"
          hint="여러 개 고를 수 있어요."
          done={flags[4]}
          theme={T1}
        >
          <CheckGroup
            name="q05Channels"
            ariaLabel="05 지금 운영 중인 채널"
            options={Q05_CHANNELS}
            values={answers.q05Channels}
            onToggle={(v) => toggle("q05Channels", v)}
          />
          {answers.q05Channels.includes(ETC) && (
            <EtcInput
              ariaLabel="05 운영 채널 기타 직접 입력"
              value={answers.q05ChannelsEtc}
              onChange={(v) => set("q05ChannelsEtc", v)}
            />
          )}
        </QBlock>
      </section>

      {/* ── PART 2. 현재 쓰는 돈 · 시간 · 에너지 점검 (06~12) · 소프트 로즈 ── */}
      <section
        aria-label="PART 2. 현재 쓰는 돈 · 시간 · 에너지 점검 (06~12)"
        data-part="2"
        className="flex flex-col gap-5 rounded-[22px] border p-4 shadow-[0_10px_28px_-22px_rgba(36,18,54,0.35)]"
        style={{ background: T2.bg, borderColor: T2.border }}
      >
        <PartHead n={2} title="현재 쓰는 돈 · 시간 · 에너지 점검" range="06~12" theme={T2} />

        <QBlock
          no="06"
          title="마케팅 대행비 (월)"
          hint="한 달에 쓰거나 써 보신 금액이에요. 없으면 '없음(0원)'을 골라 주세요."
          done={flags[5]}
          theme={T2}
        >
          <SelectRow
            ariaLabel="06 마케팅 대행비 월"
            value={answers.q06Agency}
            options={Q06_AGENCY}
            onChange={(v) => set("q06Agency", v)}
          />
          {answers.q06Agency === ETC_SELECT && (
            <EtcInput
              ariaLabel="06 마케팅 대행비 기타 직접 입력"
              value={answers.q06AgencyEtc}
              onChange={(v) => set("q06AgencyEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="07"
          title="컨설팅 · 마케팅 교육비 (총액)"
          hint="지금까지 받아 본 컨설팅 · 강의 · 교육의 총액이에요."
          done={flags[6]}
          theme={T2}
        >
          <SelectRow
            ariaLabel="07 컨설팅 마케팅 교육비 총액"
            value={answers.q07Consulting}
            options={Q07_CONSULTING}
            onChange={(v) => set("q07Consulting", v)}
          />
          {answers.q07Consulting === ETC_SELECT && (
            <EtcInput
              ariaLabel="07 컨설팅 교육비 기타 직접 입력"
              value={answers.q07ConsultingEtc}
              onChange={(v) => set("q07ConsultingEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="08"
          title="AI 유료 결제 비용 (월)"
          hint="챗GPT · 클로드 등 한 달 결제액이에요."
          done={flags[7]}
          theme={T2}
        >
          <SelectRow
            ariaLabel="08 AI 유료 결제 비용 월"
            value={answers.q08Ai}
            options={Q08_AI}
            onChange={(v) => set("q08Ai", v)}
          />
          {answers.q08Ai === ETC_SELECT && (
            <EtcInput
              ariaLabel="08 AI 결제 비용 기타 직접 입력"
              value={answers.q08AiEtc}
              onChange={(v) => set("q08AiEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="09"
          title={'기획·고민 시간 (주간: "오늘 뭘 올릴지")'}
          hint="지난 1주일 동안 '오늘 뭘 올릴지' 고민한 시간이에요."
          done={flags[8]}
          theme={T2}
        >
          <RadioGroup
            name="q09PlanTime"
            ariaLabel="09 기획 고민 시간 주간"
            options={Q09_Q10_TIME}
            value={answers.q09PlanTime}
            onPick={(v) => set("q09PlanTime", v)}
          />
          {answers.q09PlanTime === ETC && (
            <EtcInput
              ariaLabel="09 기획 고민 시간 기타 직접 입력"
              value={answers.q09PlanTimeEtc}
              onChange={(v) => set("q09PlanTimeEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="10"
          title="콘텐츠 제작 시간 (주간: 글·사진·카드뉴스·릴스)"
          hint="지난 1주일 동안 글·사진·카드뉴스·릴스를 만든 시간이에요."
          done={flags[9]}
          theme={T2}
        >
          <RadioGroup
            name="q10MakeTime"
            ariaLabel="10 콘텐츠 제작 시간 주간"
            options={Q09_Q10_TIME}
            value={answers.q10MakeTime}
            onPick={(v) => set("q10MakeTime", v)}
          />
          {answers.q10MakeTime === ETC && (
            <EtcInput
              ariaLabel="10 콘텐츠 제작 시간 기타 직접 입력"
              value={answers.q10MakeTimeEtc}
              onChange={(v) => set("q10MakeTimeEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="11"
          title="지금 가장 에너지가 많이 빠지는 것"
          hint="5줄 각각에서 가장 가까운 칸을 하나씩 골라 주세요."
          done={flags[10]}
          theme={T2}
        >
          <EnergyTable value={answers.q11Energy} onPick={pickEnergy} theme={T2} />
        </QBlock>

        <QBlock
          no="12"
          title="지난 1개월 SNS·플레이스에서 실제 문의/방문 경험"
          hint="지난 1개월 기준이에요."
          done={flags[11]}
          theme={T2}
        >
          <RadioGroup
            name="q12Inquiry"
            ariaLabel="12 지난 1개월 문의 방문 경험"
            options={Q12_INQUIRY}
            value={answers.q12Inquiry}
            onPick={(v) => set("q12Inquiry", v)}
          />
          {answers.q12Inquiry === ETC && (
            <EtcInput
              ariaLabel="12 문의 방문 경험 기타 직접 입력"
              value={answers.q12InquiryEtc}
              onChange={(v) => set("q12InquiryEtc", v)}
            />
          )}
        </QBlock>
      </section>

      {/* ── PART 3. 내 가게 진짜 강점 재료 (13~17) · 소프트 피치/앰버 ── */}
      <section
        aria-label="PART 3. 내 가게 진짜 강점 재료 (13~17)"
        data-part="3"
        className="flex flex-col gap-5 rounded-[22px] border p-4 shadow-[0_10px_28px_-22px_rgba(36,18,54,0.35)]"
        style={{ background: T3.bg, borderColor: T3.border }}
      >
        <PartHead n={3} title="내 가게 진짜 강점 재료" range="13~17" theme={T3} />

        <QBlock
          no="13"
          title="실제 후기 수"
          hint="네이버 · 인스타 · 카카오 등 지금 받은 후기 개수예요."
          done={flags[12]}
          theme={T3}
        >
          <SelectRow
            ariaLabel="13 실제 후기 수"
            value={answers.q13Reviews}
            options={Q13_REVIEWS}
            onChange={(v) => set("q13Reviews", v)}
          />
          {answers.q13Reviews === ETC_SELECT && (
            <EtcInput
              ariaLabel="13 실제 후기 수 기타 직접 입력"
              value={answers.q13ReviewsEtc}
              onChange={(v) => set("q13ReviewsEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="14"
          title="단골 손님이 가장 자주 해 주는 칭찬 1~2줄"
          hint="복붙 OK. 들은 그대로 적어 주세요."
          done={flags[13]}
          theme={T3}
        >
          <textarea
            value={answers.q14Praise}
            rows={2}
            maxLength={200}
            onChange={(e) => set("q14Praise", e.target.value)}
            placeholder={'예) "딸기가 진짜 많이 들어 있어요. 다른 데선 안 이래요."'}
            aria-label="14 단골 손님이 가장 자주 해 주는 칭찬"
            className={TEXTAREA_CLS}
          />
        </QBlock>

        <QBlock
          no="15"
          title="손님이 사기 전 제일 망설이는 이유"
          hint="여러 개 고를 수 있어요."
          done={flags[14]}
          theme={T3}
        >
          <CheckGroup
            name="q15Hesitation"
            ariaLabel="15 손님이 망설이는 이유"
            options={Q15_HESITATION}
            values={answers.q15Hesitation}
            onToggle={(v) => toggle("q15Hesitation", v)}
          />
          {answers.q15Hesitation.includes(ETC) && (
            <EtcInput
              ariaLabel="15 망설이는 이유 기타 직접 입력"
              value={answers.q15HesitationEtc}
              onChange={(v) => set("q15HesitationEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="16"
          title="주로 어떤 손님이 오시나요?"
          hint="타깃 1줄. 예) 출근길 직장인 · 초등학생 자매 손님"
          done={flags[15]}
          theme={T3}
        >
          <input
            type="text"
            value={answers.q16Target}
            maxLength={120}
            onChange={(e) => set("q16Target", e.target.value)}
            placeholder="예) 출근길 직장인 · 초등학생 자매 손님"
            aria-label="16 주로 어떤 손님이 오시나요"
            className={INPUT_CLS}
          />
        </QBlock>

        <QBlock
          no="17"
          title="앞으로 3개월 안에 꼭 이루고 싶은 목표"
          hint={Q17_EXAMPLE}
          done={flags[16]}
          theme={T3}
        >
          <textarea
            value={answers.q17Goal}
            rows={2}
            maxLength={300}
            onChange={(e) => set("q17Goal", e.target.value)}
            placeholder="3개월 안에 꼭 이루고 싶은 목표를 자유롭게 적어 주세요"
            aria-label="17 앞으로 3개월 안에 꼭 이루고 싶은 목표"
            className={TEXTAREA_CLS}
          />
        </QBlock>
      </section>

      {/* ── PART 4. 여유가 생기면 · 의향 확인 (18~23) · 소프트 민트/세이지 ── */}
      <section
        aria-label="PART 4. 여유가 생기면 · 의향 확인 (18~23)"
        data-part="4"
        className="flex flex-col gap-5 rounded-[22px] border p-4 shadow-[0_10px_28px_-22px_rgba(36,18,54,0.35)]"
        style={{ background: T4.bg, borderColor: T4.border }}
      >
        <PartHead
          n={4}
          title="여유가 생기면 · 의향 확인"
          range="18~23"
          desc="마지막으로, 돈 · 시간 · 에너지에 여유가 생기면 어떻게 쓰고 싶으신지 여쭙습니다."
          theme={T4}
        />

        <QBlock
          no="18"
          title="그 돈 · 시간 · 에너지가 돌아온다면, 가장 먼저 하고 싶은 일은?"
          done={flags[17]}
          theme={T4}
        >
          <RadioGroup
            name="q18First"
            ariaLabel="18 되찾는다면 가장 먼저 하고 싶은 일"
            options={Q18_FIRST}
            value={answers.q18First}
            onPick={(v) => set("q18First", v)}
          />
          {answers.q18First === ETC && (
            <EtcInput
              ariaLabel="18 먼저 하고 싶은 일 기타 직접 입력"
              value={answers.q18FirstEtc}
              onChange={(v) => set("q18FirstEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="19"
          title="가치 확인 문항"
          hint="아래 문장을 읽고, 지금 마음에 가장 가까운 것을 골라 주세요."
          done={flags[18]}
          theme={T4}
        >
          <Q19ValueCard />
          <FlywheelCard />
          <p className="mt-3.5 text-[14px] leading-[1.55] font-semibold tracking-[-0.015em] break-keep text-ink">
            <b className="font-extrabold text-[#8E2456]">{Q19_ASK_LEAD}</b>
            {Q19_ASK_TAIL}
          </p>
          <div className="mt-2.5">
            <RadioGroup
              name="q19Yes"
              ariaLabel="19 가치 확인 의향"
              options={Q19_YES}
              value={answers.q19Yes}
              onPick={(v) => set("q19Yes", v)}
            />
            {answers.q19Yes === ETC && (
              <EtcInput
                ariaLabel="19 가치 확인 기타 직접 입력"
                value={answers.q19YesEtc}
                onChange={(v) => set("q19YesEtc", v)}
              />
            )}
          </div>
        </QBlock>

        <QBlock
          no="20"
          title="가장 기대되는 기능"
          hint="복수 선택 가능 · 여러 개 고를 수 있어요."
          done={flags[19]}
          theme={T4}
        >
          <CheckGroup
            name="q20Feature"
            ariaLabel="20 가장 기대되는 기능"
            options={Q20_FEATURE}
            values={answers.q20Feature}
            onToggle={(v) => toggle("q20Feature", v)}
          />
          {answers.q20Feature.includes(ETC) && (
            <EtcInput
              ariaLabel="20 기대 기능 기타 직접 입력"
              value={answers.q20FeatureEtc}
              onChange={(v) => set("q20FeatureEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="21"
          title="밀착마케터를 이용하며 가장 기대하는 변화는?"
          hint="복수 선택 가능 · 여러 개 고를 수 있어요."
          done={flags[20]}
          theme={T4}
        >
          <CheckGroup
            name="q21Change"
            ariaLabel="21 가장 기대하는 변화"
            options={Q21_CHANGE}
            values={answers.q21Change}
            onToggle={(v) => toggle("q21Change", v)}
          />
          {answers.q21Change.includes(ETC) && (
            <EtcInput
              ariaLabel="21 기대하는 변화 기타 직접 입력"
              value={answers.q21ChangeEtc}
              onChange={(v) => set("q21ChangeEtc", v)}
            />
          )}
        </QBlock>

        <QBlock no="22" title="어디서 알게 되셨나요?" hint="여러 개 고를 수 있어요." done={flags[21]} theme={T4}>
          <CheckGroup
            name="q22Source"
            ariaLabel="22 알게 되신 경로"
            options={Q22_SOURCE}
            values={answers.q22Source}
            onToggle={(v) => toggle("q22Source", v)}
          />
          {answers.q22Source.includes(ETC) && (
            <EtcInput
              ariaLabel="22 알게 되신 경로 기타 직접 입력"
              value={answers.q22SourceEtc}
              onChange={(v) => set("q22SourceEtc", v)}
            />
          )}
        </QBlock>

        <QBlock
          no="23"
          title="기타 하고 싶은 말"
          hint="자유 1줄. 선택이에요."
          done={flags[22]}
          theme={T4}
        >
          <input
            type="text"
            value={answers.q23Words}
            maxLength={200}
            onChange={(e) => set("q23Words", e.target.value)}
            placeholder="예) 이것도 궁금해요, 이런 것도 되나요?"
            aria-label="23 기타 하고 싶은 말"
            className={INPUT_CLS}
          />
        </QBlock>
      </section>

      {/* ── 제출 ── */}
      <div className="flex flex-col gap-2 rounded-2xl border border-[#F2DFE8] bg-white p-4">
        <p className="text-center text-[12px] leading-[1.5] text-[#7A6787] break-keep">
          {answered === 0
            ? "한 문항만 답해도 저장할 수 있어요."
            : `${answered}/${DEEP_INTAKE_TOTAL}문항에 답했어요. 비워 둔 문항은 나중에 채워도 돼요.`}
        </p>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={answered === 0}
          className="flex h-14 w-full items-center justify-center gap-1.5 rounded-2xl px-3 text-[15.5px] font-extrabold tracking-[-0.02em] whitespace-nowrap text-[#2B0A1B] shadow-[0_12px_24px_-10px_rgba(255,102,181,0.55),inset_0_1px_0_rgba(255,255,255,0.45)] transition active:scale-[0.99] disabled:opacity-40"
          style={{ background: GRAD_BRAND }}
        >
          제출하고 내 가게 기억 카드 완성하기 <span aria-hidden>→</span>
        </button>
        <p className="text-center text-[11.5px] leading-[1.5] text-ink/45 break-keep">
          제출하면 고른 답 그대로 {storeName} 기억 카드에 들어가요. 적어 둔 한 줄 기록은 지워지지
          않아요.
        </p>
      </div>
    </div>
  );
}
