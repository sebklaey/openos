
-- Table for storing behavioral vectors from API verification sessions
CREATE TABLE public.genesis_visits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash TEXT NOT NULL,
  vector JSONB NOT NULL DEFAULT '[]',
  raw_vector JSONB NOT NULL DEFAULT '[]',
  match_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  session_duration INTEGER NOT NULL DEFAULT 0,
  cycle_number INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL DEFAULT 'api',
  api_key_id UUID REFERENCES public.api_keys(id) ON DELETE SET NULL,
  day_of_week INTEGER NOT NULL DEFAULT 0,
  hour_of_day INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.genesis_visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access genesis_visits"
  ON public.genesis_visits FOR ALL
  USING ((SELECT auth.role()) = 'service_role');

CREATE INDEX idx_genesis_visits_identity ON public.genesis_visits(identity_hash);
CREATE INDEX idx_genesis_visits_created ON public.genesis_visits(created_at);

-- Table for tracking genesis protocol progress per identity
CREATE TABLE public.genesis_progress (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash TEXT NOT NULL UNIQUE,
  current_cycle INTEGER NOT NULL DEFAULT 1,
  phase TEXT NOT NULL DEFAULT 'collection',
  total_visits INTEGER NOT NULL DEFAULT 0,
  unique_days TEXT[] NOT NULL DEFAULT '{}',
  confidence DOUBLE PRECISION NOT NULL DEFAULT 0,
  match_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
  cross_cycle_match DOUBLE PRECISION NOT NULL DEFAULT 0,
  is_genesis_ready BOOLEAN NOT NULL DEFAULT false,
  envelope JSONB DEFAULT NULL,
  cycle_data JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.genesis_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access genesis_progress"
  ON public.genesis_progress FOR ALL
  USING ((SELECT auth.role()) = 'service_role');

CREATE INDEX idx_genesis_progress_identity ON public.genesis_progress(identity_hash);
CREATE INDEX idx_genesis_progress_ready ON public.genesis_progress(is_genesis_ready);
