import { gateActiveUser } from "@/lib/entitlement";
import { readImage } from "@/lib/ai/image";
import { readMemoryLine, visionAvailable } from "@/lib/ai/vision";
import { getRemaining, limitMessageFor, logUsage } from "@/lib/usage";

// 내 가게 기억 카드 · 후기/DM 캡처 1장 → 핵심 1줄 자동 추출 (2027-01-01 P4)
// POST { image: dataURL } → { ok: true, line, kind: "review" | "faq" | "praise", remaining }
// 못 읽으면 { ok: false, message } · 이때는 usage_logs.ok=false 로 남아 AI 한도를 깎지 않습니다.
// 이용권 확인(gateActiveUser)과 AI 한도 확인은 기존 vision API 와 같은 규칙입니다.

const json = (body: unknown, status = 200) =>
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
  const image = readImage(body.image);
  if (!image) {
    return json(
      { ok: false, message: "사진은 JPG·PNG·WEBP 3MB 이하만 올릴 수 있어요." },
      400,
    );
  }
  if (!visionAvailable()) {
    return json({
      ok: false,
      message: "지금 AI 설정에서는 사진을 읽을 수 없어요. 한 줄로 직접 적어 주세요.",
    });
  }

  const { remaining } = await getRemaining(gate.userId, gate.entitlement);
  if (remaining <= 0)
    return json({ ok: false, limitReached: true, message: limitMessageFor(gate.entitlement) });

  const run = await readMemoryLine(image);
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
      message: "후기·질문을 찾지 못했어요. 한 줄로 직접 적어 주세요.",
    });
  }
  return json({
    ok: true,
    line: run.value.line,
    kind: run.value.kind,
    remaining: Math.max(0, remaining - 1),
  });
}
