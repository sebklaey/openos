-- 0009 · RFC 7636 PKCE for the standards-compliant OAuth 2.0 endpoints
-- (/oauth/authorize + /oauth/token used by AI clients like ChatGPT).
-- challenge + method are stored on the auth request and verified at token exchange.

alter table public.openos_auth_requests
  add column if not exists code_challenge text,
  add column if not exists code_challenge_method text;
