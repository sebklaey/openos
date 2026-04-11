
-- Table to store shared EDNA vectors from paired devices
CREATE TABLE public.paired_edna_vectors (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash text NOT NULL,
  device_hash text NOT NULL,
  weighted_vector jsonb NOT NULL DEFAULT '[]'::jsonb,
  raw_vector jsonb NOT NULL DEFAULT '[]'::jsonb,
  match_score double precision NOT NULL DEFAULT 0,
  edna_name text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(identity_hash, device_hash)
);

-- Enable RLS
ALTER TABLE public.paired_edna_vectors ENABLE ROW LEVEL SECURITY;

-- Only service role can manage
CREATE POLICY "Service role full access paired_edna_vectors"
ON public.paired_edna_vectors FOR ALL
USING ((SELECT auth.role() AS role) = 'service_role'::text);

-- Anyone can read (needed for cross-device sync)
CREATE POLICY "Anyone can read paired vectors"
ON public.paired_edna_vectors FOR SELECT
USING (true);

-- Index for fast lookup
CREATE INDEX idx_paired_edna_vectors_identity ON public.paired_edna_vectors(identity_hash);
