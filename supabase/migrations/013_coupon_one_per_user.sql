-- 013_coupon_one_per_user.sql : 무료 체험(초대) 쿠폰 1인 1회 엄격 제한
-- 같은 계정(user_id)이 쿠폰(coupon_redemptions)을 한 번이라도 사용했으면(만료 후에도)
-- 다른 쿠폰 코드를 넣더라도 다시 쓸 수 없게 DB 레벨에서도 막습니다.
-- 011 SQL 이후에 실행해 주세요. 두 번 실행해도 안전합니다(이미 같은 데이터가 있어도 실패하지 않도록
-- 중복 행이 있으면 먼저 정리 안내만 남기고, 가능하면 unique index 를 만듭니다).

begin;

do $$
begin
  if not exists (
    select 1
    from public.coupon_redemptions
    group by user_id
    having count(*) > 1
  ) then
    create unique index if not exists coupon_redemptions_one_per_user
      on public.coupon_redemptions (user_id);
  else
    raise notice 'coupon_redemptions 에 user_id 중복 행이 있어 unique index 를 건너뜁니다. 중복을 정리한 뒤 다시 실행해 주세요.';
  end if;
end $$;

commit;
