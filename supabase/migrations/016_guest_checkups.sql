-- 016_guest_checkups.sql : 비회원 익명 진단 기록(guest_checkups)
-- - /checkup 무료 진단을 로그인 없이 마친 비회원의 '익명 요약'만 쌓습니다.
-- - 개인식별정보 없음: 상호명·지역·전화·이메일·메모·비즈니스 캔버스 직접 입력은 저장하지 않습니다.
--   점수(10문항)·업종 카테고리·유입/강점 선택·나침반 각도·DNA 유형·4분면·주력 채널만 저장합니다.
-- - 쓰기·읽기는 서버 API(POST /api/checkup/guest, /api/admin/checkup-stats)의 service role 만 합니다.
--   anon·authenticated 는 표에 직접 접근할 수 없습니다(RLS 켬 + 정책 없음 + 권한 회수).
-- - 이 SQL을 실행하지 않아도 앱·API 는 500 없이 { ok:false, db:false } 로 폴백합니다.
-- - 두 번 실행해도 안전합니다. drop·delete·truncate 문장은 없습니다.

begin;

create table if not exists public.guest_checkups (
  id              bigint generated always as identity primary key,
  timing          text not null check (timing in ('before', 'after')),
  scores          jsonb not null,
  total_score     integer not null check (total_score between 0 and 100),
  areas           jsonb not null,
  bottleneck_type text not null check (bottleneck_type in ('inflow', 'leak', 'conversion', 'restart')),
  lowest          text,
  industry        text not null default '' check (char_length(industry) <= 40),
  inflow_type     text not null default '' check (char_length(inflow_type) <= 20),
  strength_type   text not null default '' check (char_length(strength_type) <= 20),
  dna_angle       integer check (dna_angle is null or dna_angle between 0 and 359),
  dna_type        text not null default '' check (char_length(dna_type) <= 40),
  quadrant        text not null default '' check (quadrant in ('', 'local-proof', 'national-proof', 'local-mood', 'national-mood')),
  main_channel    text not null default '' check (char_length(main_channel) <= 40),
  created_at      timestamptz not null default now()
);

create index if not exists guest_checkups_created_idx
  on public.guest_checkups (created_at desc);

alter table public.guest_checkups enable row level security;

-- 익명 통계 표라도 클라이언트(anon·로그인 사용자)가 직접 읽고 쓰지 못하게 막습니다.
-- (RLS 정책을 만들지 않으므로 anon·authenticated 는 모두 거부, service role 은 RLS 를 우회합니다.)
revoke all on table public.guest_checkups from anon, authenticated;
grant select, insert on table public.guest_checkups to service_role;

commit;
