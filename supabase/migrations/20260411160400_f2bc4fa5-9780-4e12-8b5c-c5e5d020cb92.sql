
ALTER TABLE public.chladni_flower_vault DROP COLUMN IF EXISTS fingerprint;
ALTER TABLE public.chladni_flower_vault DROP COLUMN IF EXISTS modes;
ALTER TABLE public.chladni_flower_vault ADD COLUMN IF NOT EXISTS fingerprint_hash TEXT NOT NULL DEFAULT '';
