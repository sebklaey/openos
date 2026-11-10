DROP POLICY IF EXISTS "Anyone can read flower vault" ON public.chladni_flower_vault;
DROP POLICY IF EXISTS "Anyone can read transfers" ON public.web4_transfers;
DROP POLICY IF EXISTS "Anyone can read balances" ON public.web4_balances;
GRANT ALL ON public.chladni_flower_vault TO service_role;
GRANT ALL ON public.web4_transfers TO service_role;
GRANT ALL ON public.web4_balances TO service_role;