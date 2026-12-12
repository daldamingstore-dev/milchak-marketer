// 화면 사이에서 "오늘 남은 횟수"를 알리는 브라우저 이벤트.
// AI를 부른 화면이 응답의 remaining 을 알리면, 상단 표시가 바로 갱신됩니다.

export const USAGE_EVENT = "milchak:usage";

export function announceRemaining(remaining: unknown): void {
  if (typeof remaining !== "number" || !Number.isFinite(remaining)) return;
  window.dispatchEvent(new CustomEvent<number>(USAGE_EVENT, { detail: remaining }));
}
