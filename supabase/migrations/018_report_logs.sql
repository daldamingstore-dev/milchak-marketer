begin;

create table if not exists public.report_logs (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  email       text,
  plan        text not null,
  report_type text not null check (report_type in ('pro_summary', 'vip_full')),
  variant     text not null check (variant in ('summary', 'full')),
  store_name  text,
  snapshot    jsonb not null,
  created_at  timestamptz not null default now()
);

create index if not exists report_logs_created_idx on public.report_logs (created_at desc);

create index if not exists report_logs_user_created_idx on public.report_logs (user_id, created_at desc);

alter table public.report_logs enable row level security;

commit;
