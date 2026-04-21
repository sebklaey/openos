-- Existence-based Proof: anonymous, ephemeral session proofs.
-- No identity, no cross-session linkage. Only: "a human was here, in a session, at this time".

CREATE TABLE IF NOT EXISTS public.session_proofs (
  id BIGSERIAL PRIMARY KEY,
  account_ref TEXT NOT NULL,           -- optional: platform:handle the proof is "attached to" (e.g. "x:sebklaey"), or "anon"
  session_nonce TEXT NOT NULL,         -- random per-session, links proofs WITHIN one session only
  block_index INTEGER NOT NULL,        -- 0 = genesis of session, N = Nth proof
  prev_hash TEXT NOT NULL,             -- chain link within session
  proof_hash TEXT NOT NULL,            -- this block's hash
  entropy_hash TEXT NOT NULL,          -- behavioral entropy snapshot hash
  liveness NUMERIC NOT NULL DEFAULT 0, -- 0..1 confidence this was a live human
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS session_proofs_account_recent
  ON public.session_proofs (account_ref, created_at DESC);
CREATE INDEX IF NOT EXISTS session_proofs_session
  ON public.session_proofs (session_nonce, block_index);

ALTER TABLE public.session_proofs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read session proofs"
  ON public.session_proofs FOR SELECT USING (true);

CREATE POLICY "Service role manages session proofs"
  ON public.session_proofs FOR ALL
  USING ((SELECT auth.role()) = 'service_role');

-- Drop the old identity-based trust_checks cache (we now compute live from session_proofs).
DROP TABLE IF EXISTS public.trust_checks;