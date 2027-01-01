import { gateActiveUser } from "@/lib/entitlement";
import { readImage } from "@/lib/ai/image";
import { generatePhotoCopy } from "@/lib/ai/photoCopy";
import { visionAvailable } from "@/lib/ai/vision";
import { readServerRedesignBlock } from "@/lib/redesignServer";
import {
  buildFallbackCards,
  buildFallbackImagePrompt,
  buildFallbackPhotoCopy,
  cleanPhotoInput,
} from "@/lib/photoCopy";
import { getRemaining, limitMessageFor, logUsage } from "@/lib/usage";
import type { PhotoCopyResponse } from "@/types";

// 사진 1장(또는 한 줄 메모) → 인스타·블로그(1,200자+)·플레이스 소식·당근 소식 + 카드뉴스 문구.
// POST { image?: dataURL, memo?, brandName?, place?, contact? }
// → { ok, copy, cards, imagePrompt, fallback, notices, remaining }
// 사진은 AI에 보낼 때만 쓰고 저장하지 않습니다. AI가 실패하면 기본 틀로 ok:true.

const json = (body: PhotoCopyResponse, status = 200) =>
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
  const hasImageField =
    typeof body.image === "string" && body.image.trim().length > 0;
  const image = hasImageField ? readImage(body.image) : null;
  if (hasImageField && !image) {
    return json(
      { ok: false, message: "사진은 JPG·PNG·WEBP 3MB 이하만 올릴 수 있어요." },
      400,
    );
  }
  const input = {
    memo: cleanPhotoInput(body.memo, 500),
    brandName: cleanPhotoInput(body.brandName, 40),
    place: cleanPhotoInput(body.place, 60),
    contact: cleanPhotoInput(body.contact, 60),
  };
  // v1 프롬프트 슬롯(내 가게 기억 카드 · 최근 캡처 수치 · 비즈니스 DNA · 오늘 재료 · 재설계 · 매트릭스 체크)
  // ⑦ 재진단 · 다음 전략 재설계: 클라이언트 블록(캡처 수치·주간 AI 피드백 포함) 우선, 없으면 서버 Before/After 재계산
  const clientRedesign = cleanPhotoInput(body.redesign, 1400);
  const redesignBlock =
    clientRedesign || (await readServerRedesignBlock(gate.token));
  const ctx = {
    storeMemory: cleanPhotoInput(body.storeMemory, 2000),
    recentMetrics: cleanPhotoInput(body.recentMetrics, 1200),
    businessDna: cleanPhotoInput(body.businessDna, 400),
    todayInput: cleanPhotoInput(body.todayInput, 500),
    redesign: redesignBlock,
    matrixCheck: cleanPhotoInput(body.matrixCheckSummary, 700),
  };
  if (!image && input.memo.length < 2) {
    return json(
      { ok: false, message: "사진 1장을 올리거나 한 줄 메모를 적어 주세요." },
      400,
    );
  }

  const canReadImage = !!image && visionAvailable();
  const fallbackNotices: string[] = [];
  if (image && !canReadImage) {
    fallbackNotices.push(
      "지금 AI 설정에서는 사진을 읽지 못해 메모·가게 정보만으로 만들었어요.",
    );
  }

  const { remaining } = await getRemaining(gate.userId, gate.entitlement);
  if (remaining <= 0) {
    console.log(`[photo] tokens_in=0 tokens_out=0 ms=0 result=limit_reached`);
    const limitMsg = limitMessageFor(gate.entitlement);
    return json({
      ok: true,
      copy: buildFallbackPhotoCopy(input),
      cards: buildFallbackCards(input),
      imagePrompt: buildFallbackImagePrompt(input),
      fallback: true,
      notices: [
        `${limitMsg} 지금은 기본 틀로 대신 만들었어요.`,
        ...fallbackNotices,
      ],
      limitReached: true,
      remaining: 0,
      message: limitMsg,
    });
  }

  const run = await generatePhotoCopy(input, canReadImage ? image : null, ctx);
  await logUsage({
    userId: gate.userId,
    kind: "photo",
    model: run.model,
    inputTokens: run.usage.input,
    outputTokens: run.usage.output,
    ms: run.ms,
    ok: !run.fallback,
    fallback: run.fallback,
  });

  return json({
    ok: true,
    copy: run.copy,
    cards: run.cards,
    imagePrompt: run.imagePrompt,
    fallback: run.fallback,
    notices: [...run.notices, ...fallbackNotices].slice(0, 3),
    remaining: Math.max(0, remaining - 1),
    limitReached: false,
  });
}
