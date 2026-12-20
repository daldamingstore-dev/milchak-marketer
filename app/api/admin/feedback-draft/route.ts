import { connection } from "next/server";
import { checkAdmin } from "@/lib/admin";
import {
  feedbackReportText,
  generateFeedbackDraft,
  type FeedbackDraftInput,
} from "@/lib/ai/feedbackDraft";
import { areaScores, normalizeCheckupProfile, normalizeScores } from "@/lib/checkup";
import { compassPointAtAngle, resolveCompassAngle } from "@/lib/compass";
import { dnaTypeForAngle } from "@/lib/dna";
import { isMissingTable } from "@/lib/entitlement";
import { storeIndustry } from "@/lib/storeInfo";
import { createServerSupabase } from "@/lib/supabase/server";

// 대표(ADMIN_EMAILS) 전용 — /admin 회원별 '🤖 대표님용 AI 1:1 피드백 초안 뽑기'
// POST { userId } → { ok, draft, model } | { ok:false, message }
// - 관리자 계정이 아니면 403 으로 차단합니다(로그인 안 됨 401).
// - 서버에서 그 회원의 최신 checkups 기록을 직접 읽어, 상호·업종·100점 점수·밀착 나침반 각도/비즈니스 DNA·
//   비즈니스 캔버스 응답만 근거로 ① 강점 ② 1순위 ③ 추천 콘텐츠 1개 초안을 만듭니다.
// - 이메일·비밀번호 등 민감 정보는 프롬프트에 넣지 않습니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  await connection();
  const check = await checkAdmin(request);
  if (check === "unauthenticated") {
    return json({ ok: false, reason: "login", message: "로그인이 필요해요." }, 401);
  }
  if (check === "forbidden") {
    return json(
      { ok: false, reason: "forbidden", message: "운영자(대표) 계정만 쓸 수 있어요." },
      403,
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 400 below
  }
  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  if (!userId) return json({ ok: false, message: "회원을 찾을 수 없어요." }, 400);

  const db = createServerSupabase();
  try {
    // 1) 최신 checkup
    type Row = Record<string, unknown>;
    const readCheckup = (cols: string) =>
      db
        .from("checkups")
        .select(cols)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .abortSignal(AbortSignal.timeout(6_000))
        .maybeSingle();
    let { data: raw, error } = await readCheckup(
      "timing, total, areas, bottleneck_type, weekly_inquiries, memo, profile, scores, created_at",
    );
    if (error && (error.code === "42703" || error.code === "PGRST204")) {
      ({ data: raw, error } = await readCheckup("total, areas, profile, scores, created_at"));
    }
    if (error) {
      if (isMissingTable(error.code)) {
        return json({ ok: false, message: "진단 기록 표가 아직 준비되지 않았어요." }, 400);
      }
      throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    }
    if (!raw) {
      return json({ ok: false, message: "이 회원은 아직 /checkup 진단 기록이 없어요." }, 400);
    }
    const row = raw as unknown as Row;
    const profile = normalizeCheckupProfile(row.profile);
    if (!profile) {
      return json({ ok: false, message: "이 회원의 진단 내용이 비어 있어요." }, 400);
    }
    const scores = row.scores && typeof row.scores === "object" ? normalizeScores(row.scores) : null;
    const rawAreas =
      row.areas && typeof row.areas === "object" ? (row.areas as Record<string, number>) : null;
    const areas =
      rawAreas ?? (scores ? (areaScores(scores) as unknown as Record<string, number>) : null);

    let compassAngle: number | null = null;
    let zoneLabel = "";
    let primaryChannel = "";
    let secondChannel = "";
    let dnaTypeName = "";
    let dnaTagline = "";
    let dnaStrategy = "";
    try {
      compassAngle = resolveCompassAngle(profile, scores);
      const dt = dnaTypeForAngle(compassAngle);
      dnaTypeName = dt.name;
      dnaTagline = dt.tagline;
      dnaStrategy = dt.strategy;
      const pt = compassPointAtAngle(compassAngle);
      zoneLabel = pt.zoneLabel ?? "";
      primaryChannel = pt.primaryChannel ?? pt.channels[0];
      secondChannel = pt.channels[1];
    } catch {
      compassAngle = null;
    }

    // 2) 회원 표시 이름(가게명/대표명) — 있으면 호칭에 사용
    let memberName = "";
    try {
      const { data: u } = await db.auth.admin.getUserById(userId);
      const meta = (u?.user?.user_metadata ?? {}) as Record<string, unknown>;
      memberName =
        (typeof meta.business_name === "string" && meta.business_name) ||
        (typeof meta.owner_name === "string" && meta.owner_name) ||
        profile.store?.name ||
        "";
    } catch {
      memberName = profile.store?.name ?? "";
    }

    const input: FeedbackDraftInput = {
      memberName,
      createdAt: typeof row.created_at === "string" ? row.created_at : "",
      timing: typeof row.timing === "string" ? row.timing : "before",
      total: typeof row.total === "number" ? row.total : null,
      areas,
      bottleneckType: typeof row.bottleneck_type === "string" ? row.bottleneck_type : null,
      scores: scores as unknown as Record<string, number> | null,
      weeklyInquiries: typeof row.weekly_inquiries === "number" ? row.weekly_inquiries : null,
      memo: typeof row.memo === "string" ? row.memo : "",
      store: profile.store ?? null,
      storeIndustry: storeIndustry(profile.store),
      dna: profile.dna as unknown as Record<string, number> | null,
      inflowType: profile.inflowType ?? "",
      strengthType: profile.strengthType ?? "",
      lean: profile.leanCanvas ?? null,
      compassAngle,
      zoneLabel,
      primaryChannel,
      secondChannel,
      dnaTypeName,
      dnaTagline,
      dnaStrategy,
    };

    const run = await generateFeedbackDraft(input);
    if (!run.ok) return json({ ok: false, message: run.message }, 502);
    return json({
      ok: true,
      report: run.report,
      text: feedbackReportText(run.report, profile.store?.name ?? ""),
      model: run.model,
    });
  } catch (e) {
    console.log(
      `[admin/feedback-draft] 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return json({ ok: false, message: "AI 피드백 초안을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요." }, 500);
  }
}
