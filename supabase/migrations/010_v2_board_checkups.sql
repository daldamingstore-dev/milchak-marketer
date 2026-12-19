-- 010_v2_board_checkups.sql : V2 · 100점 정밀 진단 기록(checkups) + 실행 보드(board_state)
-- - checkups: 100점 정밀 진단 1회 = 1행(1주차 Before / 4주차 After, 점수·병목 유형·주간 문의).
-- - board_state: 사용자 1명당 1행(state jsonb) — 콘텐츠 발행 체크·주간 문의/매출·고객 후기.
-- - 로그인한 사용자는 자기 행만 읽고·쓰고·고칠 수 있습니다(RLS). 서버 API도 사용자 토큰으로 접속합니다.
-- - 이 SQL을 실행하기 전에는 앱이 이 기기(localStorage)에만 저장하고, 실행한 뒤부터 계정에 함께 저장됩니다.
-- 두 번 실행해도 안전합니다. drop·delete·truncate 문장은 없습니다.

begin;

-- 1) 100점 정밀 진단 기록
create table if not exists public.checkups (
  id               bigint generated always as identity primary key,
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  timing           text not null check (timing in ('before', 'after')),
  scores           jsonb not null,
  weekly_inquiries integer check (weekly_inquiries is null or weekly_inquiries between 0 and 9999999),
  memo             text,
  total            integer not null check (total between 0 and 100),
  areas            jsonb not null,
  bottleneck_type  text not null check (bottleneck_type in ('inflow', 'leak', 'conversion', 'restart')),
  lowest           text,
  profile          jsonb,
  created_at       timestamptz not null default now()
);

-- 이미 표를 만든 경우에도 안전하게: 업종·유입 방식·강점(4방향 고객 나침반 위치) 칸
-- 모양: {"industry":"외식업·카페","inflowType":"visit","strengthType":"proof"}
alter table public.checkups add column if not exists profile jsonb;

create index if not exists checkups_user_created_idx
  on public.checkups (user_id, created_at desc);

alter table public.checkups enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'checkups' and policyname = 'checkups_select_own'
  ) then
    create policy checkups_select_own on public.checkups
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'checkups' and policyname = 'checkups_insert_own'
  ) then
    create policy checkups_insert_own on public.checkups
      for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'checkups' and policyname = 'checkups_delete_own'
  ) then
    create policy checkups_delete_own on public.checkups
      for delete to authenticated using ((select auth.uid()) = user_id);
  end if;
end $$;

-- 2) 실행 보드(발행 체크 · 주간 문의/매출 · 고객 후기)
create table if not exists public.board_state (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  state      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.board_state enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'board_state' and policyname = 'board_state_select_own'
  ) then
    create policy board_state_select_own on public.board_state
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'board_state' and policyname = 'board_state_insert_own'
  ) then
    create policy board_state_insert_own on public.board_state
      for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'board_state' and policyname = 'board_state_update_own'
  ) then
    create policy board_state_update_own on public.board_state
      for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end $$;

commit;
