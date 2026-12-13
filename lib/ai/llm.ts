// LLM 공급자 어댑터. 서버에서만 import 합니다.
// 키·모델·공급자는 process.env 에서만 읽고, 모델 이름을 코드에 적지 않습니다.

export type LlmProvider = "gemini" | "openai" | "anthropic";

export interface LlmUsage {
  input: number;
  output: number;
}

export interface LlmResult {
  text: string;
  usage: LlmUsage;
  provider: LlmProvider;
  model: string;
}

export interface LlmRequest {
  system: string;
  user: string;
  signal?: AbortSignal;
  /** 기능별 모델(예: CHAT_MODEL). 비우면 LLM_MODEL */
  model?: string;
  /** 응답 JSON 구조(JSON Schema). Gemini 는 이 구조로만 답하게 강제하고, 다른 공급자는 무시합니다. */
  jsonSchema?: Record<string, unknown>;
  /** 함께 보낼 사진(base64, 머리말 없이). Gemini 만 읽고, 다른 공급자는 사진 없이 글만 보냅니다. */
  images?: LlmImage[];
}

export interface LlmImage {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  data: string;
}

/** 호출 실패. 메시지에는 키 값이 들어가지 않습니다. */
export class LlmError extends Error {
  constructor(
    message: string,
    /** 설정 오류(키·모델 없음)라 다시 시도해도 소용없는 경우 */
    readonly retryable = true,
    readonly usage: LlmUsage = { input: 0, output: 0 },
  ) {
    super(message);
    this.name = "LlmError";
  }
}

const PROVIDERS: LlmProvider[] = ["gemini", "openai", "anthropic"];
const MAX_OUTPUT_TOKENS = 16000;

export function readLlmConfig(modelOverride?: string) {
  const provider = (process.env.LLM_PROVIDER || "gemini").trim().toLowerCase();
  const apiKey = process.env.LLM_API_KEY?.trim();
  const model = modelOverride?.trim() || process.env.LLM_MODEL?.trim();

  if (!PROVIDERS.includes(provider as LlmProvider)) {
    throw new LlmError(`지원하지 않는 LLM_PROVIDER: ${provider}`, false);
  }
  if (!apiKey) throw new LlmError("LLM_API_KEY가 비어 있음", false);
  if (!model) throw new LlmError("LLM_MODEL이 비어 있음", false);
  return { provider: provider as LlmProvider, apiKey, model };
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    // 응답 본문은 로그에 남기지 않음(요청 내용이 섞일 수 있음). 상태 코드만.
    throw new LlmError(
      `HTTP ${res.status}`,
      res.status === 429 || res.status >= 500,
    );
  }
  return (await res.json()) as Record<string, unknown>;
}

const num = (v: unknown) => (typeof v === "number" ? v : 0);

async function callGemini(
  { system, user, signal, jsonSchema, images }: LlmRequest,
  apiKey: string,
  model: string,
): Promise<Omit<LlmResult, "provider" | "model">> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const data = await postJson(
    url,
    { "x-goog-api-key": apiKey },
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [
        {
          role: "user",
          parts: [
            ...(images ?? []).map((img) => ({
              inlineData: { mimeType: img.mimeType, data: img.data },
            })),
            { text: user },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        ...(jsonSchema ? { responseJsonSchema: jsonSchema } : {}),
        maxOutputTokens: MAX_OUTPUT_TOKENS,
      },
    },
    signal,
  );

  const meta = (data.usageMetadata ?? {}) as Record<string, unknown>;
  const usage = {
    input: num(meta.promptTokenCount),
    output: num(meta.candidatesTokenCount) + num(meta.thoughtsTokenCount),
  };
  const candidate = (
    data.candidates as Record<string, unknown>[] | undefined
  )?.[0];
  const parts = ((candidate?.content as Record<string, unknown> | undefined)
    ?.parts ?? []) as { text?: string; thought?: boolean }[];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("");
  if (!text) {
    throw new LlmError(
      `빈 응답 (finishReason: ${String(candidate?.finishReason)})`,
      true,
      usage,
    );
  }
  return { text, usage };
}

async function callOpenAI(
  { system, user, signal }: LlmRequest,
  apiKey: string,
  model: string,
): Promise<Omit<LlmResult, "provider" | "model">> {
  const data = await postJson(
    "https://api.openai.com/v1/chat/completions",
    { authorization: `Bearer ${apiKey}` },
    {
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
    },
    signal,
  );

  const u = (data.usage ?? {}) as Record<string, unknown>;
  const usage = {
    input: num(u.prompt_tokens),
    output: num(u.completion_tokens),
  };
  const choice = (data.choices as Record<string, unknown>[] | undefined)?.[0];
  const message = (choice?.message ?? {}) as Record<string, unknown>;
  const text = typeof message.content === "string" ? message.content : "";
  if (!text) {
    throw new LlmError(
      `빈 응답 (finish_reason: ${String(choice?.finish_reason)})`,
      true,
      usage,
    );
  }
  return { text, usage };
}

async function callAnthropic(
  { system, user, signal }: LlmRequest,
  apiKey: string,
  model: string,
): Promise<Omit<LlmResult, "provider" | "model">> {
  const data = await postJson(
    "https://api.anthropic.com/v1/messages",
    { "x-api-key": apiKey, "anthropic-version": "2026-10-21" },
    {
      model,
      max_tokens: MAX_OUTPUT_TOKENS,
      system,
      messages: [{ role: "user", content: user }],
    },
    signal,
  );

  const u = (data.usage ?? {}) as Record<string, unknown>;
  const usage = {
    input:
      num(u.input_tokens) +
      num(u.cache_creation_input_tokens) +
      num(u.cache_read_input_tokens),
    output: num(u.output_tokens),
  };
  if (data.stop_reason === "refusal") {
    throw new LlmError("모델이 요청을 거절함 (refusal)", false, usage);
  }
  const blocks = (data.content ?? []) as { type?: string; text?: string }[];
  const text = blocks
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("");
  if (!text) {
    throw new LlmError(
      `빈 응답 (stop_reason: ${String(data.stop_reason)})`,
      true,
      usage,
    );
  }
  return { text, usage };
}

/** 설정된 공급자로 한 번 호출합니다. 실패하면 LlmError를 던집니다. */
export async function callLlm(req: LlmRequest): Promise<LlmResult> {
  const { provider, apiKey, model } = readLlmConfig(req.model);
  const call =
    provider === "gemini"
      ? callGemini
      : provider === "openai"
        ? callOpenAI
        : callAnthropic;
  try {
    const out = await call(req, apiKey, model);
    return { ...out, provider, model };
  } catch (e) {
    if (e instanceof LlmError) throw e;
    if (req.signal?.aborted) throw new LlmError("타임아웃", false);
    throw new LlmError("네트워크 오류");
  }
}
