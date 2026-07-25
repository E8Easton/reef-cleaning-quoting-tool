-- Reef Quote Builder — run in Supabase SQL editor or via CLI

create table if not exists public.quotes (
  id bigint primary key,
  created_at timestamptz not null default now(),
  name text not null default 'No name',
  total integer not null default 0,
  label text,
  state jsonb not null default '{}'::jsonb,
  cust jsonb default '{}'::jsonb,
  msg text,
  variant text default 'a'
);

create index if not exists quotes_created_at_idx on public.quotes (created_at desc);

create table if not exists public.pricing_settings (
  id smallint primary key default 1 check (id = 1),
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.pricing_settings (id, settings)
values (1, '{}'::jsonb)
on conflict (id) do nothing;

alter table public.quotes enable row level security;
alter table public.pricing_settings enable row level security;

-- No anon policies: browser uses Netlify Functions + service role only.
