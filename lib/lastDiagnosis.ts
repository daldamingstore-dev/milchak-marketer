"use client";

import { STORAGE_KEYS } from "@/lib/brand";
import { readMatrix } from "@/lib/matrix";
import { normalizeBrand } from "@/lib/questions";
import { authHeader } from "@/lib/supabase/client";
import type {
  BottleneckReport,
  ChannelMatrix,
  LatestDiagnosis,
  StatementResponse,
  WeeklyTopic,
} from "@/types";

// /studio·/history 가 함께 쓰는 '최근 진단' 읽기.
// 순서: 이 기기에 마지막으로 보여 준 결과 → 없으면 DB에 저장된 최근 진단(GET /api/diagnosis/latest).

export interface DiagnosisSnapshot {
  source: "device" | "db";
  brandName: string;
  place: string;
  statement: string;
  weekly: WeeklyTopic[];
  weeklyExample: boolean;
  bottleneck: BottleneckReport | null;
  matrix: ChannelMatrix | null;
}

function draftInfo() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    const b = raw ? normalizeBrand(JSON.parse(raw)) : null;
    return {
      brandName: b?.name || "",
      place: [b?.area, b?.industry].filter(Boolean).join(" · "),
    };
  } catch {
    return { brandName: "", place: "" };
  }
}

function pickStatement(d: {
  statements: { type: string; text: string }[];
  recommended: string;
}): string {
  return (
    d.statements.find((s) => s.type === d.recommended)?.text ??
    d.statements[0]?.text ??
    ""
  );
}

/** 이 기기에 저장된 마지막 결과(예시 칸 포함 → 없으면 AI 결과 캐시) */
export function readDeviceSnapshot(): DiagnosisSnapshot | null {
  for (const key of [STORAGE_KEYS.lastResult, STORAGE_KEYS.statementResult]) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const data = (JSON.parse(raw) as { data?: StatementResponse }).data;
      const report = data?.report;
      if (
        !data ||
        !Array.isArray(data.statements) ||
        !report ||
        !Array.isArray(report.weekly)
      )
        continue;
      return {
        source: "device",
        ...draftInfo(),
        statement: pickStatement(data),
        weekly: report.weekly,
        weeklyExample: !!report.examples?.weekly,
        bottleneck: report.bottleneck ?? null,
        matrix: readMatrix(report.matrix),
      };
    } catch {
      // 다음 키로
    }
  }
  return null;
}

export async function readDbSnapshot(): Promise<DiagnosisSnapshot | null> {
  try {
    const res = await fetch("/api/diagnosis/latest", {
      headers: await authHeader(),
      cache: "no-store",
    });
    const d = (await res.json()) as {
      ok?: boolean;
      diagnosis?: LatestDiagnosis | null;
    };
    const g = d.ok ? d.diagnosis : null;
    if (!g) return null;
    return {
      source: "db",
      ...draftInfo(),
      statement: pickStatement(g),
      weekly: Array.isArray(g.weekly) ? g.weekly : [],
      weeklyExample: false,
      bottleneck: g.bottleneck,
      matrix: g.matrix,
    };
  } catch {
    return null;
  }
}

/** 스튜디오에서 새로 받은 글감. 그 뒤에 새 진단을 받으면(한 문장이 바뀌면) 버립니다. */
export function saveWeeklyOverride(topics: WeeklyTopic[]) {
  try {
    const base = readDeviceSnapshot()?.statement ?? "";
    localStorage.setItem(STORAGE_KEYS.weekly, JSON.stringify({ base, topics }));
  } catch {
    // 저장 공간이 없어도 화면은 그대로
  }
}

function withOverride(
  snap: DiagnosisSnapshot | null,
): DiagnosisSnapshot | null {
  if (!snap) return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.weekly);
    const o = raw
      ? (JSON.parse(raw) as { base?: string; topics?: WeeklyTopic[] })
      : null;
    const device = readDeviceSnapshot()?.statement ?? "";
    if (o && o.base === device && Array.isArray(o.topics) && o.topics.length) {
      return { ...snap, weekly: o.topics, weeklyExample: false };
    }
  } catch {
    // 깨진 값은 무시
  }
  return snap;
}

/** 기기 → DB 순서로 읽습니다. */
export async function loadSnapshot(): Promise<DiagnosisSnapshot | null> {
  return withOverride(readDeviceSnapshot() ?? (await readDbSnapshot()));
}
