-- 005_auth_rls.sql : 사용자별 데이터 격리(RLS)
-- - brands·contents·diagnoses 에 user_id(기본값 auth.uid())를 둡니다. 이미 있으면 건너뜁니다.
-- - 세 표에 RLS를 켜고, 로그인한 사용자(authenticated)는 자기 행(auth.uid() = user_id)만 읽을 수 있습니다.
--   쓰기 정책은 만들지 않습니다 → 브라우저(공개 키)로는 쓰기 불가. 쓰기는 서버(비밀 키)만.
-- - content_embeddings 와 match_contents 는 서버 전용: anon·authenticated 권한을 회수합니다.
-- - 시드 가게(모퉁이 커피)와 그 글은 user_id가 비어 있어 어느 사용자에게도 보이지 않습니다.
-- 두 번 실행해도 안전합니다. drop·delete·truncate 문장은 없습니다.

begin;

-- 1) user_id 열
alter table public.brands
  add column if not exists user_id uuid default auth.uid() references auth.users (id) on delete set null;
alter table public.brands alter column user_id set default auth.uid();  -- 004로 이미 있던 열에도 기본값

alter table public.contents
  add column if not exists user_id uuid default auth.uid() references auth.users (id) on delete set null;
alter table public.diagnoses
  add column if not exists user_id uuid default auth.uid() references auth.users (id) on delete set null;

create index if not exists contents_user_id_idx  on public.contents  (user_id);
create index if not exists diagnoses_user_id_idx on public.diagnoses (user_id);

-- 가게 주인이 정해진 글·진단은 같은 주인으로 채웁니다(비어 있는 것만).
update public.contents c  set user_id = b.user_id
  from public.brands b where c.brand_id = b.id and c.user_id is null and b.user_id is not null;
update public.diagnoses d set user_id = b.user_id
  from public.brands b where d.brand_id = b.id and d.user_id is null and b.user_id is not null;

-- 2) RLS + 자기 것만 읽기 정책 (정책이 이미 있으면 건너뜀)
alter table public.brands    enable row level security;
alter table public.contents  enable row level security;
alter table public.diagnoses enable row level security;

do $$
declare t text;
begin
  foreach t in array array['brands', 'contents', 'diagnoses'] loop
    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = t and policyname = t || '_select_own'
    ) then
      execute format(
        'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
        t || '_select_own', t
      );
    end if;
  end loop;
end $$;

-- 3) content_embeddings 는 서버 전용
revoke all on table public.content_embeddings from anon, authenticated;

-- match_contents 도 서버(service_role)만 부를 수 있게
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'match_contents'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

commit;
