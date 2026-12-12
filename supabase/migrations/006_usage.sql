-- 006_usage.sql : AI 호출 기록과 오늘(KST) 사용 건수
-- - usage_logs: AI 호출 1번 = 1행(성공·실패 모두). 쓰기는 서버(비밀 키)만 합니다.
-- - 로그인한 사용자는 자기 기록만 읽을 수 있습니다(RLS).
-- - usage_today_count(p_user_id): 한국 시간 00:00 이후 건수. 서버(service_role)만 부를 수 있습니다.
-- 두 번 실행해도 안전합니다. drop·delete·truncate 문장은 없습니다.

begin;

create table if not exists public.usage_logs (
  id             bigint generated always as identity primary key,
  user_id        uuid default auth.uid() references auth.users (id) on delete set null,
  kind           text not null,             -- 'statement' | 'chat'
  model          text,
  input_tokens   int not null default 0,
  output_tokens  int not null default 0,
  cost_krw       numeric(10, 4),            -- 단가가 정해지면 채웁니다(지금은 비움)
  ms             int,
  ok             boolean not null default false,
  fallback       boolean not null default false,
  created_at     timestamptz not null default now()
);

create index if not exists usage_logs_user_created_idx
  on public.usage_logs (user_id, created_at desc);

alter table public.usage_logs enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'usage_logs' and policyname = 'usage_logs_select_own'
  ) then
    create policy usage_logs_select_own on public.usage_logs
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;
end $$;

create or replace function public.usage_today_count(p_user_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::int
  from public.usage_logs
  where user_id = p_user_id
    and created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul');
$$;

revoke execute on function public.usage_today_count(uuid) from public, anon, authenticated;
grant execute on function public.usage_today_count(uuid) to service_role;

commit;
