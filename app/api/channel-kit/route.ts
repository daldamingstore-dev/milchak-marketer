import { gateActiveUser } from "@/lib/entitlement";
import { generateChannelKit } from "@/lib/ai/channelKit";
import {
  buildFallbackKit,
  cleanText,
  isKitChannel,
} from "@/lib/channelKit";
import { buildCheckupContext } from "@/lib/checkupContext";
import { readLatestCheckupProfile } from "@/lib/checkupServer";
import { normalizeLeanCanvas } from "@/lib/leanCanvas";
import { getRemaining, limitMessageFor, logUsage } from "@/lib/usage";
import type { ChannelKitInput, ChannelKitResponse } from "@/types";

// 채널 3초 최적화: 재료 3칸(누구·불편·해결 숫자) → 소개글·키워드·소식글·예약 안내.
// POST { channel, who, pain, proof, brandName?, area?, leanCanvas? }
// → { ok, result, fallback, remaining, limitReached?, message? }
// - /checkup Step 4 비즈니스 캔버스(leanCanvas)가 있으면 프롬프트에 반영합니다.
//   요청에 없으면 최근 /checkup 기록(checkups.profile)에서 읽어 보태요.
// - AI가 실패해도 기본 문구 틀로 ok:true 를 돌려줍니다.

const json = (body: ChannelKitResponse, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  const gate = await gateActiveUser(request);
  if (!gate.ok) return gate.response;

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래에서 400
  }
  if (!isKitChannel(body.channel)) {
    return json({ ok: false, message: "채널을 먼저 골라 주세요." }, 400);
  }
  const leanFromBody = normalizeLeanCanvas(body.leanCanvas);
  const input: ChannelKitInput = {
    channel: body.channel,
    who: cleanText(body.who, 120),
    pain: cleanText(body.pain, 120),
    proof: cleanText(body.proof, 120),
    brandName: cleanText(body.brandName, 40),
    area: cleanText(body.area, 30),
    leanCanvas: leanFromBody,
  };
  if (!input.who || !input.pain || !input.proof) {
    return json(
      { ok: false, message: "누구·불편·해결 숫자 3칸을 모두 적어 주세요." },
      400,
    );
  }

  // 비즈니스 캔버스 프롬프트: 요청에 없으면 최근 /checkup 기록에서 읽습니다(100점 진단 점수 포함).
  let canvasContext = "";
  if (leanFromBody) {
    canvasContext = buildCheckupContext({ industry: "", inflowType: "", strengthType: "", leanCanvas: leanFromBody }).text;
  } else {
    const latest = await readLatestCheckupProfile(gate.token);
    canvasContext = latest
      ? buildCheckupContext(latest.profile, latest.scores).text
      : "";
  }

  const { remaining } = await getRemaining(gate.userId, gate.entitlement);
  if (remaining <= 0) {
    console.log(`[channel] tokens_in=0 tokens_out=0 ms=0 result=limit_reached`);
    const limitMsg = limitMessageFor(gate.entitlement);
    return json({
      ok: true,
      result: buildFallbackKit(input),
      fallback: true,
      limitReached: true,
      remaining: 0,
      message: `${limitMsg} 지금은 기본 문구 틀로 대신 만들었어요.`,
    });
  }

  const run = await generateChannelKit(input, canvasContext);
  await logUsage({
    userId: gate.userId,
    kind: "channel",
    model: run.model,
    inputTokens: run.usage.input,
    outputTokens: run.usage.output,
    ms: run.ms,
    ok: !run.fallback,
    fallback: run.fallback,
  });
  return json({
    ok: true,
    result: run.result,
    fallback: run.fallback,
    remaining: Math.max(0, remaining - 1),
    limitReached: false,
    message: run.fallback
      ? "AI가 지금 문구를 다듬지 못해 기본 틀로 만들었어요. 문장을 다듬어 보세요."
      : undefined,
  });
}
