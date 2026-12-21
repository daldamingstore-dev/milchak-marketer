-- 015_referral_reset.sql : 추천인 코드 · 'AI 10회 즉시 리셋권' 누적 지급 · 신규 가입 첫 AI +10회 보너스
-- 011~014 SQL 이후에 실행해 주세요. 두 번 실행해도 안전합니다. drop table·delete·truncate 없음.
-- - referral_codes : 회원 1명당 1개 추천인 코드 (예: MING-7K2P)
-- - referrals : 추천 성공 기록 (신규 가입자 1명당 1회, referee_id unique)
-- - ai_bonus_credits : AI 보너스 크레딧
--     · source = 'referral_reset' · status = 'available' → 추천 1명 성공 시 추천인에게 누적되는 'AI 10회 즉시 리셋권'
--       (사용 버튼 → status 'applied', period_key 에 적용 · 이번 기간 AI 한도 +10회)
--     · source = 'signup_bonus' · status = 'applied' → 추천인 코드로 가입한 신규 친구 첫 AI +10회 보너스
-- - 이 SQL을 실행하지 않아도 앱은 500 오류 없이 '준비 중' 안내로 폴백합니다(읽기는 본인 행만, 쓰기는 서버 비밀 키로만).

begin;

-- 1) 회원 추천인 코드
create table if not exists public.referral_codes (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  code       text not null unique,
  created_at timestamptz not null default now()
);

alter table public.referral_codes enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'referral_codes' and policyname = 'referral_codes_select_own'
  ) then
    create policy referral_codes_select_own on public.referral_codes
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;
end $$;

-- 2) 추천 성공 기록 (신규 가입자 1명당 1번)
create table if not exists public.referrals (
  id          bigint generated always as identity primary key,
  referrer_id uuid not null references auth.users (id) on delete cascade,
  referee_id  uuid not null unique references auth.users (id) on delete cascade,
  code        text not null,
  created_at  timestamptz not null default now(),
  constraint referrals_not_self check (referrer_id <> referee_id)
);

create index if not exists referrals_referrer_idx
  on public.referrals (referrer_id, created_at desc);

alter table public.referrals enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'referrals' and policyname = 'referrals_select_own'
  ) then
    create policy referrals_select_own on public.referrals
      for select to authenticated
      using ((select auth.uid()) = referrer_id or (select auth.uid()) = referee_id);
  end if;
end $$;

-- 3) AI 보너스 크레딧 ('AI 10회 즉시 리셋권' + 신규 가입 첫 +10회 보너스)
create table if not exists public.ai_bonus_credits (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  amount      integer not null default 10 check (amount between 1 and 1000),
  source      text not null default 'referral_reset' check (source in ('referral_reset', 'signup_bonus', 'admin')),
  status      text not null default 'available' check (status in ('available', 'applied', 'void')),
  period_key  text,
  referral_id bigint references public.referrals (id) on delete set null,
  memo        text,
  created_at  timestamptz not null default now(),
  applied_at  timestamptz
);

create index if not exists ai_bonus_credits_user_status_idx
  on public.ai_bonus_credits (user_id, status);

create index if not exists ai_bonus_credits_user_period_idx
  on public.ai_bonus_credits (user_id, period_key);

create index if not exists ai_bonus_credits_referral_idx
  on public.ai_bonus_credits (referral_id);

alter table public.ai_bonus_credits enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_bonus_credits' and policyname = 'ai_bonus_credits_select_own'
  ) then
    create policy ai_bonus_credits_select_own on public.ai_bonus_credits
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;
end $$;

commit;
