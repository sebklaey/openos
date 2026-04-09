
-- Active sessions table for cross-browser detection
CREATE TABLE public.active_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE,
  identity_hash TEXT NOT NULL DEFAULT '',
  device_ip TEXT NOT NULL,
  user_agent TEXT,
  browser_fingerprint TEXT NOT NULL DEFAULT '',
  behavioral_vector JSONB NOT NULL DEFAULT '[]',
  last_heartbeat TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.active_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access active_sessions"
  ON public.active_sessions FOR ALL
  USING ((SELECT auth.role()) = 'service_role');

CREATE INDEX idx_active_sessions_ip ON public.active_sessions(device_ip);
CREATE INDEX idx_active_sessions_heartbeat ON public.active_sessions(last_heartbeat);
CREATE INDEX idx_active_sessions_identity ON public.active_sessions(identity_hash);
