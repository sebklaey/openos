ALTER TABLE public.edna_linked_devices ADD COLUMN IF NOT EXISTS merged_account_id text;
CREATE INDEX IF NOT EXISTS edna_linked_devices_merged_idx ON public.edna_linked_devices (merged_account_id);