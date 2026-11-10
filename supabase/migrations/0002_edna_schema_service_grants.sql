-- EDNA OpenOS/Supabase schema — account-key based (no Supabase Auth required)
-- The EDNA account key is the only credential. The edna-sync Edge Function
-- derives account_id = sha384("edna-account-key-v1|<accountKey>") (same
-- derivation as the EDNA ledger worker and the Stripe checkout function)
-- and writes with the service-role key. All client access goes through the
-- function; direct table access stays closed under RLS.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  account_id text primary key,          -- sha384("edna-account-key-v1|<accountKey>")
  handle text not null default '',
  app_version text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
GRANT ALL ON TABLE public.profiles TO service_role;

create table if not exists public.edna_devices (
  id uuid primary key default gen_random_uuid(),
  account_id text not null references public.profiles(account_id) on delete cascade,
  device_label text not null default '',
  public_fingerprint text not null default '',
  created_at timestamptz not null default now()
);
GRANT ALL ON TABLE public.edna_devices TO service_role;

create table if not exists public.edna_chain_snapshots (
  id bigint generated always as identity primary key,
  account_id text not null references public.profiles(account_id) on delete cascade,
  session_id text not null,
  chain_export jsonb not null,
  ledger_head text,
  created_at timestamptz not null default now()
);
GRANT ALL ON TABLE public.edna_chain_snapshots TO service_role;

create table if not exists public.edna_usage_events (
  id bigint generated always as identity primary key,
  account_id text not null references public.profiles(account_id) on delete cascade,
  session_id text not null default '',
  tool text not null default '',
  charged integer not null default 0,
  balance_after integer,
  created_at timestamptz not null default now()
);
GRANT ALL ON TABLE public.edna_usage_events TO service_role;

create table if not exists public.license_entitlements (
  id uuid primary key default gen_random_uuid(),
  account_id text not null references public.profiles(account_id) on delete cascade,
  tier text not null check (tier in ('pro','business','resale')),
  status text not null default 'active' check (status in ('active','expired','revoked')),
  valid_until timestamptz,
  created_at timestamptz not null default now()
);
GRANT ALL ON TABLE public.license_entitlements TO service_role;

create index if not exists edna_devices_account_idx on public.edna_devices(account_id);
create index if not exists edna_chain_snapshots_account_idx on public.edna_chain_snapshots(account_id, created_at desc);
create index if not exists edna_usage_events_account_idx on public.edna_usage_events(account_id, created_at desc);
create index if not exists license_entitlements_account_idx on public.license_entitlements(account_id, status);

-- All tables: RLS enabled, no client policies. The edna-sync Edge Function
-- uses the service-role key (bypasses RLS); direct client reads/writes are
-- denied. This keeps biometric-adjacent state server-mediated only.
alter table public.profiles enable row level security;
alter table public.edna_devices enable row level security;
alter table public.edna_chain_snapshots enable row level security;
alter table public.edna_usage_events enable row level security;
alter table public.license_entitlements enable row level security;
