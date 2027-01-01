begin;

create table if not exists public.member_client_state (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  deep_intake  jsonb,
  store_memory jsonb,
  stores       jsonb,
  metrics      jsonb,
  updated_at   timestamptz not null default now()
);

alter table public.member_client_state enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'member_client_state' and policyname = 'member_client_state_select_own'
  ) then
    create policy member_client_state_select_own on public.member_client_state
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'member_client_state' and policyname = 'member_client_state_insert_own'
  ) then
    create policy member_client_state_insert_own on public.member_client_state
      for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'member_client_state' and policyname = 'member_client_state_update_own'
  ) then
    create policy member_client_state_update_own on public.member_client_state
      for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;
end $$;

commit;
