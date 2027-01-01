import { gateActiveUser } from "@/lib/entitlement";
import { readImage } from "@/lib/ai/image";
import { visionAvailable } from "@/lib/ai/vision";
import { parseMetricsCapture } from "@/lib/ai/metricsParse";
import { getRemaining, limitMessageFor, logUsage } from "@/lib/usage";

// 캡처 1장 → 숫자 자동 읽기 (2027-01-01 신규)
// POST { image: dataURL } →
//   { ok: true, metrics: { platform, views, likes, comments, saves, shares, reach, inquiries_or_clicks, note_quote, confidence }, remaining }
//   실패·AI 미설정·한도 초과 → { ok: false, fallback: true, message } (화면은 수동 입력으로 계속 · 크래시 0)
// 보이지 않는 항목은 반드시 null 로 돌려줍니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return json({ ok: false, fallback: true, message: "요청을 읽지 못했어요." }, 400);
  }

  const gate = await gateActiveUser(request);
  if (!gate.ok) {
    const msg =
      gate.response.status === 401
        ? "로그인이 필요해요. 아래에 숫자를 직접 적어 주세요."
        : "초대 쿠폰을 입력하거나 요금제를 신청하면 캡처 자동 읽기를 쓸 수 있어요. 지금은 아래에 숫자를 직접 적어 주세요.";
    return json({ ok: false, fallback: true, locked: true, message: msg }, gate.response.status);
  }

  const image = readImage(body.image);
  if (!image) {
    return json(
      { ok: false, fallback: true, message: "사진은 JPG·PNG·WEBP 3MB 이하만 올릴 수 있어요." },
      400,
    );
  }

  if (!visionAvailable()) {
    return json({
      ok: false,
      fallback: true,
      message: "지금 AI 설정에서는 사진을 읽지 못해요. 아래에 숫자를 직접 적어 주세요.",
    });
  }

  try {
    const { remaining } = await getRemaining(gate.userId, gate.entitlement);
    if (remaining <= 0) {
      return json({
        ok: false,
        fallback: true,
        limitReached: true,
        remaining: 0,
        message: `${limitMessageFor(gate.entitlement)} 아래에 숫자를 직접 적어 주세요.`,
      });
    }

    const run = await parseMetricsCapture(image);
    await logUsage({
      userId: gate.userId,
      kind: "vision",
      model: run.model,
      inputTokens: run.usage.input,
      outputTokens: run.usage.output,
      ms: run.ms,
      ok: !!run.value,
      fallback: !run.value,
    });
    if (!run.value) {
      return json({
        ok: false,
        fallback: true,
        message: "캡처에서 숫자를 찾지 못했어요. 아래에 숫자를 직접 적어 주세요.",
      });
    }
    return json({
      ok: true,
      metrics: run.value,
      remaining: Math.max(0, remaining - 1),
    });
  } catch (e) {
    console.log(
      `[metrics/parse] 처리 실패 reason="${e instanceof Error ? e.message.slice(0, 120) : String(e)}"`,
    );
    return json({
      ok: false,
      fallback: true,
      message: "지금은 캡처를 읽지 못했어요. 아래에 숫자를 직접 적어 주세요.",
    });
  }
}
