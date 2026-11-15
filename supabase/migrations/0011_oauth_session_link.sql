-- 0011 · Account-bound OAuth completion + MCP session inheritance.
-- /oauth/complete lets a user approve an AI-client connection with their
-- already-logged-in EDNA account (account key session on openos.space) —
-- no OpenOS login page needed. The app's current MCP session id is stored
-- on the auth request and copied to the access token at exchange, so an
-- AI client connecting via OAuth lands directly in the user's live session
-- (proof/identity/context continuity) without passing a session id itself.

alter table public.openos_auth_requests
  add column if not exists mcp_session_id text;

alter table public.openos_access_tokens
  add column if not exists mcp_session_id text;
