CREATE TABLE public.edna_pair_requests (
  pair_key text PRIMARY KEY,
  submitted_by text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.edna_pair_requests TO service_role;
ALTER TABLE public.edna_pair_requests ENABLE ROW LEVEL SECURITY;