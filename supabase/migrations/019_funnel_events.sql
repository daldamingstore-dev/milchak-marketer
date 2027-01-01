-- 019_funnel_events.sql : 밀착마케터 자체 방문·전환 퍼널 이벤트 (개인정보 0건)
-- - funnel_events: 익명 방문 1명(session_id)이 어떤 이벤트를 언제 남겼는지만 저장합니다.
-- - event 허용값: visit · checkup_start · checkup_complete · coupon_click · signup_complete · payment_request
-- - 개인정보 0건: 이메일·전화·IP·이름을 담는 열 자체가 없습니다. session_id 는 브라우저가 만든 랜덤 UUID(localStorage)뿐입니다.
-- - RLS 켜기 + 정책 없음 → anon·authenticated 는 직접 읽기·쓰기 불가. 서버(service role, 비밀 키)만 insert/select 합니다.
-- - 두 번 실행해도 안전합니다. drop·delete·truncate 없음.

begin;

create table if not exists public.funnel_events (
  id          uuid primary key default gen_random_uuid(),
  session_id  text not null check (char_length(session_id) between 8 and 64),
  event       text not null check (event in ('visit', 'checkup_start', 'checkup_complete', 'coupon_click', 'signup_complete', 'payment_request')),
  path        text check (char_length(path) <= 200),
  ref         text check (char_length(ref) <= 120),
  utm_source  text check (char_length(utm_source) <= 60),
  created_at  timestamptz not null default now()
);

comment on table public.funnel_events is '익명 방문 전환 퍼널 이벤트(개인정보 0건). session_id = 브라우저 랜덤 UUID. 서버 service role 만 읽고 씁니다.';
comment on column public.funnel_events.session_id is '브라우저 localStorage 의 랜덤 UUID. 사람을 식별하지 않습니다.';
comment on column public.funnel_events.ref is '유입 경로 호스트 이름만(예: instagram.com). 전체 주소·쿼리는 저장하지 않습니다.';

create index if not exists funnel_events_created_idx on public.funnel_events (created_at desc);
create index if not exists funnel_events_event_created_idx on public.funnel_events (event, created_at desc);
create index if not exists funnel_events_session_idx on public.funnel_events (session_id);

alter table public.funnel_events enable row level security;

-- 정책(policy)을 만들지 않습니다 → anon/authenticated 는 select·insert 모두 불가.
revoke all on table public.funnel_events from anon, authenticated;
grant select, insert on table public.funnel_events to service_role;

commit;
