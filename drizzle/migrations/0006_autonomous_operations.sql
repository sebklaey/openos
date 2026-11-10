ALTER TABLE public.edna_mcp_accounts ADD COLUMN IF NOT EXISTS revision bigint NOT NULL DEFAULT 0;
ALTER TABLE public.edna_mcp_accounts ADD COLUMN IF NOT EXISTS quarantined boolean NOT NULL DEFAULT false;
CREATE TABLE public.edna_payment_events (
 event_id text PRIMARY KEY, event_type text NOT NULL, object_id text NOT NULL, account_id text,
 payload jsonb NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processed','failed','ignored')),
 attempts integer NOT NULL DEFAULT 0, error_code text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.edna_payment_events TO service_role;
REVOKE ALL ON public.edna_payment_events FROM anon, authenticated;
ALTER TABLE public.edna_payment_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX edna_payment_events_pending ON public.edna_payment_events (updated_at) WHERE status IN ('pending','failed');
CREATE INDEX edna_payment_events_account ON public.edna_payment_events (account_id, created_at DESC);
CREATE TABLE public.edna_operations (
 key text PRIMARY KEY, status text NOT NULL, code text NOT NULL, checked_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.edna_operations TO service_role;
REVOKE ALL ON public.edna_operations FROM anon, authenticated;
ALTER TABLE public.edna_operations ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.edna_revision_bump() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.revision = OLD.revision + 1; RETURN NEW; END; $$;
CREATE TRIGGER edna_accounts_revision BEFORE UPDATE ON public.edna_mcp_accounts FOR EACH ROW EXECUTE FUNCTION public.edna_revision_bump();
CREATE OR REPLACE FUNCTION public.edna_commit_account(p_account text, p_revision bigint, p_patch jsonb, p_event text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE matched integer;
BEGIN
 PERFORM 1 FROM public.edna_mcp_accounts WHERE account_id = p_account AND revision = p_revision AND NOT quarantined FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF p_event IS NOT NULL AND EXISTS (SELECT 1 FROM public.edna_payment_events WHERE event_id=p_event AND status='processed') THEN RETURN true; END IF;
 UPDATE public.edna_mcp_accounts SET ledger_state=p_patch->'ledger_state', balance=(p_patch->>'balance')::integer,
 ledger_head=p_patch->>'ledger_head', usage_count=(p_patch->>'usage_count')::integer, licenses=p_patch->'licenses'
 WHERE account_id=p_account AND revision=p_revision;
 GET DIAGNOSTICS matched = ROW_COUNT;
 IF matched <> 1 THEN RETURN false; END IF;
 IF p_event IS NOT NULL THEN
  UPDATE public.edna_payment_events SET status='processed', error_code=NULL, updated_at=now() WHERE event_id=p_event;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment event missing'; END IF;
 END IF;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.edna_commit_account(text,bigint,jsonb,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.edna_commit_account(text,bigint,jsonb,text) TO service_role;
GRANT ALL ON public.edna_mcp_accounts, public.edna_mcp_sessions, public.edna_mcp_signups TO service_role;
REVOKE ALL ON public.edna_mcp_accounts, public.edna_mcp_sessions, public.edna_mcp_signups FROM anon, authenticated;