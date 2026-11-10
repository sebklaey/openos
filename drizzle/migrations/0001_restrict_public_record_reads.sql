DROP POLICY IF EXISTS "Anyone can read orders" ON public.web4_orders;
DROP POLICY IF EXISTS "Anyone can read tokens" ON public.web4_tokens;
DROP POLICY IF EXISTS "Public read session proofs" ON public.session_proofs;
REVOKE SELECT ON TABLE public.web4_orders, public.web4_tokens, public.session_proofs FROM anon, authenticated;
GRANT ALL ON TABLE public.web4_orders, public.web4_tokens, public.session_proofs TO service_role;
