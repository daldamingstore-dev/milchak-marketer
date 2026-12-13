-- 008_daily_logs.sql : 매일 성장 기록(/tracker)
-- - 하루에 한 줄: 업로드 했는지, 그날 조회수, 그날 문의 수.
-- - 로그인한 사용자는 자기 기록만 읽고(select)·쓰고(insert)·고칠(update) 수 있습니다(RLS).
-- - 이 SQL을 실행하기 전에는 앱이 이 기기(localStorage)에만 저장합니다.
-- 두 번 실행해도 안전합니다. drop·delete·truncate 문장은 없습니다.

begin;

create table if not exists public.daily_logs (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date    date not null,
  uploaded    boolean not null default false,
  views       integer check (views is null or views between 0 and 9999999),
  inquiries   integer check (inquiries is null or inquiries between 0 and 9999999),
  updated_at  timestamptz not null default now(),
  unique (user_id, log_date)
);

create index if not exists daily_logs_user_date_idx on public.daily_logs (user_id, log_date desc);

alter table public.daily_logs enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'daily_logs' and policyname = 'daily_logs_select_own'
  ) then
    create policy daily_logs_select_own on public.daily_logs
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'daily_logs' and policyname = 'daily_logs_insert_own'
  ) then
    create policy daily_logs_insert_own on public.daily_logs
      for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'daily_logs' and policyname = 'daily_logs_update_own'
  ) then
    create policy daily_logs_update_own on public.daily_logs
      for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;

commit;
