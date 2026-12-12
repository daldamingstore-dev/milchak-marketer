// 진단 기록(diagnoses)의 JSON 칸을 안전하게 읽는 함수. 서버·화면 어디서나 씁니다(비밀 값 없음).

export interface Rubric {
  specific: number;
  voice: number;
  unique: number;
  actionable: number;
}

export const RUBRIC_LABELS: { key: keyof Rubric; label: string }[] = [
  { key: "specific", label: "구체성" },
  { key: "voice", label: "고객 언어" },
  { key: "unique", label: "차별성" },
  { key: "actionable", label: "실행 가능성" },
];

export const RUBRIC_MAX = 5;

const clamp5 = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(RUBRIC_MAX, Math.round(v))) : 0;

/** {specific, voice, unique, actionable} 모양이면 0~5로 맞춰 돌려주고, 아니면 null */
export function readRubric(raw: unknown): Rubric | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!["specific", "voice", "unique", "actionable"].some((k) => typeof r[k] === "number")) return null;
  return {
    specific: clamp5(r.specific),
    voice: clamp5(r.voice),
    unique: clamp5(r.unique),
    actionable: clamp5(r.actionable),
  };
}

/** 저장된 3안 결과에서 추천 문장 text(그대로). 못 찾으면 "" */
export function readRecommendedText(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (!raw || typeof raw !== "object") return "";
  const r = raw as { statements?: unknown; recommended?: unknown };
  if (!Array.isArray(r.statements)) return "";
  const list = r.statements.filter(
    (s): s is { type?: unknown; text: string } => !!s && typeof (s as { text?: unknown }).text === "string",
  );
  const pick = list.find((s) => s.type === r.recommended) ?? list[0];
  return pick?.text ?? "";
}
