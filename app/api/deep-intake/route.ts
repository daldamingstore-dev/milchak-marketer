import { ensureBrandForUser } from "@/lib/ensureBrand";
import { getUserFromRequest } from "@/lib/supabase/auth";

// 심층 질문지(23문항) 제출 접수.
// POST { answers: { q01Brand, q02Industry, q02IndustryEtc, q02Area, q03Products, ... } }
// → { ok, brandId, ready }   ready=false 면 가게 정보가 아직 없어 AI 가게 확인이 필요합니다.
// - 질문지 답은 브라우저가 localStorage 에 저장하고 /api/state 로 서버에 올립니다.
//   이 API 는 '제출했다'는 사실로 brands 기본 행을 만들어, 쿠폰 체험 회원도
//   /interview 없이 AI 코치·주간 글감을 바로 쓸 수 있게 합니다.
// - 답 원문은 저장하지 않고 brands 를 만들 최소값(이름·업종·지역·대표 상품)만 씁니다.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const ETC_VALUES = new Set(["기타:", "기타(직접 입력)"]);

function text(v: unknown, max: number): string {
  return typeof v === "string" ? Array.from(v.trim()).slice(0, max).join("") : "";
}

function pick(v: unknown, etc: unknown, max: number): string {
  const s = text(v, max);
  if (ETC_VALUES.has(s)) return text(etc, max);
  return s;
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return json({ ok: false, message: "로그인이 필요해요." }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    // 답이 비어 있어도 가입 정보로 기본 가게를 만들 수 있으므로 계속합니다.
  }
  const raw = body.answers;
  const answers =
    raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};

  const hints = {
    name: text(answers.q01Brand, 50),
    industry: pick(answers.q02Industry, answers.q02IndustryEtc, 30),
    area: text(answers.q02Area, 50),
    q1: text(answers.q03Products, 500),
  };

  const brandId = await ensureBrandForUser(user.id, hints);
  console.log(`[deep-intake] 제출 접수 brand=${brandId ? "y" : "n"}`);
  return json({ ok: true, brandId, ready: !!brandId });
}
