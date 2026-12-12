// cases + 발행된 contents 를 임베딩해 content_embeddings 에 넣습니다.
//
//   npm run embed -- --dry-run   호출 없이 건수·예상 토큰·예상 원가만
//   npm run embed                실제 실행 (같은 해시는 건너뜀 → 다시 돌리면 이어서 끝남)
//   npm run embed -- --check     넣은 결과 검사(건수·누락·dim/model 종류·L2 노름)
//
// 비밀 키는 process.env 로만 읽고 어떤 경우에도 출력하지 않습니다.

import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import {
  EmbedError,
  embedDocument,
  l2norm,
  readEmbeddingConfig,
  toVectorLiteral,
} from "../lib/ai/embedding.ts";

const RATE_PER_MIN = 85;
const SAVE_EVERY = 50;
const CALL_TIMEOUT_MS = 20_000;
// 예상 원가용 (gemini-embedding-001 유료 단가, $/100만 입력 토큰). 바뀔 수 있으니 실행 전 확인하세요.
const PRICE_PER_M_USD = 0.15;
const KRW_PER_USD = 1400;

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const CHECK = args.has("--check");

type SourceType = "case" | "content";

interface Item {
  sourceType: SourceType;
  sourceId: number;
  brandId: string | null;
  text: string;
  hash: string;
}

interface Row {
  source_type: SourceType;
  source_id: number;
  brand_id: string | null;
  chunk_text: string;
  content_hash: string;
  model: string;
  dim: number;
  embedding: string;
}

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const line = (s = "") => console.log(s);

function requireEnv(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) {
    console.error(`환경 변수 ${name}가 비어 있습니다. .env.local을 확인하세요.`);
    process.exit(1);
  }
  return v;
}

const supabase = createClient(
  requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
  requireEnv("SUPABASE_SECRET_KEY"),
  { auth: { persistSession: false, autoRefreshToken: false } },
);

// ---------- 원문 모으기 ----------

function caseText(c: Record<string, unknown>): string {
  const part = (label: string, v: unknown) =>
    typeof v === "string" && v.trim() ? `${label}: ${v.trim()}` : "";
  return [
    part("업종", c.industry),
    part("목표", c.goal),
    part("고민", c.pain),
    part("한 일", c.action),
    part("결과", c.result),
    part("말투", c.tone_note),
  ]
    .filter(Boolean)
    .join("\n");
}

function contentText(c: Record<string, unknown>): string {
  const tags = Array.isArray(c.hashtags) && c.hashtags.length
    ? `\n${(c.hashtags as string[]).map((t) => `#${t}`).join(" ")}`
    : "";
  return `${String(c.title ?? "").trim()}\n${String(c.body ?? "").trim()}${tags}`.trim();
}

async function loadItems(): Promise<Item[]> {
  const [cases, contents] = await Promise.all([
    supabase.from("cases").select("id, industry, goal, pain, action, result, tone_note, brand_id").order("id"),
    supabase.from("contents").select("id, brand_id, title, body, hashtags").eq("status", "발행됨").order("id"),
  ]);
  if (cases.error) throw new Error(`cases 읽기 실패: ${cases.error.message}`);
  if (contents.error) throw new Error(`contents 읽기 실패: ${contents.error.message}`);

  const items: Item[] = [];
  for (const c of cases.data ?? []) {
    const text = caseText(c);
    items.push({ sourceType: "case", sourceId: c.id, brandId: c.brand_id ?? null, text, hash: sha256(text) });
  }
  for (const c of contents.data ?? []) {
    const text = contentText(c);
    items.push({ sourceType: "content", sourceId: c.id, brandId: c.brand_id ?? null, text, hash: sha256(text) });
  }
  return items;
}

async function loadExistingHashes(model: string, dim: number): Promise<Set<string>> {
  const set = new Set<string>();
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from("content_embeddings")
      .select("content_hash")
      .eq("model", model)
      .eq("dim", dim)
      .range(from, from + page - 1);
    if (error) throw new Error(`content_embeddings 읽기 실패: ${error.message}`);
    for (const r of data ?? []) set.add(r.content_hash);
    if (!data || data.length < page) break;
  }
  return set;
}

// 한글 1자 ≈ 1토큰으로 보는 보수적(넉넉한) 추정
const estimateTokens = (text: string) => Array.from(text).length;

// ---------- 분당 호출 제한 ----------

const callTimes: number[] = [];
function remainingThisMinute(): number {
  const now = Date.now();
  while (callTimes.length && now - callTimes[0] >= 60_000) callTimes.shift();
  return RATE_PER_MIN - callTimes.length;
}
async function waitForSlot(): Promise<void> {
  while (remainingThisMinute() <= 0) {
    const waitMs = 60_000 - (Date.now() - callTimes[0]) + 50;
    line(`  · 분당 ${RATE_PER_MIN}회에 도달 → ${Math.ceil(waitMs / 1000)}초 대기`);
    await sleep(waitMs);
  }
  callTimes.push(Date.now());
}

// ---------- 저장 ----------

const failures: { item: Item; reason: string }[] = [];
let buffer: { item: Item; row: Row }[] = [];
let saved = 0;

async function flush(): Promise<void> {
  if (!buffer.length) return;
  const batch = buffer;
  buffer = [];
  const { error } = await supabase.from("content_embeddings").insert(batch.map((b) => b.row));
  if (error) {
    for (const b of batch) failures.push({ item: b.item, reason: `저장 실패: ${error.message}` });
    line(`  ✗ ${batch.length}건 저장 실패: ${error.message}`);
  } else {
    saved += batch.length;
    line(`  ✓ ${batch.length}건 저장 (누적 ${saved}건)`);
  }
}

// ---------- 모드 ----------

function printTable(rows: string[][]): void {
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => Array.from(r[i]).length)));
  for (const [n, r] of rows.entries()) {
    line("| " + r.map((c, i) => c + " ".repeat(widths[i] - Array.from(c).length)).join(" | ") + " |");
    if (n === 0) line("|" + widths.map((w) => "-".repeat(w + 2)).join("|") + "|");
  }
}

async function dryRun(): Promise<void> {
  const config = readEmbeddingConfig({ requireKey: false });
  const items = await loadItems();
  const existing = await loadExistingHashes(config.model, config.dim);

  const rows = [["구분", "대상", "이미 있음", "새로 임베딩", "예상 토큰", "예상 원가(원)"]];
  let totalNew = 0;
  let totalTokens = 0;
  for (const type of ["case", "content"] as SourceType[]) {
    const all = items.filter((i) => i.sourceType === type);
    const todo = all.filter((i) => !existing.has(i.hash));
    const tokens = todo.reduce((s, i) => s + estimateTokens(i.text), 0);
    totalNew += todo.length;
    totalTokens += tokens;
    rows.push([
      type === "case" ? "cases" : "contents(발행됨)",
      String(all.length),
      String(all.length - todo.length),
      String(todo.length),
      tokens.toLocaleString("ko-KR"),
      ((tokens / 1e6) * PRICE_PER_M_USD * KRW_PER_USD).toFixed(2),
    ]);
  }
  rows.push([
    "합계",
    String(items.length),
    String(items.length - totalNew),
    String(totalNew),
    totalTokens.toLocaleString("ko-KR"),
    ((totalTokens / 1e6) * PRICE_PER_M_USD * KRW_PER_USD).toFixed(2),
  ]);

  line(`[embed --dry-run] 호출 없음 · model=${config.model} dim=${config.dim} taskType=RETRIEVAL_DOCUMENT`);
  line();
  printTable(rows);
  line();
  line(`예상 호출 ${totalNew}회 · 분당 ${RATE_PER_MIN}회 제한 → 약 ${Math.max(1, Math.ceil(totalNew / RATE_PER_MIN))}분 이내`);
  line(`토큰은 한글 1자=1토큰으로 넉넉히 잡은 추정 · 단가 $${PRICE_PER_M_USD}/100만 토큰 · 환율 ${KRW_PER_USD}원`);
}

async function run(): Promise<void> {
  const config = readEmbeddingConfig();
  const items = await loadItems();
  const existing = await loadExistingHashes(config.model, config.dim);
  const seen = new Set<string>(existing);
  const todo = items.filter((i) => {
    if (seen.has(i.hash)) return false;
    seen.add(i.hash);
    return true;
  });

  line(`[embed] model=${config.model} dim=${config.dim} · 대상 ${items.length}건 · 건너뜀 ${items.length - todo.length}건 · 새로 ${todo.length}건`);
  if (!todo.length) {
    line("새로 임베딩할 글이 없습니다.");
    return;
  }

  // Ctrl+C로 멈춰도 모아 둔 것은 저장하고 끝냅니다.
  let stopping = false;
  process.on("SIGINT", () => {
    if (stopping) process.exit(1);
    stopping = true;
    line("\n중단 요청 → 지금까지 만든 것을 저장하고 끝냅니다.");
  });

  const startedAt = Date.now();
  let calls = 0;
  for (const [n, item] of todo.entries()) {
    if (stopping) break;
    const label = `${item.sourceType}#${item.sourceId}`;
    let attempt = 0;
    for (;;) {
      attempt += 1;
      await waitForSlot();
      calls += 1;
      try {
        const values = await embedDocument(item.text, config, AbortSignal.timeout(CALL_TIMEOUT_MS));
        buffer.push({
          item,
          row: {
            source_type: item.sourceType,
            source_id: item.sourceId,
            brand_id: item.brandId,
            chunk_text: item.text,
            content_hash: item.hash,
            model: config.model,
            dim: config.dim,
            embedding: toVectorLiteral(values),
          },
        });
        line(`  ${n + 1}/${todo.length} ${label} ok · 이번 1분 남은 호출 ${remainingThisMinute()}/${RATE_PER_MIN} · 남은 작업 ${todo.length - n - 1}건`);
        break;
      } catch (e) {
        const err = e instanceof EmbedError ? e : new EmbedError("알 수 없는 오류");
        const retryable = err.status === 429 || err.status >= 500;
        line(`  ${n + 1}/${todo.length} ${label} 실패(${err.message}) · 이번 1분 남은 호출 ${remainingThisMinute()}/${RATE_PER_MIN}`);
        if (retryable && attempt < 2) {
          const waitMs = err.status === 429 ? 60_000 : 5_000;
          line(`    → ${waitMs / 1000}초 뒤 한 번 더 시도`);
          await sleep(waitMs);
          continue;
        }
        failures.push({ item, reason: err.message });
        break;
      }
    }
    if (buffer.length >= SAVE_EVERY) await flush();
  }
  await flush();

  const tokens = todo.reduce((s, i) => s + estimateTokens(i.text), 0);
  line();
  line(`[embed] model=${config.model} calls=${calls} saved=${saved} failed=${failures.length} tokens_in≈${tokens} ms=${Date.now() - startedAt}`);
  if (failures.length) {
    line("실패 목록 (다시 실행하면 이것만 다시 시도합니다):");
    for (const f of failures) line(`  - ${f.item.sourceType}#${f.item.sourceId}: ${f.reason}`);
    process.exitCode = 1;
  }
}

async function check(): Promise<void> {
  const config = readEmbeddingConfig({ requireKey: false });
  const items = await loadItems();
  const { data, error } = await supabase
    .from("content_embeddings")
    .select("source_type, source_id, content_hash, model, dim, embedding");
  if (error) throw new Error(`content_embeddings 읽기 실패: ${error.message}`);
  const rows = data ?? [];

  const have = new Set(rows.map((r) => `${r.source_type}#${r.source_id}`));
  const missing = items.filter((i) => !have.has(`${i.sourceType}#${i.sourceId}`));
  const models = [...new Set(rows.map((r) => r.model))];
  const dims = [...new Set(rows.map((r) => r.dim))];
  const norms = rows.map((r) => l2norm(JSON.parse(String(r.embedding)) as number[]));
  const minN = norms.length ? Math.min(...norms) : 0;
  const maxN = norms.length ? Math.max(...norms) : 0;
  const lens = [...new Set(rows.map((r) => (JSON.parse(String(r.embedding)) as number[]).length))];

  const ok = (b: boolean) => (b ? "통과" : "확인 필요");
  line(`[embed --check] 기대 model=${config.model} dim=${config.dim}`);
  printTable([
    ["검사", "결과", "판정"],
    ["① 행 수 = cases+contents", `${rows.length} / ${items.length}`, ok(rows.length === items.length)],
    ["② 임베딩 빠진 글", `${missing.length}건`, ok(missing.length === 0)],
    ["③ model 종류", models.join(", ") || "-", ok(models.length === 1 && models[0] === config.model)],
    ["③ dim 종류 / 벡터 길이", `${dims.join(", ") || "-"} / ${lens.join(", ") || "-"}`, ok(dims.length === 1 && dims[0] === config.dim && lens.length === 1 && lens[0] === config.dim)],
    ["④ L2 노름 범위", `${minN.toFixed(6)} ~ ${maxN.toFixed(6)}`, ok(norms.length > 0 && minN > 0.999 && maxN < 1.001)],
  ]);
  if (missing.length) for (const m of missing) line(`  빠짐: ${m.sourceType}#${m.sourceId}`);
}

const main = CHECK ? check : DRY_RUN ? dryRun : run;
main().catch((e) => {
  console.error(`[embed] 중단: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
