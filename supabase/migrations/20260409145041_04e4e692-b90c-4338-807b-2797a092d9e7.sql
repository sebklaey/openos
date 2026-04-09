-- Table for permanent device pairings linked to same identity
CREATE TABLE public.device_pairings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  identity_hash TEXT NOT NULL,
  device_hash TEXT NOT NULL,
  device_name TEXT NOT NULL DEFAULT 'Unknown Device',
  is_primary BOOLEAN NOT NULL DEFAULT false,
  current_cycle INTEGER NOT NULL DEFAULT 1,
  certificates_earned JSONB NOT NULL DEFAULT '[]'::jsonb,
  paired_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  last_seen TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(identity_hash, device_hash)
);

ALTER TABLE public.device_pairings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access device_pairings"
ON public.device_pairings FOR ALL
USING ((SELECT auth.role()) = 'service_role');

-- Table for temporary pairing requests (QR code flow)
CREATE TABLE public.pairing_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pairing_code TEXT NOT NULL UNIQUE,
  identity_hash TEXT NOT NULL,
  device_hash TEXT NOT NULL,
  device_name TEXT NOT NULL DEFAULT 'Unknown Device',
  status TEXT NOT NULL DEFAULT 'pending',
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '5 minutes'),
  accepted_by_device TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.pairing_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access pairing_requests"
ON public.pairing_requests FOR ALL
USING ((SELECT auth.role()) = 'service_role');