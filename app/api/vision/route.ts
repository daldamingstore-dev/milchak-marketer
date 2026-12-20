import { gateActiveUser } from "@/lib/entitlement";
import { readImage } from "@/lib/ai/image";
import { readCapture, visionAvailable } from "@/lib/ai/vision";
import { getRemaining, limitMessageFor, logUsage } from "@/lib/usage";

// 캡처 사진 자동 입력(Gemini 멀티모달).
// POST { kind: "stats" | "profile", image: dataURL }
// → stats:   { ok, reading: { channel, views, inquiries, period } }
// → profile: { ok, reading: { channel, value, businessName } }
// → onboard: { ok, reading: { uploadsWeek, views30, inquiries30, profileText } }
// 플랜 한도에서 1회로 셉니다. 읽지 못하면 ok:false 와 안내 문구(화면은 직접 입력으로 계속).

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
  const kind =
    body.kind === "stats" || body.kind === "profile" || body.kind === "onboard"
      ? body.kind
      : null;
  const image = readImage(body.image);
  if (!kind || !image) {
    return json(
      { ok: false, message: "사진은 JPG·PNG·WEBP 3MB 이하만 올릴 수 있어요." },
      400,
    );
  }
  if (!visionAvailable()) {
    return json({
      ok: false,
      message: "지금 AI 설정에서는 사진을 읽을 수 없어요. 직접 입력해 주세요.",
    });
  }

  const { remaining } = await getRemaining(gate.userId, gate.entitlement);
  if (remaining <= 0)
    return json({ ok: false, limitReached: true, message: limitMessageFor(gate.entitlement) });

  const run =
    kind === "stats"
      ? await readCapture("stats", image)
      : kind === "profile"
        ? await readCapture("profile", image)
        : await readCapture("onboard", image);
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
      message: "사진을 읽지 못했어요. 숫자·주소를 직접 입력해 주세요.",
    });
  }
  return json({
    ok: true,
    reading: run.value,
    remaining: Math.max(0, remaining - 1),
  });
}
