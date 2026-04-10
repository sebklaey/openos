
-- Web4 Token Registry — canonical source of truth for all tokens
CREATE TABLE public.web4_tokens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  token_id TEXT NOT NULL UNIQUE,
  standard TEXT NOT NULL DEFAULT 'W20',
  name TEXT NOT NULL,
  symbol TEXT NOT NULL UNIQUE,
  decimals INTEGER NOT NULL DEFAULT 18,
  total_supply NUMERIC NOT NULL DEFAULT 0,
  max_supply NUMERIC,
  creator TEXT NOT NULL,
  creation_signature TEXT NOT NULL DEFAULT '',
  mintable BOOLEAN NOT NULL DEFAULT true,
  burnable BOOLEAN NOT NULL DEFAULT false,
  paused BOOLEAN NOT NULL DEFAULT false,
  sealed BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Web4 Balances — per-identity token holdings
CREATE TABLE public.web4_balances (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash TEXT NOT NULL,
  symbol TEXT NOT NULL,
  balance NUMERIC NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(identity_hash, symbol)
);

-- Web4 Transfers — signed transfer log
CREATE TABLE public.web4_transfers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  symbol TEXT NOT NULL,
  from_identity TEXT NOT NULL,
  to_identity TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  signature TEXT NOT NULL DEFAULT '',
  sig_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Web4 Exchange Orders — global order book
CREATE TABLE public.web4_orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash TEXT NOT NULL,
  pair TEXT NOT NULL,
  side TEXT NOT NULL DEFAULT 'buy',
  amount NUMERIC NOT NULL,
  price NUMERIC NOT NULL,
  filled NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  signature TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Web4 Staking Positions
CREATE TABLE public.web4_staking (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash TEXT NOT NULL,
  symbol TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  staked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  stake_signature TEXT NOT NULL DEFAULT '',
  price_at_stake NUMERIC NOT NULL DEFAULT 0,
  rewards_accrued NUMERIC NOT NULL DEFAULT 0,
  rewards_claimed NUMERIC NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Web4 State Mutation Log — append-only audit trail
CREATE TABLE public.web4_state_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  mutation_type TEXT NOT NULL,
  identity_hash TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  signature TEXT NOT NULL DEFAULT '',
  sig_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS: Web4 is transparent — everyone can read, only service role can write
ALTER TABLE public.web4_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web4_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web4_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web4_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web4_staking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web4_state_log ENABLE ROW LEVEL SECURITY;

-- Public read access for all Web4 tables
CREATE POLICY "Anyone can read tokens" ON public.web4_tokens FOR SELECT USING (true);
CREATE POLICY "Anyone can read balances" ON public.web4_balances FOR SELECT USING (true);
CREATE POLICY "Anyone can read transfers" ON public.web4_transfers FOR SELECT USING (true);
CREATE POLICY "Anyone can read orders" ON public.web4_orders FOR SELECT USING (true);
CREATE POLICY "Anyone can read staking" ON public.web4_staking FOR SELECT USING (true);
CREATE POLICY "Anyone can read state log" ON public.web4_state_log FOR SELECT USING (true);

-- Service role write access
CREATE POLICY "Service role manages tokens" ON public.web4_tokens FOR ALL USING ((SELECT auth.role()) = 'service_role');
CREATE POLICY "Service role manages balances" ON public.web4_balances FOR ALL USING ((SELECT auth.role()) = 'service_role');
CREATE POLICY "Service role manages transfers" ON public.web4_transfers FOR ALL USING ((SELECT auth.role()) = 'service_role');
CREATE POLICY "Service role manages orders" ON public.web4_orders FOR ALL USING ((SELECT auth.role()) = 'service_role');
CREATE POLICY "Service role manages staking" ON public.web4_staking FOR ALL USING ((SELECT auth.role()) = 'service_role');
CREATE POLICY "Service role manages state log" ON public.web4_state_log FOR ALL USING ((SELECT auth.role()) = 'service_role');

-- Indexes for performance at scale
CREATE INDEX idx_web4_balances_identity ON public.web4_balances(identity_hash);
CREATE INDEX idx_web4_balances_symbol ON public.web4_balances(symbol);
CREATE INDEX idx_web4_transfers_symbol ON public.web4_transfers(symbol);
CREATE INDEX idx_web4_orders_pair_status ON public.web4_orders(pair, status);
CREATE INDEX idx_web4_orders_identity ON public.web4_orders(identity_hash);
CREATE INDEX idx_web4_staking_identity ON public.web4_staking(identity_hash);
CREATE INDEX idx_web4_state_log_type ON public.web4_state_log(mutation_type);

-- Enable Realtime for live sync tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.web4_tokens;
ALTER PUBLICATION supabase_realtime ADD TABLE public.web4_balances;
ALTER PUBLICATION supabase_realtime ADD TABLE public.web4_transfers;
ALTER PUBLICATION supabase_realtime ADD TABLE public.web4_orders;
