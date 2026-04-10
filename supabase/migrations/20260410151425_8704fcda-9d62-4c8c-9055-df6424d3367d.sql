
-- Web4 v2 Chain Reset: Alle bisherigen Daten ungültig
TRUNCATE TABLE public.web4_transfers CASCADE;
TRUNCATE TABLE public.web4_orders CASCADE;
TRUNCATE TABLE public.web4_staking CASCADE;
TRUNCATE TABLE public.web4_balances CASCADE;
TRUNCATE TABLE public.web4_tokens CASCADE;
TRUNCATE TABLE public.web4_state_log CASCADE;
TRUNCATE TABLE public.genesis_progress CASCADE;
TRUNCATE TABLE public.genesis_visits CASCADE;
TRUNCATE TABLE public.active_sessions CASCADE;
TRUNCATE TABLE public.device_pairings CASCADE;
TRUNCATE TABLE public.pairing_requests CASCADE;
TRUNCATE TABLE public.epsychograms CASCADE;
TRUNCATE TABLE public.stress_tests CASCADE;
TRUNCATE TABLE public.stress_test_weeks CASCADE;

-- Mark the start of Web4 v2
INSERT INTO public.web4_state_log (mutation_type, identity_hash, payload, signature)
VALUES ('chain-reset-v2', 'system', '{"version": "2.0", "reason": "Full chain reset - Chladni-first genesis", "previous_chain": "invalid"}'::jsonb, 'web4-v2-genesis');
