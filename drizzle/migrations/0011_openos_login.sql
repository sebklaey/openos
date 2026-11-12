-- 0009 · Login with OpenOS — passwordless identity provider
--
-- Third-party apps embed a "Login with OpenOS" button (SDK @openos/login) and
-- run an authorization-code flow against the edna-mcp function:
--   begin → consent page → approve (account key, passwordless) → code → token
-- id_tokens are ES256 JWTs verified via /login/jwks; access tokens are opaque
-- and checked at /login/userinfo. End users never type a password.
--
-- All tables: RLS enabled, no client policies — service-role only, same access
-- model as the rest of the account-key-mediated schema (see AGENTS.md).

create table if not exists public.openos_clients (
  client_id text primary key,                    -- ocl_ + 24 hex
  client_secret_hash text not null,              -- sha-384 hex of the secret; plaintext shown once at registration
  name text not null,
  redirect_uris text[] not null,                 -- exact-match allowlist
  created_at timestamptz not null default now()
);
alter table public.openos_clients enable row level security;

create table if not exists public.openos_auth_requests (
  id text primary key,                           -- oar_ + 24 hex
  client_id text not null references public.openos_clients(client_id) on delete cascade,
  redirect_uri text not null,
  scope text not null default 'profile',
  state text,
  account_id text,                               -- set on approve
  code text,                                     -- single-use authorization code, 10 min TTL
  code_used boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes'
);
alter table public.openos_auth_requests enable row level security;

create table if not exists public.openos_access_tokens (
  token_hash text primary key,                   -- sha-384 hex of the opaque token
  account_id text not null,
  client_id text not null references public.openos_clients(client_id) on delete cascade,
  scope text not null default 'profile',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
alter table public.openos_access_tokens enable row level security;

create table if not exists public.openos_signing_keys (
  kid text primary key,
  jwk jsonb not null,                            -- PRIVATE ES256 JWK — service-role only, lazy-created by the function
  created_at timestamptz not null default now()
);
alter table public.openos_signing_keys enable row level security;

-- defense in depth: no direct reads for public roles even if policies appear later
revoke all on public.openos_clients from public, anon, authenticated;
revoke all on public.openos_auth_requests from public, anon, authenticated;
revoke all on public.openos_access_tokens from public, anon, authenticated;
revoke all on public.openos_signing_keys from public, anon, authenticated;
grant all on public.openos_clients to service_role;
grant all on public.openos_auth_requests to service_role;
grant all on public.openos_access_tokens to service_role;
grant all on public.openos_signing_keys to service_role;
