import { gateActiveUser } from "@/lib/entitlement";
import { analyzeQuick, readLinkPreview } from "@/lib/ai/quick";
import {
  analyzeQuickByRules,
  detectQuickChannel,
  quickChannelLabel,
} from "@/lib/quick";
import { getRemaining, limitMessageFor, logUsage } from "@/lib/usage";
import type { QuickResponse } from "@/types";

// 가게 링크 30초 진단: 네이버 플레이스·인스타·구글 주소(또는 붙여넣은 글)로
// 유입·신뢰·전환 보완점을 짚습니다.
// POST { url?, text? } → { ok, result, fallback, channel, channelLabel, notice, remaining }
// 링크에서 읽을 게 없고 붙여넣은 글도 없으면 needText:true 로 안내만 돌려줍니다.

const json = (body: QuickResponse, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const cleanInput = (v: unknown, max: number): string =>
  typeof v === "string"
    ? Array.from(v.trim()).slice(0, max).join("")
    : "";

function validUrl(raw: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const gate = await gateActiveUser(request);
  if (!gate.ok) return gate.response;

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 아래에서 400
  }
  const rawUrl = cleanInput(body.url, 500);
  const text = cleanInput(body.text, 2000);
  const url = rawUrl ? (validUrl(rawUrl) ? rawUrl : "") : "";
  if (!url && text.replace(/\s/g, "").length < 5) {
    return json(
      {
        ok: false,
        message: "네이버 플레이스·인스타그램 주소나 프로필 글을 넣어 주세요.",
      },
      400,
    );
  }

  const channel = detectQuickChannel(url || rawUrl, text);
  const channelLabel = quickChannelLabel(channel);

  // 링크 미리보기는 허용된 주소(네이버·인스타·구글)만 읽습니다.
  const preview = url ? await readLinkPreview(url) : null;
  const readableText = [
    text,
    preview?.ok ? `${preview.title}\n${preview.description}` : "",
  ]
    .filter(Boolean)
    .join("\n")
    .trim();

  if (!readableText) {
    return json({
      ok: true,
      needText: true,
      channel,
      channelLabel,
      notice:
        preview?.note ||
        "프로필 소개글이나 최근 글을 붙여넣으면 30초 만에 짚어 드려요.",
    });
  }

  const { remaining } = await getRemaining(gate.userId, gate.entitlement);
  if (remaining <= 0) {
    console.log(`[quick] tokens_in=0 tokens_out=0 ms=0 result=limit_reached`);
    const limitMsg = limitMessageFor(gate.entitlement);
    const result = analyzeQuickByRules(readableText, channel, {
      hasUrl: !!url,
      urlRead: !!preview?.ok,
    });
    return json({
      ok: true,
      result,
      fallback: true,
      channel,
      channelLabel,
      limitReached: true,
      remaining: 0,
      notice: limitMsg,
      message: `${limitMsg} 지금은 기본 점검표로 대신 짚었어요.`,
    });
  }

  const run = await analyzeQuick({ channel, url, text, preview });
  await logUsage({
    userId: gate.userId,
    kind: "quick",
    model: run.model,
    inputTokens: run.usage.input,
    outputTokens: run.usage.output,
    ms: run.ms,
    ok: !run.fallback,
    fallback: run.fallback,
  });

  const result = { ...run.result };
  const extraNotices: string[] = [];
  if (preview && !preview.ok && !result.notices.some((n) => n.includes("링크"))) {
    extraNotices.push(preview.note);
  }
  if (preview?.ok && !text) {
    extraNotices.push(
      "링크에서 읽은 제목·설명만으로 짚었어요. 프로필 글을 붙여넣으면 더 정확해요.",
    );
  }
  if (!run.fallback && preview && !preview.ok) {
    result.notices = [...result.notices, ...extraNotices].slice(0, 3);
  } else if (extraNotices.length) {
    result.notices = [...result.notices, ...extraNotices].slice(0, 3);
  }

  return json({
    ok: true,
    result,
    fallback: run.fallback,
    channel,
    channelLabel,
    notice: preview?.note,
    remaining: Math.max(0, remaining - 1),
    limitReached: false,
  });
}
