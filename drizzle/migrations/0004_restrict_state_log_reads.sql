DROP POLICY IF EXISTS "Anyone can read state log" ON public.web4_state_log;
GRANT ALL ON public.web4_state_log TO service_role;