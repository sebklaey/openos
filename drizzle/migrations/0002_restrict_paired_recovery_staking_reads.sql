DROP POLICY IF EXISTS "Anyone can read paired vectors" ON public.paired_edna_vectors;
DROP POLICY IF EXISTS "Anyone can read recovery attempts" ON public.recovery_attempts;
DROP POLICY IF EXISTS "Anyone can read staking" ON public.web4_staking;
REVOKE SELECT ON TABLE public.paired_edna_vectors, public.recovery_attempts, public.web4_staking FROM anon, authenticated;
GRANT ALL ON TABLE public.paired_edna_vectors, public.recovery_attempts, public.web4_staking TO service_role;
