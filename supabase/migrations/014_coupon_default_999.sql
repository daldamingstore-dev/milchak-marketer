-- 014_coupon_default_999.sql : 쿠폰 기본 사용 가능 인원(max_uses)을 999명으로 통일
-- /admin 쿠폰 발급기의 기본값(999명)·빠른 선택 칩(1/30/100/999명)과 DB 기본값을 맞춥니다.
-- 011 SQL 이후에 실행해 주세요. 두 번 실행해도 안전합니다.

begin;

alter table public.coupons
  alter column max_uses set default 999;

commit;
