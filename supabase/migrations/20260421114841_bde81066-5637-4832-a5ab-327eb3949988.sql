create table if not exists public.handle_links (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  handle text not null,
  heart_bloom_id text not null,
  proof_url text,
  proof_signature text not null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique(platform, handle)
);

create index if not exists handle_links_hbid on public.handle_links (heart_bloom_id);

create table if not exists public.trust_checks (
  id bigserial primary key,
  platform text not null,
  handle text not null,
  score int not null,
  signals jsonb not null,
  checked_at timestamptz not null default now(),
  unique(platform, handle)
);

create index if not exists trust_checks_recent
  on public.trust_checks (platform, handle, checked_at desc);

alter table public.handle_links enable row level security;
alter table public.trust_checks enable row level security;

create policy "Public read verified links"
  on public.handle_links for select using (verified_at is not null);

create policy "Public read trust checks"
  on public.trust_checks for select using (true);

create policy "Service role manages handle_links"
  on public.handle_links for all
  using ((select auth.role()) = 'service_role');

create policy "Service role manages trust_checks"
  on public.trust_checks for all
  using ((select auth.role()) = 'service_role');