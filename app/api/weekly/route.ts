import { gateActiveUser } from "@/lib/entitlement";
import { weeklyFocus } from "@/lib/ai/diagnose";
import { readImage } from "@/lib/ai/image";
import { visionAvailable } from "@/lib/ai/vision";
import { exampleTopics, generateWeekly } from "@/lib/ai/weekly";
import { buildCheckupContext } from "@/lib/checkupContext";
import { readLatestCheckupProfile } from "@/lib/checkupServer";
import { readServerRedesignBlock } from "@/lib/redesignServer";
import { ensureBrandForUser } from "@/lib/ensureBrand";
import { normalizeLeanCanvas } from "@/lib/leanCanvas";
import { readWeeklyFeedback } from "@/lib/weeklyFeedback";
import { createServerSupabase } from "@/lib/supabase/server";
import { getRemaining, limitMessageFor, logUsage } from "@/lib/usage";
import type { StatementBrand, WeeklyTopic } from "@/types";

// 콘텐츠 스튜디오: 새 글감 3개 × 6대 채널 원고(+ 카드뉴스 문구).
// POST { brand?, photo?: dataURL, exclude?: string[], leanCanvas?, feedback? }
// → { ok, topics, example, remaining, limitReached, message }
// - 가게 정보: 화면이 보낸 인터뷰 답(brand)이 있으면 그것을, 없으면 DB brands 의 내 행을 씁니다.
// - /checkup 비즈니스 캔버스(leanCanvas)와 기록 탭의 '이번 주 성과 체크'(feedback)를 프롬프트에 반영합니다.
// - 사진이 있으면 Gemini 가 사진 속 제품·분위기를 원고에 반영합니다.
// - 플랜 한도(체험 15 / 라이트 월 100 / 프로 월 300 / VIP 월 600)에서 1회로 셉니다. AI가 모두 실패하면 예시 글감으로 화면을 엽니다.

const FIELDS: (keyof StatementBrand)[] = [
  "name",
  "industry",
  "area",
  "tone",
  "q1",
  "q2",
  "q3",
  "q4",
  "q5",
  "q6",
  "uploads_week",
  "views_30d",
  "inquiries_30d",
  "profile_text",
];
const MAX_FIELD = 500;
const MAX_EXCLUDE = 12;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const clip = (v: unknown, max = MAX_FIELD) =>
  typeof v === "string" ? Array.from(v.trim()).slice(0, max).join("") : "";

function brandFrom(raw: unknown): StatementBrand | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  const b = {} as StatementBrand;
  for (const k of FIELDS) b[k] = clip(src[k]);
  for (const k of ["uploads_week", "views_30d", "inquiries_30d"] as const) {
    if (!/^\d{1,7}$/.test(b[k])) b[k] = "";
  }
  return b.name && b.q1 ? b : null;
}

async function brandFromDb(userId: string): Promise<StatementBrand | null> {
  try {
    const { data, error } = await createServerSupabase()
      .from("brands")
      .select("name, industry, area, tone, q1, q2, q3, q4, q5, q6")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .abortSignal(AbortSignal.timeout(5_000));
    if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
    return brandFrom({ ...(data?.[0] ?? {}) });
  } catch (e) {
    console.log(
      `[weekly] 가게 정보 읽기 실패 reason="${e instanceof Error ? e.message : String(e)}"`,
    );
    return null;
  }
}

export async function POST(request: Request) {
  const gate = await gateActiveUser(request);
  if (!gate.ok) {
    if (gate.response.status === 401) {
      return json({ ok: false, topics: [], message: "로그인이 필요해요." }, 401);
    }
    return json(
      {
        ok: false,
        topics: [],
        locked: true,
        message: "초대 쿠폰을 입력하거나 요금제를 신청하면 바로 사용할 수 있어요.",
      },
      403,
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래에서 처리
  }

  let photo = null;
  if (body.photo !== undefined && body.photo !== null && body.photo !== "") {
    photo = readImage(body.photo);
    if (!photo) {
      return json(
        {
          ok: false,
          topics: [],
          message: "사진은 JPG·PNG·WEBP 3MB 이하만 올릴 수 있어요.",
        },
        400,
      );
    }
  }
  const exclude = (Array.isArray(body.exclude) ? body.exclude : [])
    .map((t) => clip(t, 40))
    .filter(Boolean)
    .slice(0, MAX_EXCLUDE);

  let brand = brandFrom(body.brand) ?? (await brandFromDb(gate.userId));
  if (!brand) {
    // 쿠폰 7일 체험 회원이 /interview 를 거치지 않았어도 기본 가게로 만들 수 있게 합니다.
    const ensured = await ensureBrandForUser(gate.userId);
    if (ensured) brand = await brandFromDb(gate.userId);
  }
  if (!brand) {
    return json(
      {
        ok: false,
        topics: [],
        message: "가게 정보가 없어요. 먼저 진단(인터뷰)을 받아 주세요.",
      },
      400,
    );
  }

  const { remaining } = await getRemaining(gate.userId, gate.entitlement);
  if (remaining <= 0) {
    console.log(`[weekly] tokens_in=0 tokens_out=0 ms=0 result=limit_reached`);
    return json({
      ok: false,
      topics: [],
      limitReached: true,
      remaining: 0,
      message: limitMessageFor(gate.entitlement),
    });
  }

  // 사진을 못 읽는 AI 설정이면 사진 없이 씁니다(화면에 알림).
  const usePhoto = photo && visionAvailable() ? photo : null;

  // 비즈니스 캔버스: 요청에 담겨 오면 그것을, 없으면 최근 /checkup 기록(100점 점수 포함)에서 읽습니다.
  const latest = await readLatestCheckupProfile(gate.token);
  const leanFromBody = normalizeLeanCanvas(body.leanCanvas);
  let canvasContext = "";
  if (leanFromBody) {
    canvasContext = buildCheckupContext(
      {
        industry: "",
        inflowType: "",
        strengthType: "",
        leanCanvas: leanFromBody,
      },
      latest?.scores ?? null,
    ).text;
  } else {
    canvasContext = latest
      ? buildCheckupContext(latest.profile, latest.scores).text
      : "";
  }
  // 기록 탭 '이번 주 문의·저장·방문 변화 10초 체크' → 다음 글감 추천에 반영
  const feedback = readWeeklyFeedback(body.feedback);
  // ⑦ 재진단 · 다음 전략 재설계: 클라이언트 블록(캡처 수치·주간 AI 피드백 포함) 우선, 없으면 서버 Before/After 재계산
  const clientRedesign = clip(body.redesign, 1400);
  const redesignBlock =
    clientRedesign || (await readServerRedesignBlock(gate.token));
  // v1 프롬프트 슬롯(기억 카드 · 최근 캡처 수치 · 비즈니스 DNA · 오늘 재료 · 재설계 · 매트릭스 체크)
  const promptCtx = {
    storeMemory: clip(body.storeMemory, 2000),
    recentMetrics: clip(body.recentMetrics, 1200),
    businessDna: clip(body.businessDna, 400),
    todayInput: clip(body.todayInput, 500),
    redesign: redesignBlock,
    matrixCheck: clip(body.matrixCheckSummary, 700),
  };

  const run = await generateWeekly(brand, weeklyFocus(brand), {
    photo: usePhoto,
    exclude,
    context: canvasContext,
    feedback,
    promptCtx,
  });
  const topics: WeeklyTopic[] = run.value ?? exampleTopics();
  await logUsage({
    userId: gate.userId,
    kind: "weekly",
    model: run.model,
    inputTokens: run.usage.input,
    outputTokens: run.usage.output,
    ms: run.ms,
    ok: !!run.value,
    fallback: !run.value,
  });
  const exampleCount = topics.filter((t) => t.example).length;
  return json({
    ok: true,
    topics,
    example: !run.value,
    limitReached: false,
    remaining: Math.max(0, remaining - 1),
    message: !run.value
      ? "AI가 지금 글감을 만들지 못해 예시를 보여 드려요. 잠시 뒤 다시 눌러 주세요."
      : exampleCount
        ? `${exampleCount}개 글감은 AI가 만들지 못해 예시로 채웠어요.`
        : photo && !usePhoto
          ? "지금 AI 설정은 사진을 읽지 못해 글만으로 만들었어요."
          : "",
  });
}
