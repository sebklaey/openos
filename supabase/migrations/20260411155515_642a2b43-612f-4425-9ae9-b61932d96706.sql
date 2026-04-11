
-- Server-side Chladni flower vault for recovery
CREATE TABLE public.chladni_flower_vault (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash TEXT NOT NULL,
  flower_id TEXT NOT NULL,
  fingerprint DOUBLE PRECISION[] NOT NULL DEFAULT '{}',
  modes JSONB NOT NULL DEFAULT '[]',
  signature TEXT,
  session_events INTEGER NOT NULL DEFAULT 0,
  session_duration INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_chladni_vault_identity ON public.chladni_flower_vault(identity_hash);
CREATE UNIQUE INDEX idx_chladni_vault_flower ON public.chladni_flower_vault(identity_hash, flower_id);

ALTER TABLE public.chladni_flower_vault ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read flower vault"
ON public.chladni_flower_vault FOR SELECT
USING (true);

CREATE POLICY "Service role manages flower vault"
ON public.chladni_flower_vault FOR ALL
USING ((SELECT auth.role()) = 'service_role');

-- Recovery attempts tracking
CREATE TABLE public.recovery_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  device_hash TEXT NOT NULL,
  matched_identity TEXT,
  flowers_generated INTEGER NOT NULL DEFAULT 0,
  flowers_matched INTEGER NOT NULL DEFAULT 0,
  confidence DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_recovery_device ON public.recovery_attempts(device_hash, created_at);

ALTER TABLE public.recovery_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read recovery attempts"
ON public.recovery_attempts FOR SELECT
USING (true);

CREATE POLICY "Service role manages recovery attempts"
ON public.recovery_attempts FOR ALL
USING ((SELECT auth.role()) = 'service_role');
