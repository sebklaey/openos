-- 0015 · Login with OpenOS — self-service evaluation licenses
--
-- Customers enter their domain on openos.space/developers/login and receive a
-- 30-day CNSA-2.0 evaluation token (ECDSA P-384 + SHA-384) for the hardened
-- engine builds. The P-384 private key is born in openos_license_signing_keys
-- (lazy-init, service-role only) and never leaves the server.

create table if not exists public.openos_license_signing_keys (
  kid text primary key,                          -- elk_ + 16 hex
  jwk jsonb not null,                            -- private P-384 JWK (server-only)
  created_at timestamptz not null default now()
);
alter table public.openos_license_signing_keys enable row level security;

create table if not exists public.openos_eval_licenses (
  id text primary key,                           -- evl_ + 24 hex
  domain text not null,                          -- lowercase hostname the token is locked to
  tier text not null default 'evaluation',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.openos_eval_licenses enable row level security;
create index if not exists openos_eval_licenses_domain_idx on public.openos_eval_licenses (domain, expires_at);
