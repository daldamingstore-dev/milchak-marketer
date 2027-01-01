// 밀착 코치 밀착코치: 질문 임베딩 → match_contents 로 근거 5건 → 그 글만 근거로 2~3문장 답.
// 서버에서만 import 합니다. 키·모델은 process.env 에서만 읽습니다.
import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  embedQuery,
  readEmbeddingConfig,
  toVectorLiteral,
} from "@/lib/ai/embedding";
import { callLlm, LlmError } from "@/lib/ai/llm";
import { extractJson } from "@/lib/ai/schema";
import { readLatestMatrix } from "@/lib/latestDiagnosis";
import { matrixText } from "@/lib/matrix";
import type { ChatResponse, ChatSource } from "@/types";

export const QUESTION_MAX_LENGTH = 300;

const MATCH_COUNT = 5;
// 이 값보다 덜 비슷한 글은 근거로 쓰지 않습니다(시험 질문 5개로 정한 값, 데이터가 늘면 다시 맞춤).
const MIN_SIMILARITY = 0.62;
const EMBED_TIMEOUT_MS = 8_000;
const SEARCH_TIMEOUT_MS = 5_000;
const GENERATE_TIMEOUT_MS = 20_000;
const MAX_ATTEMPTS = 2;

export const ANSWER_NO_HITS =
  "관련 글을 찾지 못했습니다. 가게 기록에 있는 내용으로 다시 물어봐 주세요.";
export const ANSWER_FAILED =
  "지금은 답을 만들지 못했어요. 잠시 뒤 다시 물어봐 주세요.";
export const ANSWER_NO_BRAND =
  "가게 정보를 먼저 만들어 주세요. 인터뷰를 마치면 물어볼 수 있어요.";
export const ANSWER_TOO_LONG = `질문은 1~${QUESTION_MAX_LENGTH}자로 적어 주세요.`;

const CHAT_SYSTEM_PROMPT = `당신은 동네 가게 사장님을 돕는 '밀착 코치'입니다.
아래에 주어진 [근거 글]과 [우리 가게 채널 처방]만 보고 사장님의 질문에 답합니다.

[규칙]
1) 근거로 답한다. 있으면 제목과 날짜를 들어 알려 준다.
2) 지어내지 않는다. 글에 없는 할인·가격·이벤트·채용·배달·영업시간은 쓰지 않는다.
3) 없으면 '찾지 못했다'고 답한다. 억지로 끌어오지 않는다.
4) 개수를 단정하지 않는다. '총 N건'이라고 말하지 않는다(5건만 뽑은 것이다).
5) 한국어 2~3문장. 짧게.
6) [1] 같은 글 번호를 답에 쓰지 않는다.
7) 말투는 사장님께 말하듯 정중하고 담백하게.
8) [우리 가게 채널 처방]이 있으면 채널·홍보·글 올리기 질문에 그 1·2·3순위와 처방을 우선 반영한다. 순위를 바꾸거나 없는 채널을 권하지 않는다.
9) [우리 가게 비즈니스 캔버스]가 있으면 고객의 아픈 고민·원하는 결과·한 끗 차별점·재방문 장치를 우선 반영한다. 캔버스에 없는 사실은 만들지 않는다.
10) 밀착마케터 프롬프트 v1: "안녕하세요" 같은 인사말로 시작하지 않는다. 기억 카드·근거 글에 없는 숫자·후기·가격은 지어내지 않는다. 어려운 마케팅 용어와 긴 대시(—)를 쓰지 않고, 초보 사장님도 바로 실행할 수 있는 쉽고 살아 있는 구어체로 답한다. (밀착마케터 프롬프트 v1의 3·6번과 같은 기준이다.)

[참고]
- 질문하는 사람은 이 가게 사장님이다. 손님에게 하듯 "매장으로 문의해 주세요"라고 하지 않는다.
- 2~3문장 안에 담도록, 가장 관련 있는 글 1~3개만 골라 든다. 글 목록을 늘어놓지 않는다.

[출력]
JSON 하나만 출력한다. 다른 글은 쓰지 않는다.
{"found": true 또는 false, "answer": "2~3문장 답", "used": [답에 실제로 쓴 근거 글 번호]}
- 근거 글로 답할 수 없으면 found=false, used=[], answer에는 기록에서 찾지 못했다는 말을 쓴다.
- 채널 처방만으로 답했다면 found=true, used=[] 로 쓴다.
- used에는 answer에 실제로 내용을 가져온 글 번호만 넣는다.`;

interface Hit {
  type: "content" | "case";
  id: number;
  title: string;
  date: string; // content만 (YYYY-MM-DD)
  text: string;
  similarity: number;
}

type Outcome = "answer" | "refused" | "no_hits" | "fallback" | "too_long";

function emptyResponse(answer: string, fallback: boolean): ChatResponse {
  return {
    answer,
    sources: [],
    fallback,
    ms: { embed: 0, search: 0, generate: 0 },
    tokens: { input: 0, output: 0 },
  };
}

export function tooLongResponse(): ChatResponse {
  return emptyResponse(ANSWER_TOO_LONG, false);
}

/** AI를 부르지 않고 안내만 돌려줄 때(한도·가게 없음·로그인 필요) */
export function noticeResponse(answer: string): ChatResponse {
  return emptyResponse(answer, false);
}

/** match_contents 결과에 제목·날짜를 붙입니다. */
async function search(vector: number[], brandId: string): Promise<Hit[]> {
  const supabase = createServerSupabase();
  const { data, error } = await supabase
    .rpc("match_contents", {
      query_embedding: toVectorLiteral(vector),
      p_brand_id: brandId,
      match_count: MATCH_COUNT,
      min_similarity: MIN_SIMILARITY,
    })
    .abortSignal(AbortSignal.timeout(SEARCH_TIMEOUT_MS));
  if (error)
    throw new Error(`검색 실패: ${error.code ?? ""} ${error.message}`.trim());

  const rows = ((data ?? []) as Record<string, unknown>[])
    .filter(
      (r) => typeof r.similarity === "number" && r.similarity >= MIN_SIMILARITY,
    )
    .slice(0, MATCH_COUNT);
  if (!rows.length) return [];

  const contentIds = rows
    .filter((r) => r.source_type === "content")
    .map((r) => Number(r.source_id));
  const caseIds = rows
    .filter((r) => r.source_type === "case")
    .map((r) => Number(r.source_id));
  const [contents, cases] = await Promise.all([
    contentIds.length
      ? supabase
          .from("contents")
          .select("id, title, planned_at")
          .in("id", contentIds)
          .abortSignal(AbortSignal.timeout(SEARCH_TIMEOUT_MS))
      : Promise.resolve({ data: [], error: null }),
    caseIds.length
      ? supabase
          .from("cases")
          .select("id, industry, goal")
          .in("id", caseIds)
          .abortSignal(AbortSignal.timeout(SEARCH_TIMEOUT_MS))
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (contents.error)
    throw new Error(`제목 읽기 실패: ${contents.error.message}`);
  if (cases.error) throw new Error(`사례 읽기 실패: ${cases.error.message}`);

  const contentMap = new Map(
    (contents.data ?? []).map((c) => [Number(c.id), c]),
  );
  const caseMap = new Map((cases.data ?? []).map((c) => [Number(c.id), c]));

  return rows.map((r) => {
    const id = Number(r.source_id);
    const text = String(r.chunk_text ?? "");
    if (r.source_type === "case") {
      const c = caseMap.get(id);
      const title = c
        ? `${c.industry} 사례${c.goal ? ` · ${c.goal}` : ""}`
        : "익명 사례";
      return {
        type: "case",
        id,
        title,
        date: "",
        text,
        similarity: r.similarity as number,
      };
    }
    const c = contentMap.get(id);
    return {
      type: "content",
      id,
      title: (c?.title as string | undefined) ?? text.split("\n")[0],
      date: typeof c?.planned_at === "string" ? c.planned_at : "",
      text,
      similarity: r.similarity as number,
    };
  });
}

function buildUserPrompt(
  question: string,
  hits: Hit[],
  plan: string,
  retryReason?: string,
): string {
  const docs = hits
    .map((h, i) => {
      const head =
        h.type === "content"
          ? `[${i + 1}] 지난 글 · 제목: ${h.title} · 날짜: ${h.date || "알 수 없음"}`
          : `[${i + 1}] 익명 컨설팅 사례(다른 가게) · ${h.title}`;
      return `${head}\n${h.text}`;
    })
    .join("\n\n");
  return [
    plan
      ? `[우리 가게 채널 처방 · 비즈니스 캔버스] (최근 진단의 4방향 밀착 나침반 · 밀착 채널 매트릭스 · 비즈니스 캔버스)\n${plan}\n`
      : "",
    hits.length
      ? `[근거 글] (질문과 비슷한 글 ${hits.length}건만 뽑은 것입니다)`
      : "[근거 글] 없음",
    docs,
    "",
    `[질문]\n${question}`,
    retryReason
      ? `\n(앞선 답이 형식에 맞지 않았습니다: ${retryReason}. JSON 형식을 지켜 다시 답하세요.)`
      : "",
  ].join("\n");
}

interface Parsed {
  found: boolean;
  answer: string;
  used: number[];
}

function parseAnswer(
  raw: string,
  hitCount: number,
  planOnly = false,
): { ok: true; value: Parsed } | { ok: false; reason: string } {
  let obj: unknown;
  try {
    obj = extractJson(raw);
  } catch {
    return { ok: false, reason: "JSON이 아님" };
  }
  const o = obj as Record<string, unknown>;
  if (typeof o.answer !== "string" || !o.answer.trim())
    return { ok: false, reason: "answer가 비어 있음" };
  const used = Array.isArray(o.used)
    ? [
        ...new Set(
          o.used
            .map(Number)
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= hitCount),
        ),
      ]
    : [];
  // 규칙 6: 글 번호([1])가 섞여 오면 지웁니다.
  const answer = o.answer.replace(/\s*\[\d+\]/g, "").trim();
  const found = o.found !== false && (used.length > 0 || planOnly);
  return { ok: true, value: { found, answer, used: found ? used : [] } };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface CoachRun {
  response: ChatResponse;
  model: string;
  ms: number;
}

/** brandId: 로그인한 사용자의 가게. 그 가게 글 + 익명 사례에서만 찾습니다. extraPlan: 비즈니스 캔버스 프롬프트(선택) */
export async function askCoach(
  question: string,
  brandId: string,
  extraPlan = "",
): Promise<CoachRun> {
  const startedAt = Date.now();
  const ms = { embed: 0, search: 0, generate: 0 };
  const tokens = { input: 0, output: 0 };
  const chatModel = process.env.CHAT_MODEL?.trim() || undefined;
  let provider = process.env.LLM_PROVIDER || "gemini";
  let model = chatModel ?? process.env.LLM_MODEL ?? "-";
  let outcome: Outcome = "fallback";
  let reason = "";
  let hits: Hit[] = [];
  let response: ChatResponse;

  try {
    // 0) 최근 진단의 채널 처방(실패해도 계속)
    const planPromise = readLatestMatrix(brandId).then((m) =>
      m ? matrixText(m) : "",
    );

    // 1) 질문 임베딩 (질문이므로 RETRIEVAL_QUERY)
    let t = Date.now();
    const vector = await embedQuery(
      question,
      readEmbeddingConfig(),
      AbortSignal.timeout(EMBED_TIMEOUT_MS),
    );
    ms.embed = Date.now() - t;

    // 2) 검색
    t = Date.now();
    hits = await search(vector, brandId);
    ms.search = Date.now() - t;

    const plan = [await planPromise, extraPlan].filter(Boolean).join("\n\n");
    if (!hits.length && !plan) {
      // 근거 0건: AI를 부르지 않습니다(원가 방어).
      outcome = "no_hits";
      response = { ...emptyResponse(ANSWER_NO_HITS, false), ms };
    } else {
      // 3) 답 만들기
      t = Date.now();
      let parsed: Parsed | null = null;
      for (let attempt = 1; attempt <= MAX_ATTEMPTS && !parsed; attempt += 1) {
        try {
          const res = await callLlm({
            system: CHAT_SYSTEM_PROMPT,
            user: buildUserPrompt(question, hits, plan, reason || undefined),
            model: chatModel,
            signal: AbortSignal.timeout(
              Math.max(1, GENERATE_TIMEOUT_MS - (Date.now() - t)),
            ),
          });
          provider = res.provider;
          model = res.model;
          tokens.input += res.usage.input;
          tokens.output += res.usage.output;
          const checked = parseAnswer(res.text, hits.length, !!plan);
          if (checked.ok) parsed = checked.value;
          else reason = checked.reason;
        } catch (e) {
          const err =
            e instanceof LlmError ? e : new LlmError("알 수 없는 오류");
          tokens.input += err.usage.input;
          tokens.output += err.usage.output;
          reason = err.message;
          if (!err.retryable) break;
        }
      }
      ms.generate = Date.now() - t;

      if (!parsed) throw new Error(reason || "답을 만들지 못함");

      // 출처 카드는 AI가 실제로 인용한 글만
      const sources: ChatSource[] = parsed.used.map((n) => {
        const h = hits[n - 1];
        return {
          title: h.title,
          similarity: round2(h.similarity),
          type: h.type,
        };
      });
      outcome = parsed.found ? "answer" : "refused";
      response = {
        answer: parsed.answer,
        sources,
        fallback: false,
        ms,
        tokens,
      };
      reason = "";
    }
  } catch (e) {
    outcome = "fallback";
    reason = e instanceof Error ? e.message : String(e);
    response = { ...emptyResponse(ANSWER_FAILED, true), ms, tokens };
  }

  // 원가·속도 기록용 한 줄 (키·질문 내용은 남기지 않음). CLAUDE.md의 COST.md 규칙 참고.
  const totalMs = Date.now() - startedAt;
  console.log(
    `[chat] provider=${provider} model=${model} tokens_in=${tokens.input} tokens_out=${tokens.output} ms=${totalMs} embed_ms=${ms.embed} search_ms=${ms.search} generate_ms=${ms.generate} hits=${hits.length} cited=${response.sources.length} result=${outcome}${reason ? ` reason="${reason}"` : ""}`,
  );
  return { response, model, ms: totalMs };
}

export function logTooLong(length: number): void {
  console.log(
    `[chat] tokens_in=0 tokens_out=0 ms=0 result=invalid_length length=${length}`,
  );
}
