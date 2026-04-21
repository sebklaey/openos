-- Platforms registry
CREATE TABLE IF NOT EXISTS public.platforms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  domain text NOT NULL UNIQUE,
  display_name text NOT NULL,
  public_key text NOT NULL UNIQUE,
  dns_challenge text NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  contact_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Heartbeat events log
CREATE TABLE IF NOT EXISTS public.edna_events (
  id bigserial PRIMARY KEY,
  platform text NOT NULL,
  session_id text NOT NULL,
  edna_hash text NOT NULL,
  liveness numeric(4,3) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS edna_events_platform_time
  ON public.edna_events (platform, created_at DESC);

CREATE INDEX IF NOT EXISTS edna_events_recent
  ON public.edna_events (created_at DESC);

-- RLS
ALTER TABLE public.platforms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edna_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read verified platforms"
  ON public.platforms FOR SELECT
  USING (verified = true);

CREATE POLICY "Service role full access platforms"
  ON public.platforms FOR ALL
  USING ((SELECT auth.role()) = 'service_role');

CREATE POLICY "Service role full access edna_events"
  ON public.edna_events FOR ALL
  USING ((SELECT auth.role()) = 'service_role');