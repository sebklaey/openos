-- Genesis visits: häufigste Query ist (identity_hash, created_at DESC)
CREATE INDEX IF NOT EXISTS idx_genesis_visits_identity_created
  ON public.genesis_visits (identity_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_genesis_visits_api_key
  ON public.genesis_visits (api_key_id, created_at DESC)
  WHERE api_key_id IS NOT NULL;

-- Verification logs: Nutzer-Dashboard + API-Key Stats
CREATE INDEX IF NOT EXISTS idx_verification_logs_user_created
  ON public.verification_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_logs_api_key_created
  ON public.verification_logs (api_key_id, created_at DESC)
  WHERE api_key_id IS NOT NULL;

-- API keys: Lookup per key_hash bei jedem API-Call
CREATE INDEX IF NOT EXISTS idx_api_keys_hash_active
  ON public.api_keys (key_hash) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_api_keys_user
  ON public.api_keys (user_id);

-- Web4 balances: Lookup per identity + symbol
CREATE INDEX IF NOT EXISTS idx_web4_balances_identity_symbol
  ON public.web4_balances (identity_hash, symbol);

-- Web4 transfers: Sender/Empfänger History
CREATE INDEX IF NOT EXISTS idx_web4_transfers_from_created
  ON public.web4_transfers (from_identity, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_web4_transfers_to_created
  ON public.web4_transfers (to_identity, created_at DESC);

-- Web4 state log: Identity-Aktivität
CREATE INDEX IF NOT EXISTS idx_web4_state_log_identity_created
  ON public.web4_state_log (identity_hash, created_at DESC);

-- Web4 orders: Open orders pro Pair
CREATE INDEX IF NOT EXISTS idx_web4_orders_pair_status
  ON public.web4_orders (pair, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_web4_orders_identity
  ON public.web4_orders (identity_hash, created_at DESC);

-- Web4 staking
CREATE INDEX IF NOT EXISTS idx_web4_staking_identity
  ON public.web4_staking (identity_hash, symbol);

-- Active sessions: Heartbeat-Cleanup + Lookup
CREATE INDEX IF NOT EXISTS idx_active_sessions_heartbeat
  ON public.active_sessions (last_heartbeat DESC);
CREATE INDEX IF NOT EXISTS idx_active_sessions_identity
  ON public.active_sessions (identity_hash);

-- Chladni flower vault
CREATE INDEX IF NOT EXISTS idx_chladni_vault_identity
  ON public.chladni_flower_vault (identity_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chladni_vault_flower
  ON public.chladni_flower_vault (flower_id);

-- Genesis progress: 1 Row pro Identity
CREATE INDEX IF NOT EXISTS idx_genesis_progress_identity
  ON public.genesis_progress (identity_hash);

-- Device pairings
CREATE INDEX IF NOT EXISTS idx_device_pairings_identity
  ON public.device_pairings (identity_hash);
CREATE INDEX IF NOT EXISTS idx_device_pairings_device
  ON public.device_pairings (device_hash);

-- Subscriptions
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_env
  ON public.subscriptions (user_id, environment, status);

-- Credit balances + transactions
CREATE INDEX IF NOT EXISTS idx_credit_transactions_user_created
  ON public.credit_transactions (user_id, created_at DESC);

-- Epsychograms
CREATE INDEX IF NOT EXISTS idx_epsychograms_identity_week
  ON public.epsychograms (identity_hash, week_start DESC);

-- Stress tests
CREATE INDEX IF NOT EXISTS idx_stress_tests_identity_week
  ON public.stress_tests (identity_hash, week_start DESC);
CREATE INDEX IF NOT EXISTS idx_stress_test_weeks_identity
  ON public.stress_test_weeks (identity_hash, week_start DESC);