
-- Stress Test individual results (20 per day, 1 day per week)
CREATE TABLE public.stress_tests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash TEXT NOT NULL,
  week_start DATE NOT NULL,
  test_number INTEGER NOT NULL CHECK (test_number BETWEEN 1 AND 20),
  
  -- Cold-start recognition performance
  recognition_time_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT false,
  
  -- What was tested
  edna_vector_matched BOOLEAN NOT NULL DEFAULT false,
  chladni_matched BOOLEAN NOT NULL DEFAULT false,
  psycho_vector_matched BOOLEAN NOT NULL DEFAULT false,
  
  -- Scores
  edna_similarity DOUBLE PRECISION NOT NULL DEFAULT 0,
  chladni_similarity DOUBLE PRECISION NOT NULL DEFAULT 0,
  psycho_similarity DOUBLE PRECISION NOT NULL DEFAULT 0,
  overall_accuracy DOUBLE PRECISION NOT NULL DEFAULT 0,
  
  -- Error details
  error_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.stress_tests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access stress_tests"
  ON public.stress_tests FOR ALL
  USING ((SELECT auth.role()) = 'service_role');

CREATE INDEX idx_stress_tests_identity_week ON public.stress_tests(identity_hash, week_start);

-- Weekly stress test summary
CREATE TABLE public.stress_test_weeks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash TEXT NOT NULL,
  week_start DATE NOT NULL,
  
  tests_completed INTEGER NOT NULL DEFAULT 0,
  tests_passed INTEGER NOT NULL DEFAULT 0,
  average_recognition_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
  best_recognition_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
  worst_recognition_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
  
  overall_accuracy DOUBLE PRECISION NOT NULL DEFAULT 0,
  edna_accuracy DOUBLE PRECISION NOT NULL DEFAULT 0,
  chladni_accuracy DOUBLE PRECISION NOT NULL DEFAULT 0,
  psycho_accuracy DOUBLE PRECISION NOT NULL DEFAULT 0,
  
  -- Pattern improvements discovered
  pattern_improvements JSONB NOT NULL DEFAULT '[]'::jsonb,
  accuracy_trend DOUBLE PRECISION NOT NULL DEFAULT 0,
  
  proof_hash TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  UNIQUE(identity_hash, week_start)
);

ALTER TABLE public.stress_test_weeks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access stress_test_weeks"
  ON public.stress_test_weeks FOR ALL
  USING ((SELECT auth.role()) = 'service_role');

CREATE INDEX idx_stress_test_weeks_identity ON public.stress_test_weeks(identity_hash);
