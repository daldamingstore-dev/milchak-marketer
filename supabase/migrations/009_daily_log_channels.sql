-- 009_daily_log_channels.sql : 매일 성장 기록의 채널별 조회수
-- - daily_logs 에 channels(jsonb) 열 1개를 더합니다. 모양: {"instagram": 120, "blog": null}
--   키가 있으면 그 채널에 올린 날, 값은 그 채널 조회수(모르면 null).
-- - 먼저 008_daily_logs.sql 을 실행해야 합니다. RLS 정책은 008 의 것이 그대로 적용됩니다.
-- - 이 SQL을 실행하기 전에는 채널별 숫자는 이 기기에만 남고, 합계만 계정에 저장됩니다.
-- 두 번 실행해도 안전합니다. drop·delete·truncate 문장은 없습니다.

alter table public.daily_logs add column if not exists channels jsonb;
