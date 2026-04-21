INSERT INTO public.platforms (domain, display_name, public_key, dns_challenge, verified, verified_at, contact_email)
VALUES ('openos.space', 'OpenOS', 'pk_live_c434e52de8978d4cb3b1b714cc7228c7', 'openos-verify=self-registered', true, now(), 'sebastian@openos.space')
ON CONFLICT (domain) DO UPDATE SET
  public_key = EXCLUDED.public_key,
  verified = true,
  verified_at = now();