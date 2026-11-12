-- 0004 · EDNA MCP ledger scale-out — O(chain) per call → O(1)
--
-- Before: every metered call re-read, re-verified and re-wrote the ENTIRE
-- ledger_state (all entries) inside a revision-checked commit — quadratic over
-- an account's lifetime and a guaranteed revision conflict under parallel calls
-- (observed live: -32042 "concurrent update" at 6 concurrent same-account calls).
--
-- After: chain entries live in an append-only table (one INSERT per entry, no
-- row contention). The accounts row keeps only mirrors (balance, ledger_head,
-- ledger_count). All balance movements go through edna_append_entry_atomic:
-- one transaction, one short row lock, head-chained — conflicts degenerate to a
-- cheap head-refresh retry instead of a failed call.
--
-- Chain format, crypto (SHA-384 · AES-256-GCM · ECDSA P-384), quarantine and
-- audit semantics are unchanged; existing chains are backfilled byte-identically.

-- ── Append-only entry storage ──
create table if not exists public.edna_mcp_ledger_entries (
  account_id text not null references public.edna_mcp_accounts(account_id) on delete cascade,
  i integer not null,                -- chain index, equals entry->>'i'
  entry jsonb not null,            -- { i, prevHash, hash, iv, ct, sig } — payload stays AES-256-GCM ciphertext
  created_at timestamptz not null default now(),
  primary key (account_id, i)
);
alter table public.edna_mcp_ledger_entries enable row level security;  -- service-role only, no client policies (unchanged access model)

alter table public.edna_mcp_accounts add column if not exists ledger_count integer not null default 0;

-- ── Backfill: move existing entries into the table, slim the mirror to a header ──
insert into public.edna_mcp_ledger_entries (account_id, i, entry)
select a.account_id, (e->>'i')::integer, e
from public.edna_mcp_accounts a
cross join lateral jsonb_array_elements(coalesce(a.ledger_state->'entries', '[]'::jsonb)) e
on conflict (account_id, i) do nothing;

update public.edna_mcp_accounts
set ledger_count = coalesce(jsonb_array_length(ledger_state->'entries'), 0),
    ledger_state = jsonb_build_object(
      'v', 1,
      'accountId', account_id,
      'head', coalesce(ledger_state->>'head', repeat('0', 96)),
      'balance', coalesce((ledger_state->>'balance')::integer, 0),
      'count', coalesce(jsonb_array_length(ledger_state->'entries'), 0),
      'entries', '[]'::jsonb)
where coalesce(jsonb_array_length(ledger_state->'entries'), 0) > 0;

-- ── Atomic ledger append (charge path: delta -1 + meter; rare ops: any delta) ──
-- Returns: 'ok' | 'insufficient' | 'head_conflict' | 'not_found'.
-- 'insufficient' is only returned when the head matched, i.e. the balance guard
-- itself refused — never confused with a concurrency artifact.
create or replace function public.edna_append_entry_atomic(
  p_account text,
  p_prev_head text,
  p_entry jsonb,
  p_new_head text,
  p_balance_delta integer,
  p_meter boolean default false
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare v_i integer;
begin
  update public.edna_mcp_accounts
     set balance = balance + p_balance_delta,
         ledger_head = p_new_head,
         ledger_count = ledger_count + 1,
         usage_count = usage_count + case when p_meter then 1 else 0 end
    where account_id = p_account
     and balance + p_balance_delta >= 0
     and coalesce(ledger_head, repeat('0', 96)) = p_prev_head
  returning ledger_count - 1 into v_i;   -- server-derived chain index (post-increment − 1)

  if found then
    -- Invariant: head match in the WHERE clause proves the chain position did
    -- not move since the caller's read, so the caller's i must equal the
    -- server-derived index. A mismatch means a bug, not a race — roll the whole
    -- transaction back (exception) instead of silently corrupting the chain.
    if (p_entry->>'i')::integer is distinct from v_i then
      raise exception 'index_conflict: client i % != server i %', (p_entry->>'i')::integer, v_i
        using errcode = 'P0002';
    end if;
    insert into public.edna_mcp_ledger_entries (account_id, i, entry)
    values (p_account, v_i, p_entry);
    return 'ok';
  end if;

  if not exists (select 1 from public.edna_mcp_accounts where account_id = p_account) then
    return 'not_found';
  end if;
  if exists (select 1 from public.edna_mcp_accounts
             where account_id = p_account
               and coalesce(ledger_head, repeat('0', 96)) = p_prev_head) then
    return 'insufficient';
  end if;
  return 'head_conflict';
end;
$$;

-- ── License-included metering: no balance movement, no entry, still atomic ──
create or replace function public.edna_meter_included(p_account text)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.edna_mcp_accounts
     set usage_count = usage_count + 1
   where account_id = p_account;
  return case when found then 'ok' else 'not_found' end;
end;
$$;