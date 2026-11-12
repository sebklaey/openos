CREATE TABLE public.edna_linked_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id text NOT NULL,
  device_label text NOT NULL,
  key_x text NOT NULL,
  key_y text NOT NULL,
  endorsed_by_x text NOT NULL,
  endorsement_sig text NOT NULL,
  endorsed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (key_x, key_y)
);
GRANT ALL ON public.edna_linked_devices TO service_role;
ALTER TABLE public.edna_linked_devices ENABLE ROW LEVEL SECURITY;
CREATE INDEX edna_linked_devices_account_idx ON public.edna_linked_devices(account_id);