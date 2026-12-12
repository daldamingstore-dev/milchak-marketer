import type {
  Statement,
  StatementRubric,
  StatementType,
} from "@/types";

export const MAX_STATEMENT_LENGTH = 28;
export const STATEMENT_TYPES: StatementType[] = ["A", "B", "C"];
export const BANNED_WORDS = [
  "최고",
  "1위",
  "완벽",
  "무조건",
  "100%",
  "압도적",
];

export interface CheckedStatements {
  statements: Statement[];
  recommended: StatementType;
  rubric: StatementRubric;
}

export type CheckResult =
  | { ok: true; value: CheckedStatements }
  | { ok: false; reason: string };

/** 글자 수(한글·이모지도 1자로) */
export function charLength(s: string): number {
  return Array.from(s).length;
}

/** 모델이 코드블록이나 설명을 붙여도 JSON 본문만 꺼냅니다. */
export function extractJson(raw: string): unknown {
  const text = raw.replace(/```(?:json)?/gi, "").trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("JSON 없음");
  return JSON.parse(text.slice(start, end + 1));
}

function clamp(v: unknown, max: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(max, Math.max(0, Math.round(n)));
}

function findBanned(s: string): string | undefined {
  return BANNED_WORDS.find((w) => s.includes(w));
}

/**
 * 응답 검사: 3개인가 / type이 A·B·C인가 / 각 28자 이하인가 / 금지어가 없는가.
 * 이 네 가지에 걸리면 실패, 점수·추천안 같은 나머지는 안전한 값으로 맞춥니다.
 */
export function checkStatements(raw: string): CheckResult {
  let data: Record<string, unknown>;
  try {
    const parsed = extractJson(raw);
    if (!parsed || typeof parsed !== "object") throw new Error();
    data = parsed as Record<string, unknown>;
  } catch {
    return { ok: false, reason: "JSON으로 읽을 수 없음" };
  }

  const list = data.statements;
  if (!Array.isArray(list) || list.length !== 3) {
    return { ok: false, reason: "statements가 3개가 아님" };
  }

  const statements: Statement[] = [];
  for (const item of list) {
    const s = (item ?? {}) as Record<string, unknown>;
    const type = s.type;
    const text = typeof s.text === "string" ? s.text.trim() : "";
    const useWhen = typeof s.use_when === "string" ? s.use_when.trim() : "";

    if (!STATEMENT_TYPES.includes(type as StatementType)) {
      return { ok: false, reason: `type이 A·B·C가 아님: ${String(type)}` };
    }
    if (!text) return { ok: false, reason: `${type} 문장이 비어 있음` };
    if (charLength(text) > MAX_STATEMENT_LENGTH) {
      return {
        ok: false,
        reason: `${type} 문장이 ${charLength(text)}자 (최대 ${MAX_STATEMENT_LENGTH}자)`,
      };
    }
    const banned = findBanned(text) ?? findBanned(useWhen);
    if (banned) return { ok: false, reason: `${type}에 금지어 '${banned}'` };

    statements.push({
      type: type as StatementType,
      text,
      use_when: useWhen,
      score: clamp(s.score, 20),
    });
  }

  const types = new Set(statements.map((s) => s.type));
  if (types.size !== 3) {
    return { ok: false, reason: "type이 A·B·C 하나씩이 아님" };
  }
  statements.sort((a, b) => a.type.localeCompare(b.type));

  const best = [...statements].sort((a, b) => b.score - a.score)[0].type;
  const recommended = STATEMENT_TYPES.includes(data.recommended as StatementType)
    ? (data.recommended as StatementType)
    : best;

  const r = (data.rubric ?? {}) as Record<string, unknown>;
  const rubric: StatementRubric = {
    specific: clamp(r.specific, 5),
    voice: clamp(r.voice, 5),
    unique: clamp(r.unique, 5),
    actionable: clamp(r.actionable, 5),
  };

  return { ok: true, value: { statements, recommended, rubric } };
}
