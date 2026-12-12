// Gemini 임베딩. 키·모델·차원은 process.env 에서만 읽습니다.
// 글을 저장할 때는 embedDocument(RETRIEVAL_DOCUMENT), 검색 질문은 embedQuery(RETRIEVAL_QUERY).
// 둘을 섞으면 오류 없이 검색 품질만 떨어지므로 반드시 구분해서 씁니다.
// (scripts/embed.ts 에서 Node로 직접 실행하므로 "server-only"·"@/" 경로를 쓰지 않습니다.)

export type EmbedTask = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

export interface EmbeddingConfig {
  apiKey: string;
  model: string;
  dim: number;
}

/** 실패 정보. 메시지에 키 값은 넣지 않습니다. */
export class EmbedError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = "EmbedError";
    this.status = status;
  }
}

export function readEmbeddingConfig(opts: { requireKey?: boolean } = {}): EmbeddingConfig {
  const apiKey = process.env.LLM_API_KEY?.trim() ?? "";
  const model = process.env.EMBEDDING_MODEL?.trim() ?? "";
  const dim = Number(process.env.EMBEDDING_DIM);
  if (opts.requireKey !== false && !apiKey) throw new EmbedError("LLM_API_KEY가 비어 있음");
  if (!model) throw new EmbedError("EMBEDDING_MODEL이 비어 있음");
  if (!Number.isInteger(dim) || dim <= 0) throw new EmbedError("EMBEDDING_DIM이 올바른 정수가 아님");
  return { apiKey, model, dim };
}

/** L2 노름 */
export function l2norm(v: number[]): number {
  return Math.sqrt(v.reduce((s, x) => s + x * x, 0));
}

/** 길이 1로 맞춤. 3072보다 작은 차원은 API가 정규화하지 않아 직접 해야 코사인 검색이 맞습니다. */
export function normalize(v: number[]): number[] {
  const n = l2norm(v);
  return n > 0 ? v.map((x) => x / n) : v;
}

/** pgvector 입력 형식: '[0.021,-0.113,...]' */
export function toVectorLiteral(v: number[]): string {
  return `[${v.join(",")}]`;
}

export async function embedText(
  text: string,
  task: EmbedTask,
  config: EmbeddingConfig = readEmbeddingConfig(),
  signal?: AbortSignal,
): Promise<number[]> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:embedContent`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": config.apiKey },
      body: JSON.stringify({
        model: `models/${config.model}`,
        content: { parts: [{ text }] },
        taskType: task,
        outputDimensionality: config.dim,
      }),
      signal,
    });
  } catch {
    throw new EmbedError(signal?.aborted ? "타임아웃" : "네트워크 오류");
  }
  if (!res.ok) throw new EmbedError(`HTTP ${res.status}`, res.status);

  const data = (await res.json()) as { embedding?: { values?: unknown } };
  const values = data.embedding?.values;
  if (!Array.isArray(values) || !values.every((x) => typeof x === "number")) {
    throw new EmbedError("응답에 embedding.values가 없음");
  }
  if (values.length !== config.dim) {
    throw new EmbedError(`차원이 다름: ${values.length} (기대 ${config.dim})`);
  }
  return normalize(values as number[]);
}

export const embedDocument = (text: string, config?: EmbeddingConfig, signal?: AbortSignal) =>
  embedText(text, "RETRIEVAL_DOCUMENT", config, signal);

export const embedQuery = (text: string, config?: EmbeddingConfig, signal?: AbortSignal) =>
  embedText(text, "RETRIEVAL_QUERY", config, signal);
