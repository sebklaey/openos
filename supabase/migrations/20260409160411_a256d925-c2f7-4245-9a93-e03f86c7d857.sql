
-- ePsychogram: Weekly music therapy analysis of Chladni patterns
CREATE TABLE public.epsychograms (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash TEXT NOT NULL,
  week_start DATE NOT NULL,
  week_end DATE NOT NULL,
  
  -- Frequency spectrum analysis
  dominant_frequencies JSONB NOT NULL DEFAULT '[]'::jsonb,
  harmonic_ratios JSONB NOT NULL DEFAULT '[]'::jsonb,
  resonance_pattern JSONB NOT NULL DEFAULT '[]'::jsonb,
  
  -- Psychological profile vector (algorithmic MT-Analysis)
  psycho_vector DOUBLE PRECISION[] NOT NULL DEFAULT '{}',
  
  -- MT-Analysis results
  emotional_stability DOUBLE PRECISION NOT NULL DEFAULT 0,
  cognitive_rhythm DOUBLE PRECISION NOT NULL DEFAULT 0,
  stress_resonance DOUBLE PRECISION NOT NULL DEFAULT 0,
  flow_coherence DOUBLE PRECISION NOT NULL DEFAULT 0,
  adaptation_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
  
  -- Chladni pattern summary for the week
  chladni_modes_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  visit_count_in_week INTEGER NOT NULL DEFAULT 0,
  
  -- GaslessText blockchain proof
  proof_hash TEXT,
  signature TEXT,
  signed_at TIMESTAMP WITH TIME ZONE,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  UNIQUE(identity_hash, week_start)
);

ALTER TABLE public.epsychograms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access epsychograms"
  ON public.epsychograms FOR ALL
  USING ((SELECT auth.role()) = 'service_role');

CREATE INDEX idx_epsychograms_identity ON public.epsychograms(identity_hash);
CREATE INDEX idx_epsychograms_week ON public.epsychograms(week_start);
