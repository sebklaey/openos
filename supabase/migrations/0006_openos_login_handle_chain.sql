-- 0013 · Login with OpenOS — EDNA ID handle + Chladni chain login
--
-- The consent page no longer asks for the account key. End users type their
-- EDNA ID handle and prove continuity with their live Chladni pattern:
-- the edge function verifies handle commitment + vault overlap against the
-- latest synced chain export (edna_chain_snapshots), tracking the required
-- streak of 3 consecutive 100% matches per login request.

alter table public.openos_auth_requests
  add column if not exists handle_norm text,            -- normalized EDNA ID handle for this login
  add column if not exists verify_streak integer not null default 0,   -- consecutive 100% Chladni matches
  add column if not exists verify_attempts integer not null default 0; -- hard cap against brute force
