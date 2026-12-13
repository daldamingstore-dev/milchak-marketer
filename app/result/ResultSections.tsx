"use client";

import { useState, type ReactNode } from "react";
import CopyButton from "@/components/CopyButton";
import { AREA_LABELS } from "@/lib/bottleneck";
import { GRID, quadrantOf, SCOPE_LABELS, STYLE_LABELS } from "@/lib/matrix";
import { RUBRIC_LABELS, RUBRIC_MAX } from "@/lib/diagnosis";
import type {
  ChannelMatrix,
  AeoCheckItem,
  DiagnosisReport,
  FunnelArea,
  PostChannel,
  ProfileCopy,
  StatementResponse,
  StatementType,
  WeeklyTopic,
  WeekAction,
  AccountReview,
} from "@/types";

// /result 의 결과 칸들. 글은 서버가 준 그대로 보여 주고 복사합니다.

const TYPE_NAMES: Record<StatementType, string> = {
  A: "고통 해결형",
  B: "철학형",
  C: "결과형",
};
const CHANNEL_NAMES: Record<PostChannel, string> = {
  instagram: "인스타그램",
  blog: "네이버 블로그",
  threads: "스레드",
  place: "네이버 플레이스",
  daangn: "당근",
};
const AREAS: FunnelArea[] = ["inflow", "trust", "conversion"];

function Title({
  no,
  title,
  example,
  right,
}: {
  no: number;
  title: string;
  example?: boolean;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mint-soft text-[15px] font-bold text-mint-strong">
        {no}
      </span>
      <h2 className="text-[19px] font-bold">{title}</h2>
      {example && (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[12px] font-semibold text-amber-900">
          예시
        </span>
      )}
      {right && <span className="ml-auto">{right}</span>}
    </div>
  );
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-line">
      <div
        className="h-full rounded-full bg-mint"
        style={{ width: `${(value / max) * 100}%` }}
      />
    </div>
  );
}

function TextBox({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <p
      className={`rounded-xl border border-line bg-bg px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap select-all ${className}`}
    >
      {text}
    </p>
  );
}

// 1) 밀착 채널 매트릭스 2×2
export function MatrixSection({
  matrix,
  example,
  className,
}: {
  matrix: ChannelMatrix | undefined;
  example: boolean;
  className: string;
}) {
  if (!matrix) {
    return (
      <section aria-label="밀착 채널 매트릭스" className={className}>
        <Title no={1} title="밀착 채널 매트릭스" />
        <p className="mt-3 text-[15px] text-ink/60">
          이 결과는 채널 매트릭스가 생기기 전에 만든 진단이에요. 새로 진단하면
          우리 가게 칸과 1·2·3순위 채널이 나와요.
        </p>
      </section>
    );
  }
  const planText = [
    `[${matrix.label}] ${matrix.reason}`,
    ...matrix.channels.map((c) => `${c.rank}순위 ${c.channel}: ${c.tip}`),
  ].join("\n");
  return (
    <section aria-label="밀착 채널 매트릭스" className={className}>
      <Title
        no={1}
        title="밀착 채널 매트릭스"
        example={example}
        right={<CopyButton text={planText} label="채널 처방 전체" />}
      />
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* 2×2 지도 */}
        <div>
          <div className="grid grid-cols-[auto_1fr_1fr] gap-2">
            <span />
            {(["local", "national"] as const).map((sc) => (
              <span
                key={sc}
                className="text-center text-[12px] font-semibold text-ink/50"
              >
                {SCOPE_LABELS[sc]} 상권
              </span>
            ))}
            {(["proof", "mood"] as const).map((st) => (
              <div key={st} className="contents">
                <span className="flex items-center text-[12px] font-semibold text-ink/50 [writing-mode:vertical-rl] rotate-180">
                  {STYLE_LABELS[st]}
                </span>
                {GRID.filter((g) => g.style === st).map((g) => {
                  const q = quadrantOf(g.scope, g.style);
                  const mine =
                    g.scope === matrix.scope && g.style === matrix.style;
                  return (
                    <div
                      key={g.scope + g.style}
                      aria-current={mine ? "true" : undefined}
                      className={`flex min-h-[132px] flex-col rounded-xl border p-3 ${
                        mine
                          ? "border-navy bg-navy text-white shadow-md ring-2 ring-mint"
                          : "border-line bg-bg text-ink/55"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-[13px] font-bold">
                        {mine && (
                          <span className="rounded-full bg-mint px-1.5 py-0.5 text-[10px] text-white">
                            우리 가게
                          </span>
                        )}
                        {q.label}
                      </span>
                      <span
                        className={`mt-1 text-[11px] leading-snug ${mine ? "text-white/70" : "text-ink/45"}`}
                      >
                        {q.summary}
                      </span>
                      <ol className="mt-auto pt-2 text-[12px] leading-relaxed">
                        {q.channels.map((c, i) => (
                          <li key={c}>
                            <b className={mine ? "text-mint" : ""}>{i + 1}</b>{" "}
                            {c}
                          </li>
                        ))}
                      </ol>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        {/* 근거와 처방 */}
        <div className="flex flex-col gap-3">
          <div className="rounded-xl bg-mint-soft p-4">
            <p className="text-[12px] font-semibold text-mint-strong">
              판단 근거 · {matrix.label}
            </p>
            <p className="mt-1 text-[15px] leading-relaxed font-semibold">
              {matrix.reason}
            </p>
          </div>
          <ol className="flex flex-col gap-2">
            {matrix.channels.map((c) => (
              <li
                key={c.rank}
                className="flex items-start gap-3 rounded-xl border border-line bg-white p-3 shadow-sm"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[13px] font-bold text-white">
                  {c.rank}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-bold">
                    {c.channel}
                  </span>
                  <span className="block text-[14px] leading-relaxed text-ink/70">
                    {c.tip}
                  </span>
                </span>
                <CopyButton text={c.tip} label={`${c.channel} 처방`} />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

// 2) 유입·신뢰·전환 병목
/** 첨부 캡처에서 읽은 계정 상태. 캡처가 없으면 그리지 않습니다. */
export function AccountSection({
  account,
  className,
}: {
  account?: AccountReview;
  className: string;
}) {
  if (!account) return null;
  return (
    <section className={className}>
      <h2 className="text-[19px] font-bold">지금 계정 상태와 문제점</h2>
      <p className="mt-1 text-[14px] text-ink/60">
        올려 주신 캡처를 AI가 읽은 결과예요. 실제 화면과 다르면 알려 주신 답을
        기준으로 봐 주세요.
      </p>
      {account.summary && (
        <p className="mt-3 text-[16px] leading-relaxed">{account.summary}</p>
      )}
      {account.problems.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {account.problems.map((p, i) => (
            <li
              key={i}
              className="rounded-xl bg-amber-50 px-4 py-3 text-[15px] leading-relaxed text-amber-900"
            >
              {p}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** 시간·예산에 맞춘 이번 주 실행 방법 3가지. 예전 결과에는 없어 그리지 않습니다. */
export function ActionsSection({
  actions,
  basic,
  className,
}: {
  actions?: WeekAction[];
  /** AI가 만들지 못해 기본 처방으로 채웠는지 */
  basic: boolean;
  className: string;
}) {
  if (!actions?.length) return null;
  return (
    <section className={className}>
      <h2 className="text-[19px] font-bold">이번 주 실행 방법 3가지</h2>
      <p className="mt-1 text-[14px] text-ink/60">
        {basic
          ? "AI 처방을 만들지 못해 기본 처방을 보여 드려요."
          : "사장님이 알려 주신 시간·예산에 맞췄어요."}
      </p>
      <ol className="mt-4 grid gap-4 xl:grid-cols-3">
        {actions.map((a, i) => (
          <li key={i} className="rounded-2xl border border-line p-4">
            <p className="text-[13px] font-semibold text-mint-strong">
              실행 {i + 1}
            </p>
            <dl className="mt-2 flex flex-col gap-2 text-[15px] leading-relaxed">
              <div>
                <dt className="text-[12px] text-ink/50">무엇을</dt>
                <dd className="font-bold">{a.what}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink/50">어디에</dt>
                <dd>{a.where}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink/50">어떻게</dt>
                <dd>{a.how}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function BottleneckSection({
  report,
  className,
}: {
  report: DiagnosisReport;
  className: string;
}) {
  const b = report.bottleneck;
  const m = b.metrics;
  return (
    <section aria-label="유입·신뢰·전환 병목 진단" className={className}>
      <Title
        no={2}
        title="유입·신뢰·전환 병목 진단"
        right={
          <span className="text-[15px] font-semibold">
            총 <b className="text-[22px]">{b.total}</b>
            <span className="text-ink/45"> / {b.max}점</span>
          </span>
        }
      />
      <ul className="mt-5 grid gap-4 md:grid-cols-3">
        {AREAS.map((a) => {
          const s = b.areas[a];
          const isTop = b.top === a;
          return (
            <li
              key={a}
              className={`rounded-xl border p-4 ${isTop ? "border-navy" : "border-line"} bg-white shadow-sm`}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-[15px] font-bold">
                  {s.label}
                  {isTop && (
                    <span className="ml-2 rounded-full bg-navy px-2 py-0.5 text-[11px] font-semibold text-white">
                      1순위 병목
                    </span>
                  )}
                </span>
                <span className="tabular-nums">
                  <b className="text-[20px]">{s.score}</b>
                  <span className="text-ink/45"> / {s.max}</span>
                </span>
              </div>
              <div className="mt-2">
                <Bar value={s.score} max={s.max} />
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-ink/65">
                {s.evidence}
              </p>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 rounded-xl bg-navy p-4 text-white">
        <p className="text-[13px] font-semibold text-mint">
          지금 1순위 병목 처방 · {AREA_LABELS[b.top]}
        </p>
        <p className="mt-1 text-[17px] leading-relaxed font-semibold">
          {b.prescription}
        </p>
        <div className="mt-3">
          <CopyButton text={b.prescription} label="병목 처방" />
        </div>
      </div>

      <details className="mt-4 rounded-xl border border-line p-4">
        <summary className="cursor-pointer text-[14px] font-semibold">
          채점 근거 보기 · 붙여 넣은 글 체크리스트{" "}
          {b.checklist.filter((c) => c.pass).length}/{b.checklist.length}
        </summary>
        <ul className="mt-3 flex flex-col gap-2 text-[14px]">
          {b.checklist.map((c) => (
            <li key={c.key} className="flex gap-2">
              <span
                className={`mt-0.5 h-5 w-5 shrink-0 rounded-full text-center text-[12px] leading-5 font-bold ${c.pass ? "bg-mint text-white" : "bg-line text-ink/50"}`}
              >
                {c.pass ? "✓" : "✗"}
              </span>
              <span>
                <b>{c.label}</b> —{" "}
                <span className="text-ink/65">{c.reason}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] leading-relaxed text-ink/50">
          입력 숫자: 1주 업로드 {m.uploadsWeek ?? "–"}회 · 30일 조회{" "}
          {m.views30 ?? "–"}회 · 30일 문의 {m.inquiries30 ?? "–"}건
          {m.conversionRate !== null &&
            ` · 전환율 ${(m.conversionRate * 100).toFixed(1)}%`}
          <br />
          기준: 유입 = 업로드(0/1/2/3회+ → 0~3점) + 조회(0 / 1~299 / 300+ →
          0~2점) · 신뢰 = 체크 5칸 · 전환 = 전환율(0 / ~1% / 1%+ / 3%+ / 5%+ →
          0~4점) + 행동 유도 1점
          {b.partial && " · AI 판정 일부를 받지 못해 규칙만으로 채점했어요."}
        </p>
      </details>
    </section>
  );
}

// 2) 한 문장 3안 + 루브릭 + 금지어 검수
export function StatementsSection({
  data,
  example,
  className,
}: {
  data: StatementResponse & { report: DiagnosisReport };
  example: boolean;
  className: string;
}) {
  const rubricTotal =
    data.rubric.specific +
    data.rubric.voice +
    data.rubric.unique +
    data.rubric.actionable;
  const banned = data.report.banned;
  return (
    <section aria-label="브랜드 한 문장 3안" className={className}>
      <Title no={3} title="브랜드 한 문장 3안" example={example} />
      <div className="mt-3 flex flex-wrap gap-2">
        <span className="rounded-full bg-navy px-3 py-1 text-[12px] font-semibold text-white">
          루브릭 {rubricTotal} / 20점
        </span>
        <span
          className={`rounded-full px-3 py-1 text-[12px] font-semibold ${banned.count === 0 ? "bg-mint-soft text-mint-strong" : "bg-red-50 text-red-800"}`}
          title="한 문장·소개글·글감·GEO 팁 전체를 검사했어요"
        >
          {banned.count === 0
            ? "✓ 금지어 0건 검수 통과"
            : `금지어 ${banned.count}건: ${banned.found.join(", ")}`}
        </span>
      </div>

      <ul className="mt-4 flex flex-col gap-3">
        {data.statements.map((s) => {
          const rec = s.type === data.recommended;
          return (
            <li
              key={s.type}
              className={`rounded-xl border p-4 shadow-sm ${rec ? "border-mint bg-mint-soft/40" : "border-line bg-white"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-ink/60">
                  {s.type}안 {TYPE_NAMES[s.type] ?? ""}
                  {rec && (
                    <span className="ml-2 rounded-full bg-mint px-2 py-0.5 text-[11px] text-white">
                      추천
                    </span>
                  )}
                </span>
                <span className="text-[13px] text-ink/50">{s.score} / 20</span>
              </div>
              <p className="mt-1.5 text-[18px] leading-snug font-bold select-all">
                {s.text}
              </p>
              {s.use_when && (
                <p className="mt-1 text-[13px] text-ink/55">
                  쓰는 상황: {s.use_when}
                </p>
              )}
              <div className="mt-2">
                <CopyButton text={s.text} label={`${s.type}안 문장`} />
              </div>
            </li>
          );
        })}
      </ul>

      <ul className="mt-4 grid grid-cols-2 gap-3">
        {RUBRIC_LABELS.map(({ key, label }) => (
          <li key={key}>
            <div className="flex justify-between text-[13px]">
              <span className="font-semibold text-ink/75">{label}</span>
              <span className="tabular-nums">
                {data.rubric[key]} / {RUBRIC_MAX}
              </span>
            </div>
            <div className="mt-1">
              <Bar value={data.rubric[key]} max={RUBRIC_MAX} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// 3) 프로필 소개글
export function ProfileSection({
  profile,
  example,
  className,
}: {
  profile: ProfileCopy;
  example: boolean;
  className: string;
}) {
  const items = [
    {
      key: "instagram",
      label: "인스타그램 프로필",
      text: profile.instagram,
      note: `${Array.from(profile.instagram).length} / 150자`,
    },
    {
      key: "place",
      label: "네이버 플레이스 소개",
      text: profile.naverPlace,
      note: `${Array.from(profile.naverPlace).length}자`,
    },
  ];
  return (
    <section aria-label="프로필 소개글" className={className}>
      <Title no={4} title="프로필 소개글" example={example} />
      <div className="mt-4 flex flex-col gap-4">
        {items.map((it) => (
          <div key={it.key}>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[14px] font-bold">{it.label}</span>
              <span className="flex items-center gap-2">
                <span className="text-[12px] text-ink/45">{it.note}</span>
                <CopyButton text={it.text} label={it.label} />
              </span>
            </div>
            <TextBox text={it.text} />
          </div>
        ))}
      </div>
    </section>
  );
}

// 4) 이번 주 글감 3개 × 5대 채널 탭(예전 결과는 있는 채널만)
export function WeeklySection({
  topics,
  example,
  className,
  title = "이번 주 글감 · 채널별 완성 원고",
  right,
}: {
  topics: WeeklyTopic[];
  example: boolean;
  className: string;
  title?: string;
  right?: ReactNode;
}) {
  const [ti, setTi] = useState(0);
  const [picked, setPicked] = useState<PostChannel>("instagram");
  const topic = topics[Math.min(ti, topics.length - 1)];
  const channels = (Object.keys(CHANNEL_NAMES) as PostChannel[]).filter(
    (c) => topic.posts[c],
  );
  const ch = channels.includes(picked) ? picked : channels[0];
  const post = topic.posts[ch];
  if (!post) return null;
  const tags = post.keywords.map((k) => `#${k}`).join(" ");
  const extrasText = (post.extras ?? [])
    .map((x) => `[${x.label}]\n${x.items.map((it) => `- ${it}`).join("\n")}`)
    .join("\n\n");
  const full = [
    post.title,
    post.text,
    ch === "instagram" ? tags : "",
    extrasText,
  ]
    .filter(Boolean)
    .join("\n\n");

  return (
    <section aria-label="이번 주 글감" className={className}>
      <Title no={1} title={title} example={example} right={right} />

      <ol className="mt-4 grid gap-3 md:grid-cols-3">
        {topics.map((t, i) => (
          <li key={i}>
            <button
              type="button"
              onClick={() => setTi(i)}
              aria-pressed={i === ti}
              className={`h-full w-full rounded-xl border p-4 text-left shadow-sm ${i === ti ? "border-navy bg-white ring-1 ring-navy" : "border-line bg-white hover:bg-bg"}`}
            >
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-mint-strong">
                글감 {i + 1}
                {t.example && !example && (
                  <span className="rounded bg-amber-100 px-1.5 text-[11px] text-amber-800">
                    예시
                  </span>
                )}
              </span>
              <span className="mt-1 block text-[15px] leading-snug font-bold">
                {t.title}
              </span>
              <span className="mt-1 block text-[13px] leading-relaxed text-ink/60">
                {t.why}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div
        role="tablist"
        aria-label="채널"
        className="mt-5 flex gap-1 overflow-x-auto rounded-xl bg-bg p-1"
      >
        {channels.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={c === ch}
            onClick={() => setPicked(c)}
            className={`h-10 min-w-[5.5rem] flex-1 rounded-lg px-2 text-[14px] font-semibold whitespace-nowrap ${c === ch ? "bg-white text-ink shadow-sm" : "text-ink/55 hover:text-ink"}`}
          >
            {CHANNEL_NAMES[c]}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-ink/60">
            {ch === "instagram" ? "해시태그" : "추천 키워드"}
          </span>
          {post.keywords.map((k) => (
            <span
              key={k}
              className="rounded-full bg-mint-soft px-2.5 py-0.5 text-[13px] font-semibold text-mint-strong"
            >
              #{k}
            </span>
          ))}
          <CopyButton
            text={tags}
            label={ch === "instagram" ? "해시태그" : "추천 키워드"}
            className="ml-auto"
          />
        </div>
        {post.title && (
          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-[16px] font-bold select-all">{post.title}</p>
            <CopyButton text={post.title} label="블로그 제목" />
          </div>
        )}
        <TextBox text={post.text} className="mt-3" />
        {(post.extras ?? []).map((x) => (
          <div
            key={x.label}
            className="mt-4 rounded-xl border border-line bg-bg/60 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-bold">{x.label}</span>
              <CopyButton text={x.items.join("\n\n")} label={x.label} />
            </div>
            <ul className="mt-2 flex flex-col gap-2">
              {x.items.map((it, i) => (
                <li
                  key={i}
                  className="rounded-lg bg-white px-3 py-2 text-[14px] leading-relaxed whitespace-pre-wrap shadow-sm"
                >
                  {it}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[12px] text-ink/45">
            {Array.from(post.text).length}자
          </span>
          <span className="w-full max-w-xs">
            <CopyButton
              text={full}
              label={`${CHANNEL_NAMES[ch]} 완성 원고`}
              block
            />
          </span>
        </div>
      </div>
    </section>
  );
}

// 5) GEO (AI 검색 노출 점검) + 내 AI 비서용 지시서
export function AeoSection({
  aeo,
  brief,
  example,
  className,
}: {
  aeo: AeoCheckItem[];
  brief: string;
  example: boolean;
  className: string;
}) {
  const done = aeo.filter((a) => a.done).length;
  const listText = aeo
    .map(
      (a) =>
        `[${a.done ? "O" : "X"}] ${a.label}${a.tip ? `\n    → ${a.tip}` : ""}`,
    )
    .join("\n");
  return (
    <section
      aria-label="GEO (AI 검색 노출 점검)와 AI 비서 지시서"
      className={className}
    >
      <Title
        no={5}
        title="GEO (AI 검색 노출 점검) · 내 AI 비서 지시서"
        example={example}
      />
      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[14px] font-bold">
              GEO 점검 <span className="text-mint-strong">{done}</span>
              <span className="text-ink/45"> / {aeo.length}</span>
            </span>
            <CopyButton text={listText} label="GEO (AI 검색 노출 점검)" />
          </div>
          <ul className="flex flex-col gap-2">
            {aeo.map((a) => (
              <li
                key={a.id}
                className="rounded-xl border border-line bg-white p-3 shadow-sm"
              >
                <div className="flex gap-2">
                  <span
                    className={`mt-0.5 h-5 w-5 shrink-0 rounded-full text-center text-[12px] leading-5 font-bold ${a.done ? "bg-mint text-white" : "bg-line text-ink/50"}`}
                  >
                    {a.done ? "✓" : "✗"}
                  </span>
                  <span className="text-[14px] font-semibold">{a.label}</span>
                </div>
                {a.tip && (
                  <p className="mt-1 pl-7 text-[13px] leading-relaxed text-ink/60">
                    → {a.tip}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[14px] font-bold">우리 가게 맞춤 지시서</span>
            <CopyButton text={brief} label="AI 비서 지시서" />
          </div>
          <p className="mb-2 text-[13px] text-ink/55">
            피클·챗GPT·클로드·뮤즈 같은 AI 비서의 첫 메시지(또는 맞춤 지시)에
            그대로 붙여 넣으세요.
          </p>
          <pre className="max-h-[420px] flex-1 overflow-auto rounded-xl border border-line bg-navy p-4 text-[13px] leading-relaxed whitespace-pre-wrap text-white/90">
            {brief}
          </pre>
        </div>
      </div>
    </section>
  );
}
