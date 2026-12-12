// 4주 달력 계산. 3D 판과 평면 카드가 같이 씁니다.
// 표시하는 숫자는 "발행횟수"와 "빈주수"뿐입니다(매출·효과 숫자는 만들지 않음).

export const WEEKS = 4;
export const DAYS = 7;
export const DAY_LABELS = ["월", "화", "수", "목", "금", "토", "일"];

/** 주 n회 발행일 때 한 주 안에서 켜지는 요일(0=월). 고르게 나눕니다. */
export function litDays(perWeek: number): Set<number> {
  const n = Math.max(0, Math.min(DAYS, Math.round(perWeek)));
  const days = new Set<number>();
  for (let i = 0; i < n; i += 1) days.add(Math.floor(((i + 0.5) * DAYS) / n));
  return days;
}

export function summary(perWeek: number) {
  const n = litDays(perWeek).size;
  return {
    /** 4주 동안 발행횟수 */
    posts: n * WEEKS,
    /** 한 번도 발행하지 않은 주 수 */
    emptyWeeks: n === 0 ? WEEKS : 0,
  };
}
