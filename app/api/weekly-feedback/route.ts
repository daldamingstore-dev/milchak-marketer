import { AREA_LABEL } from "@/lib/checkup";
import { buildCheckupContext } from "@/lib/checkupContext";
import { readLatestCheckupProfile } from "@/lib/checkupServer";
import { gateActiveUser } from "@/lib/entitlement";
import { planCapability } from "@/lib/plans";
import { createServerSupabase } from "@/lib/supabase/server";
import { getRemaining, limitMessageFor, logUsage } from "@/lib/usage";
import { currentWeekKey, readWeeklyFeedback } from "@/lib/weeklyFeedback";
import {
  buildRuleBasedWeeklyFeedback,
  type WeeklyFeedbackDiffLite,
  type WeeklyFeedbackInput,
  type WeeklyFeedbackMetricLite,
} from "@/lib/weeklyFeedbackRule";
import { generateWeeklyFeedbackReport } from "@/lib/ai/weeklyFeedbackReport";
import type { CheckupArea, WeeklyTrend } from "@/types";

// ⑥ 주간 AI 성과 피드백 리포트 (신규 · P3)
// POST { metrics[], diffMetrics[], matrixCheckSummary, weeklyFeedback, checkupSummary?, weekOf? }
// → { ok, fallback, report: { summary, wins[], bottlenecks[], nextAction, redesignHint }, weekOf, remaining, message? }
// - 로그인 세션(gateActiveUser) + 플랜 확인: 프로·VIP·대표만. 라이트는 업그레이드 안내(403 locked).
//   7일 무료 체험(coupon)은 이 리포트를 1회만 체험할 수 있습니다.
// - AI 한도(getRemaining)에서 1회 차감. AI 실패·금지어·모양 오류면 규칙 기반 폴백(ok:false)으로 돌려주고 차감하지 않습니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const clip = (v: unknown, max: number): string =>
  typeof v === "string"
    ? Array.from(v.replace(/[ \t]+/g, " ").trim()).slice(0, max).join("")
    : "";

const numOrNull = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 9_999_999
    ? Math.round(v)
    : null;

const AREA_KEYS: CheckupArea[] = ["inflow", "trust", "conversion"];

function parseMetrics(raw: unknown): WeeklyFeedbackMetricLite[] {
  if (!Array.isArray(raw)) return [];
  const out: WeeklyFeedbackMetricLite[] = [];
  for (const item of raw.slice(0, 5)) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const m: WeeklyFeedbackMetricLite = {
      platform: clip(o.platform, 20) || "채널 모름",
      views: numOrNull(o.views),
      likes: numOrNull(o.likes),
      comments: numOrNull(o.comments),
      saves: numOrNull(o.saves),
      shares: numOrNull(o.shares),
      reach: numOrNull(o.reach),
      inquiries_or_clicks: numOrNull(o.inquiries_or_clicks),
      note_quote: clip(o.note_quote, 120) || null,
      at: clip(o.at, 40) || undefined,
    };
    const hasAny =
      m.views !== null ||
      m.likes !== null ||
      m.comments !== null ||
      m.saves !== null ||
      m.shares !== null ||
      m.reach !== null ||
      m.inquiries_or_clicks !== null ||
      !!m.note_quote;
    if (hasAny) out.push(m);
  }
  return out;
}

function parseDiffMetrics(raw: unknown): WeeklyFeedbackDiffLite[] {
  if (!Array.isArray(raw)) return [];
  const out: WeeklyFeedbackDiffLite[] = [];
  for (const item of raw.slice(0, 8)) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const before = numOrNull(o.before);
    const after = numOrNull(o.after);
    const label = clip(o.label, 20);
    if (before === null || after === null || !label) continue;
    out.push({
      label,
      before,
      after,
      diff: after - before,
      unit: clip(o.unit, 4) || undefined,
    });
  }
  return out;
}

/** 7일 무료 체험에서 이 리포트를 이미 쓴 횟수 (실패해도 막지 않도록 0으로 폴백) */
async function trialFeedbackUses(
  userId: string,
  startedAt: string | null,
): Promise<number> {
  try {
    const since =
      startedAt && Number.isFinite(Date.parse(startedAt))
        ? startedAt
        : new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { count, error } = await createServerSupabase()
      .from("usage_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("kind", "weekly_feedback")
      .eq("ok", true)
      .gte("created_at", since)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) return 0;
    return typeof count === "number" ? count : 0;
  } catch {
    return 0;
  }
}

export async function POST(request: Request) {
  const gate = await gateActiveUser(request);
  if (!gate.ok) {
    if (gate.response.status === 401) {
      return json({ ok: false, locked: true, message: "로그인이 필요해요." }, 401);
    }
    return json(
      {
        ok: false,
        locked: true,
        message: "초대 쿠폰을 입력하거나 요금제를 신청하면 바로 사용할 수 있어요.",
      },
      403,
    );
  }

  const ent = gate.entitlement;
  const cap = planCapability(ent.plan);
  if (!cap.weeklyAiReport) {
    return json(
      {
        ok: false,
        locked: true,
        upgradeTo: "pro",
        message:
          "주간 AI 성과 피드백 리포트는 프로·VIP 전용이에요. 프로로 올리면 이번 주 성과 분석과 다음 주 자동 처방을 매주 받을 수 있어요.",
      },
      403,
    );
  }
  if (ent.plan === "coupon") {
    const used = await trialFeedbackUses(gate.userId, ent.startedAt);
    if (used >= 1) {
      return json(
        {
          ok: false,
          locked: true,
          upgradeTo: "pro",
          trialLimitReached: true,
          message:
            "7일 무료 체험에서는 주간 AI 성과 피드백 리포트를 1회 체험할 수 있어요. 프로·VIP에서는 매주 받을 수 있어요.",
        },
        403,
      );
    }
  }

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래 기본값으로 처리
  }

  const rawWeek = clip(body.weekOf, 10);
  const weekOf = /^\d{4}-\d{2}-\d{2}$/.test(rawWeek) ? rawWeek : currentWeekKey();
  const metrics = parseMetrics(body.metrics);
  const diffMetrics = parseDiffMetrics(body.diffMetrics);

  // ④ 밀착 매트릭스 실행 체크 요약: 문자열 또는 { text, done, total, remaining[] }
  let matrixText = "";
  let matrixDone: number | null = null;
  let matrixTotal: number | null = null;
  let matrixRemaining: string[] = [];
  const mcs = body.matrixCheckSummary;
  if (typeof mcs === "string") {
    matrixText = clip(mcs, 700);
  } else if (mcs && typeof mcs === "object") {
    const m = mcs as Record<string, unknown>;
    matrixText = clip(m.text, 700);
    matrixDone = numOrNull(m.done);
    matrixTotal = numOrNull(m.total);
    matrixRemaining = Array.isArray(m.remaining)
      ? m.remaining.map((x) => clip(x, 120)).filter(Boolean).slice(0, 5)
      : [];
  }

  // 주간 체감(증가·유지·감소 + 잘된 글감)
  const fb = readWeeklyFeedback(body.weeklyFeedback);
  let trend: WeeklyTrend | null = fb?.trend ?? null;
  let bestTopic = fb?.bestTopic ?? "";
  if (!fb && body.weeklyFeedback && typeof body.weeklyFeedback === "object") {
    const w = body.weeklyFeedback as Record<string, unknown>;
    if (w.trend === "up" || w.trend === "same" || w.trend === "down") {
      trend = w.trend;
    }
    bestTopic = clip(w.bestTopic, 80);
  }

  // 최신 100점 진단(서버 DB 우선, 없으면 요청에 담긴 요약 사용)
  let checkupSummary = "";
  let weakestArea: CheckupArea | null = null;
  let weakestLabel = "";
  try {
    const latest = await readLatestCheckupProfile(gate.token);
    if (latest) {
      const ctx = buildCheckupContext(latest.profile, latest.scores);
      checkupSummary = ctx.scoreLine;
      if (ctx.scores) {
        weakestArea = ctx.scores.weakest;
        weakestLabel = ctx.scores.weakestLabel;
      }
    }
  } catch {
    // DB를 못 읽어도 요청 값으로 진행
  }
  if (!checkupSummary) checkupSummary = clip(body.checkupSummary, 300);
  if (!weakestArea && AREA_KEYS.includes(body.weakestArea as CheckupArea)) {
    weakestArea = body.weakestArea as CheckupArea;
    weakestLabel = AREA_LABEL[weakestArea];
  }

  const input: WeeklyFeedbackInput = {
    weekOf,
    metrics,
    diffMetrics,
    matrixCheckSummary: matrixText,
    matrixDone,
    matrixTotal,
    matrixRemaining,
    trend,
    bestTopic,
    checkupSummary,
    weakestArea,
    weakestLabel,
  };

  const { remaining, unlimited } = await getRemaining(gate.userId, ent);
  const ruleReport = buildRuleBasedWeeklyFeedback(input);
  if (!unlimited && remaining <= 0) {
    console.log("[weekly-feedback] tokens_in=0 tokens_out=0 ms=0 result=limit_reached");
    return json({
      ok: false,
      fallback: true,
      limitReached: true,
      remaining: 0,
      weekOf,
      report: ruleReport,
      message: `${limitMessageFor(ent)} 지금은 규칙 기반 요약으로 대신했어요.`,
    });
  }

  const run = await generateWeeklyFeedbackReport(input, ruleReport);
  if (!run.ok) {
    await logUsage({
      userId: gate.userId,
      kind: "weekly_feedback",
      model: run.model,
      inputTokens: run.usage.input,
      outputTokens: run.usage.output,
      ms: run.ms,
      ok: false,
      fallback: true,
    });
    return json({
      ok: false,
      fallback: true,
      weekOf,
      report: run.report,
      remaining: unlimited ? undefined : remaining,
      message:
        "AI가 지금 리포트를 만들지 못해 규칙 기반 요약으로 대신했어요. 한도는 차감되지 않았어요.",
    });
  }

  await logUsage({
    userId: gate.userId,
    kind: "weekly_feedback",
    model: run.model,
    inputTokens: run.usage.input,
    outputTokens: run.usage.output,
    ms: run.ms,
    ok: true,
    fallback: false,
  });
  return json({
    ok: true,
    fallback: false,
    weekOf,
    report: run.report,
    remaining: unlimited ? undefined : Math.max(0, remaining - 1),
    message: "",
  });
}
