-- 012_vip_plan.sql : 3단계 요금제 (라이트 29,000 / 프로 59,000 / VIP 올인원 129,000) — plan check 제약에 'vip' 추가
-- 011 SQL 이후에 실행해 주세요. 두 번 실행해도 안전합니다. drop table·delete·truncate 없음.
-- - member_entitlements.plan : coupon · light · pro · vip · admin
-- - subscription_requests.plan : light · pro · vip
-- - payment_orders.plan : light · pro · vip

begin;

alter table public.member_entitlements
  drop constraint if exists member_entitlements_plan_check;
alter table public.member_entitlements
  add constraint member_entitlements_plan_check
  check (plan in ('coupon', 'light', 'pro', 'vip', 'admin'));

alter table public.subscription_requests
  drop constraint if exists subscription_requests_plan_check;
alter table public.subscription_requests
  add constraint subscription_requests_plan_check
  check (plan in ('light', 'pro', 'vip'));

alter table public.payment_orders
  drop constraint if exists payment_orders_plan_check;
alter table public.payment_orders
  add constraint payment_orders_plan_check
  check (plan in ('light', 'pro', 'vip'));

commit;
