-- 001_init.sql : 밀착마케터 6주차 초기 스키마
-- 표 3개: brands(가게) 1 : N contents(콘텐츠), brands 1 : N diagnoses(진단)
-- user_id 열은 9주차에 추가합니다. RLS는 이 파일에서 켜지 않습니다(읽기 정책은 뒤에서 별도로).

begin;

-- 1) brands — 브랜드(가게) 1곳이 1행. 인터뷰 답변은 q1~q6 열에 그대로 둡니다.
create table if not exists public.brands (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  industry    text not null,
  area        text,
  tone        text,
  q1          text not null,  -- 업종·주 고객·상품
  q2          text,           -- 손님의 불편·걱정
  q3          text,           -- 대표의 계기와 기준
  q4          text,           -- 재방문 이유와 손님이 실제로 쓰는 말
  q5          text,           -- 채널 상태
  q6          text,           -- 이번 달 목표
  created_at  timestamptz not null default now()
);

comment on table public.brands is '브랜드(가게) 1곳이 1행. 인터뷰 답변은 q1~q6.';

-- 2) contents — 콘텐츠 1건이 1행 (8주차 검색 재료 + 11주차 게시 대상)
create table if not exists public.contents (
  id            bigint generated always as identity primary key,
  brand_id      uuid not null references public.brands (id) on delete cascade,
  title         text not null,
  body          text,
  hashtags      text[],
  channel       text not null
                check (channel in ('인스타그램', '스레드', '블로그')),
  status        text not null default '예정'
                check (status in ('예정', '승인', '발행됨', '게시중')),
  planned_at    date,
  published_at  timestamptz,
  image_url     text,
  ig_media_id   text,
  created_at    timestamptz not null default now()
);

comment on table public.contents is '콘텐츠 1건이 1행. 8주차 검색 재료, 11주차 게시 대상.';

-- 3) diagnoses — 진단 1회가 1행 (재진단 비교의 기준)
create table if not exists public.diagnoses (
  id              bigint generated always as identity primary key,
  brand_id        uuid not null references public.brands (id) on delete cascade,
  prompt_version  text,
  model           text,
  statement_json  jsonb,
  aeo_json        jsonb,
  rubric_json     jsonb,
  score           int,
  aeo_score       int,
  status          text check (status in ('ok', 'partial', 'fallback')),
  created_at      timestamptz not null default now()
);

comment on table public.diagnoses is '진단 1회가 1행. 같은 brand_id의 최근 진단끼리 비교합니다.';

-- 자주 쓰는 조회용 색인: "이 가게의 콘텐츠", "이 가게의 최근 진단"
create index if not exists contents_brand_id_idx
  on public.contents (brand_id, planned_at);
create index if not exists diagnoses_brand_id_created_at_idx
  on public.diagnoses (brand_id, created_at desc);

commit;
