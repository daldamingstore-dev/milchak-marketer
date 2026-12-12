-- 004_brands_user_id.sql : 로그인한 사용자와 가게(brands)를 잇는 열
-- - 사용자 한 명당 가게 한 곳(unique). 기존 시드 가게는 user_id가 비어 있는 채로 남습니다.
-- - 사용자가 삭제되면 가게 행은 남기고 연결만 비웁니다(on delete set null).
-- - RLS는 켜지 않습니다. 쓰기·읽기는 서버 API(비밀 키)가 로그인 토큰을 확인한 뒤에만 합니다.
-- 두 번 실행해도 안전합니다(if not exists).

begin;

alter table public.brands
  add column if not exists user_id uuid null references auth.users (id) on delete set null;

create unique index if not exists brands_user_id_key on public.brands (user_id);

comment on column public.brands.user_id is '가게 주인(Supabase Auth 사용자). 한 사용자당 한 가게.';

commit;
