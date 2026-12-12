-- 007_feedback.sql : 고객 의견(feedback)
-- - 출처: /simulator(체험 페이지) 또는 /history(대시보드).
-- - 로그인한 사용자는 자기 의견만 쓰고(insert) 볼(select) 수 있습니다(RLS).
-- - 전체 목록은 서버(비밀 키)만 읽습니다 → /admin/feedback 는 서버 API가 운영자인지 확인한 뒤 보여 줍니다.
-- - 비로그인 방문자의 의견은 서버가 user_id 없이 저장합니다.
-- 두 번 실행해도 안전합니다. drop·delete·truncate 문장은 없습니다.

begin;

create table if not exists public.feedback (
  id          bigint generated always as identity primary key,
  user_id     uuid default auth.uid() references auth.users (id) on delete set null,
  content     text not null check (char_length(content) between 1 and 500),
  source      text not null check (source in ('simulator', 'dashboard')),
  status      text not null default 'new' check (status in ('new', 'reviewed')),
  created_at  timestamptz not null default now()
);

create index if not exists feedback_created_idx on public.feedback (created_at desc);

alter table public.feedback enable row level security;

do $$
begin
  -- 내 의견 보기
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'feedback' and policyname = 'feedback_select_own'
  ) then
    create policy feedback_select_own on public.feedback
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;

  -- 내 의견 쓰기(내 이름으로, 상태는 new 로만)
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'feedback' and policyname = 'feedback_insert_own'
  ) then
    create policy feedback_insert_own on public.feedback
      for insert to authenticated with check ((select auth.uid()) = user_id and status = 'new');
  end if;
end $$;

commit;
