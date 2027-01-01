import "server-only";
import { latestOf } from "@/lib/checkup";
import { readRecentCheckups } from "@/lib/checkupServer";
import { buildRedesignBlock } from "@/lib/redesign";

// 서버 전용: 로그인 회원의 최근 /checkup 기록 2건(Before·After)으로
// [재진단 · 다음 전략 재설계] 블록을 만듭니다. (/api/weekly · /api/photo-copy)
// 클라이언트가 캡처 수치 변화·주간 AI 피드백까지 담은 redesign 블록을 보내면 그쪽을 우선 씁니다.
// DB(=010 SQL) 미실행·기록 없음이면 빈 문자열로 조용히 넘어갑니다.

export async function readServerRedesignBlock(token: string): Promise<string> {
  try {
    const records = await readRecentCheckups(token, 8);
    if (records.length === 0) return "";
    const before = latestOf(records, "before");
    const after = latestOf(records, "after");
    if (!before && !after) return "";
    // 재진단(Before·After) 2건이 다 있을 때만 서버 블록을 만듭니다.
    if (!before || !after) return "";
    return buildRedesignBlock(before, after);
  } catch {
    return "";
  }
}
