-- EDNA MCP server on Supabase (Lovable-hosted) — replaces the Cloudflare Worker.
-- Same account-key model: account_id = sha384("edna-account-id-v1|<accountKey>")[:32],
-- raw key is never stored (only key_hash), all access is server-mediated via the
-- edna-mcp Edge Function with the service-role key. RLS enabled, no client policies.

-- MCP tool-call sessions (was: EDNA_SESSIONS Durable Object).
-- state holds the exact snapshot the worker persisted (proofs, consent, mode
-- state, EDNA ID chain export) — raw biometrics are never part of it.
create table if not exists public.edna_mcp_sessions (
  session_id text primary key check (session_id ~ '^[a-zA-Z0-9_-]{1,64}$'),
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
GRANT ALL ON TABLE public.edna_mcp_sessions TO service_role;
REVOKE ALL ON TABLE public.edna_mcp_sessions FROM anon, authenticated;

-- Customer accounts (was: EDNA_ACCOUNTS Durable Object).
-- ledger_state is the EDNALedger.exportState() snapshot: CNSA-2.0 hash chain,
-- AES-256-GCM encrypted payloads — same format as the worker's storage.
create table if not exists public.edna_mcp_accounts (
  account_id text primary key,
  key_hash text not null,                 -- sha384("edna-account-key-v1|<key>") — raw key never stored
  handle text,
  licenses jsonb not null default '[]'::jsonb,
  usage_count integer not null default 0,
  login_fails integer not null default 0,
  locked_until bigint not null default 0,
  ledger_state jsonb not null default '{}'::jsonb,
  balance integer not null default 0,     -- mirror of ledger balance (read fast path / optimistic lock)
  ledger_head text,                       -- mirror of ledger head (optimistic concurrency)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
GRANT ALL ON TABLE public.edna_mcp_accounts TO service_role;
REVOKE ALL ON TABLE public.edna_mcp_accounts FROM anon, authenticated;

-- Signup rate limiting per client IP (was: EDNA_SIGNUPS Durable Object).
create table if not exists public.edna_mcp_signups (
  ip text primary key,
  day date not null,
  day_count integer not null default 0,
  total integer not null default 0,
  first_at timestamptz not null default now()
);
GRANT ALL ON TABLE public.edna_mcp_signups TO service_role;
REVOKE ALL ON TABLE public.edna_mcp_signups FROM anon, authenticated;

alter table public.edna_mcp_sessions enable row level security;
alter table public.edna_mcp_accounts enable row level security;
alter table public.edna_mcp_signups enable row level security;

-- updated_at maintenance
create or replace function public.edna_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists edna_mcp_sessions_touch on public.edna_mcp_sessions;
create trigger edna_mcp_sessions_touch before update on public.edna_mcp_sessions
  for each row execute function public.edna_touch_updated_at();

drop trigger if exists edna_mcp_accounts_touch on public.edna_mcp_accounts;
create trigger edna_mcp_accounts_touch before update on public.edna_mcp_accounts
  for each row execute function public.edna_touch_updated_at();
