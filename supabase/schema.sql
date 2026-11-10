-- EDNA OpenOS/Supabase schema
-- Run in Supabase SQL editor or via supabase db push.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null default '',
  edna_account_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.edna_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_label text not null default '',
  public_fingerprint text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.edna_chain_snapshots (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id text not null,
  account_id text,
  chain_export jsonb not null,
  ledger_head text,
  created_at timestamptz not null default now()
);

create table if not exists public.edna_usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  account_id text,
  session_id text not null default '',
  tool text not null default '',
  charged integer not null default 0,
  balance_after integer,
  created_at timestamptz not null default now()
);

create table if not exists public.license_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  account_id text not null,
  tier text not null check (tier in ('pro','business','resale')),
  status text not null default 'active' check (status in ('active','expired','revoked')),
  valid_until timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists edna_devices_user_idx on public.edna_devices(user_id);
create index if not exists edna_chain_snapshots_user_idx on public.edna_chain_snapshots(user_id, created_at desc);
create index if not exists edna_usage_events_user_idx on public.edna_usage_events(user_id, created_at desc);
create index if not exists license_entitlements_user_idx on public.license_entitlements(user_id, status);

alter table public.profiles enable row level security;
alter table public.edna_devices enable row level security;
alter table public.edna_chain_snapshots enable row level security;
alter table public.edna_usage_events enable row level security;
alter table public.license_entitlements enable row level security;

create policy "profiles owner select" on public.profiles for select using (auth.uid() = id);
create policy "profiles owner update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "devices owner select" on public.edna_devices for select using (auth.uid() = user_id);
create policy "snapshots owner select" on public.edna_chain_snapshots for select using (auth.uid() = user_id);
create policy "usage owner select" on public.edna_usage_events for select using (auth.uid() = user_id);
create policy "licenses owner select" on public.license_entitlements for select using (auth.uid() = user_id);

-- Inserts/updates are performed by the edna-sync Edge Function with the
-- service-role key. Direct client writes stay closed under RLS.
