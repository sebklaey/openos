-- 0010 · Auto top-up — customer-configured automatic credit purchase.
--
-- When enabled and the balance drops below the configured threshold, the
-- saved payment method is charged off-session for the configured quantity
-- (1 credit = €0.01). Server-only table: all reads/writes go through the
-- edna-mcp Edge Function with account authentication (unchanged access model).

create table if not exists public.edna_auto_topups (
  account_id text not null primary key references public.edna_mcp_accounts(account_id) on delete cascade,
  enabled boolean not null default false,
  threshold bigint not null default 100,
  quantity bigint not null default 1000,
  stripe_customer_id text,
  stripe_payment_method text,
  pm_brand text,
  pm_last4 text,
  last_topup_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.edna_auto_topups enable row level security;  -- service-role only, no client policies
