-- 011_entitlements_coupons.sql : 유료 이용권 · 30일 무료 쿠폰 · 결제 신청 · 토스 정기결제 뼈대
-- - member_entitlements: 회원 1명당 1행. 무료 쿠폰/유료 구독/대표 수동 승인으로 열린 이용권과 만료일.
-- - coupons: 대표가 발급하는 쿠폰 코드(사용 횟수·유효기간·며칠 무료).
-- - coupon_redemptions: 누가 어떤 쿠폰을 언제 썼는지(같은 회원 중복 사용 방지).
-- - subscription_requests: 요금제(라이트 29,000 / 프로 59,000) 결제 신청 → /admin 1클릭 승인.
-- - payment_orders: 토스페이먼츠 정기결제(빌링키) 연동용 뼈대 주문 표.
--
-- 이 SQL을 실행하지 않아도 앱은 크래시 없이 동작합니다(대표 계정은 ADMIN_EMAILS 로 항상 통과,
-- 일반 회원은 '쿠폰 준비 중' 안내로 우아하게 폴백). 두 번 실행해도 안전합니다. drop·delete·truncate 없음.

begin;

-- 1) 회원 이용권 (30일 무료 쿠폰 / 유료 구독 / 대표 수동 열기)
create table if not exists public.member_entitlements (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  plan       text not null default 'coupon' check (plan in ('coupon', 'light', 'pro', 'admin')),
  status     text not null default 'active' check (status in ('active', 'expired', 'canceled')),
  source     text not null default 'coupon' check (source in ('coupon', 'manual', 'toss', 'admin')),
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  memo       text,
  updated_at timestamptz not null default now()
);

create index if not exists member_entitlements_expires_idx
  on public.member_entitlements (expires_at);

alter table public.member_entitlements enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'member_entitlements' and policyname = 'member_entitlements_select_own'
  ) then
    create policy member_entitlements_select_own on public.member_entitlements
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;
end $$;

-- 2) 쿠폰 코드 (대표가 /admin 에서 발급)
create table if not exists public.coupons (
  code       text primary key,
  days       integer not null default 30 check (days between 1 and 365),
  max_uses   integer not null default 1 check (max_uses between 1 and 100000),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  active     boolean not null default true,
  note       text,
  created_at timestamptz not null default now()
);

alter table public.coupons enable row level security;
-- 쿠폰 표는 서버(비밀 키)만 읽고 씁니다. 회원 공개 정책은 두지 않습니다(코드 추측 방지).

-- 3) 쿠폰 사용 기록 (회원 1명이 같은 쿠폰을 두 번 쓰지 못하게 unique)
create table if not exists public.coupon_redemptions (
  id          bigint generated always as identity primary key,
  coupon_code text not null references public.coupons (code) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  expires_at  timestamptz not null,
  unique (coupon_code, user_id)
);

create index if not exists coupon_redemptions_user_idx
  on public.coupon_redemptions (user_id, redeemed_at desc);

alter table public.coupon_redemptions enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'coupon_redemptions' and policyname = 'coupon_redemptions_select_own'
  ) then
    create policy coupon_redemptions_select_own on public.coupon_redemptions
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;
end $$;

-- 4) 요금제 결제 신청 (라이트 월 29,000원 / 프로 월 59,000원 → /admin 1클릭 승인)
create table if not exists public.subscription_requests (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  email        text,
  plan         text not null check (plan in ('light', 'pro')),
  note         text,
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at   timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists subscription_requests_user_idx
  on public.subscription_requests (user_id, created_at desc);

alter table public.subscription_requests enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'subscription_requests' and policyname = 'subscription_requests_select_own'
  ) then
    create policy subscription_requests_select_own on public.subscription_requests
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'subscription_requests' and policyname = 'subscription_requests_insert_own'
  ) then
    create policy subscription_requests_insert_own on public.subscription_requests
      for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;
end $$;

-- 5) 토스페이먼츠 정기결제(빌링키) 연동용 주문 뼈대
create table if not exists public.payment_orders (
  id                bigint generated always as identity primary key,
  user_id           uuid not null references auth.users (id) on delete cascade,
  plan              text not null check (plan in ('light', 'pro')),
  amount            integer not null check (amount >= 0),
  provider          text not null default 'toss',
  provider_order_id text unique,
  billing_key       text,
  status            text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'canceled')),
  created_at        timestamptz not null default now(),
  paid_at           timestamptz
);

create index if not exists payment_orders_user_idx
  on public.payment_orders (user_id, created_at desc);

alter table public.payment_orders enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'payment_orders' and policyname = 'payment_orders_select_own'
  ) then
    create policy payment_orders_select_own on public.payment_orders
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;
end $$;

commit;
