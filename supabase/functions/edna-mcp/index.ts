// EDNA MCP — Supabase Edge Function (Lovable-hosted production endpoint).
// Replaces the Cloudflare Worker (deploy/cloudflare-worker.js + edna-billing.js)
// 1:1: same MCP protocol, same tools, same account-key model, same CNSA-2.0
// credit hash-chain (EDNALedger module, unchanged). Durable Objects are
// replaced by three Postgres tables (see migration 0003_edna_mcp.sql) with
// optimistic concurrency on the ledger head.
//
// Endpoints (relative to /functions/v1/edna-mcp):
//   GET  /            → product info / link to openos.space
//   GET  /healthz     → liveness + version
//   POST /mcp         → MCP Streamable HTTP (JSON-RPC)
//   POST /account/create | /account/login | /account/status | /account/ledger
//   POST /billing/checkout
//   POST /stripe/webhook
//   Login with OpenOS (passwordless IdP, SDK @openos/login):
//   POST /login/register | /login/begin | /login/handle_start | /login/verify | /login/token
//   GET  /login/request | /login/userinfo | /login/jwks
//
// Auth: Authorization: Bearer edna2_…  or  X-EDNA-Key / ?key=.
// Free-Beta keys (edna1_…) are revoked on every route.
// Secrets (set in Lovable/Supabase, never in this repo): STRIPE_SECRET_KEY,
// STRIPE_WEBHOOK_SECRET, EDNA_LEDGER_MASTER, EDNA_LEDGER_SIGNING_KEY_JWK.
//
// License: EPCAL-1.0 — Copyright (c) 2026 Sebastian Kläy (@sebklaey). All rights reserved.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { createRemoteJWKSet, jwtVerify, SignJWT, generateKeyPair, exportJWK, importJWK } from 'npm:jose@5'
import { verifyStripeSignature } from './webhook-signature.ts'
import { activeLicense, retryConflict } from './payment-rules.ts'
import { recordEvent, processEvent, runOperations } from './operations.ts'
import { authenticateCronRequest } from '../_shared/cron-auth.ts'
import { createStripeClient } from '../_shared/stripe.ts'
import './vendor/edna-ledger.js'
import './vendor/edna-chain.js'
import './vendor/response-controller.js'

const EDNALedger = (globalThis as any).EDNALedger
const EDNAIDChain = (globalThis as any).EDNAIDChain
const EDNAResponse = (globalThis as any).EDNAResponse

const PROTOCOL_VERSION = '2024-11-05'
const SERVER_INFO = { name: 'edna-mcp-supabase', version: '1.4.2-main.1' }
const OFFICIAL_SITE = 'https://openos.space'
const CONTACT = OFFICIAL_SITE + '/app#account'

const PRICING = {
  currency: 'EUR',
  credit: { priceCents: 1, minQuantity: 100, label: 'Usage Credit' },
  licenses: {
    pro:      { name: 'Professional',      priceCents: 990000,  termDays: 365,
                scope: '1 production product, MCP/API/SDK usage included (fair use), attribution seal' },
    business: { name: 'Business',          priceCents: 2990000, termDays: 365,
                scope: 'Up to 5 products / 1M MAU, usage included, priority support, roadmap vote' },
    resale:   { name: 'Enterprise Resale', priceCents: 9900000, termDays: 365,
                scope: 'Sublicense EDNA in your own products, unlimited end customers, resale rights, SLA, dedicated support' },
  },
  welcomeCredits: 100,
}

const SIGNUP_DAILY_LIMIT = Number(Deno.env.get('SIGNUP_DAILY_LIMIT') || 25)
const SIGNUP_TOTAL_LIMIT = Number(Deno.env.get('SIGNUP_TOTAL_LIMIT') || 250)

const VERIFICATION_INFO = {
  claim: 'Every published EDNA-1 claim is independently testable.',
  repository: 'https://github.com/sebklaey/EDNA-verification',
  engine: 'src/edna.js',
  harness: 'node verification/run-tests.mjs',
  vectors: 'verification/edna-test-vectors.json',
  results: 'verification/test-results.json',
  license: 'EPCAL-1.0',
  official_site: OFFICIAL_SITE,
  note: 'Latest test results are read from the repository, not bundled.',
}

const TOOLS: Array<{ name: string; description: string; inputSchema: { type: string; properties: Record<string, unknown>; required?: string[] } }> = [
  { name: 'edna.submit_proof', description: 'Submit the current human proof (score, classification, quantized signals, hash pattern, optional context/reading/process). Consent REQUIRED: scope.mcp === true. Never raw biometrics.', inputSchema: { type: 'object', properties: { confidence: { type: 'number' }, classification: { type: 'string', enum: ['gathering_data', 'bot', 'likely_bot', 'uncertain', 'human_verified'] }, signals: { type: 'object' }, hashPattern: { type: 'string' }, context: { type: 'object' }, reading: { type: 'object' }, process: { type: 'object' }, consent: { type: 'object' }, timestamp: { type: 'string' } }, required: ['confidence', 'classification', 'consent'] } },
  { name: 'edna.get_human_proof', description: 'Current human proof { confidence, classification } for this session.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.get_signal_vector', description: 'Quantized 16-channel behavioral signal vector of this session.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.get_human_context', description: 'Time-aware human context: dynamics, tempo trend, pauses, cautious indicators with limits.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.get_verification_info', description: 'How to independently verify the engine (open protocol).', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.id.genesis', description: 'EDNA ID (production): device-bound EDNA ID (ECDSA-P256 keypair, signed handle, genesis from latest proof). Consent REQUIRED: scope.id === true. Continuity proof — never a real-world identity.', inputSchema: { type: 'object', properties: { handle: { type: 'string' }, consent: { type: 'object' } }, required: ['handle', 'consent'] } },
  { name: 'edna.id.feed', description: 'EDNA ID (production): feed latest proof into the chain; grows only on full human verification.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.id.status', description: 'EDNA ID (production): chain status + measured identity-confidence curve (99%+ = research target).', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.id.memory', description: "EDNA ID (production): memory layer live | session | longterm (vs the user's OWN anchor).", inputSchema: { type: 'object', properties: { layer: { type: 'string', enum: ['live', 'session', 'longterm'] } } } },
  { name: 'edna.id.verify_resume', description: 'EDNA ID (production): resume gate — reference-window match (>=0.85), never last-hash alone.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.id.integrity', description: 'EDNA ID (production): verify signatures + linkage over full log and checkpoint chain.', inputSchema: { type: 'object', properties: { checkpointsOnly: { type: 'boolean' } } } },
  { name: 'edna.id.export_state', description: 'EDNA ID (production): local state export — no private key, no raw signals, no plaintext handle.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.id.revoke', description: 'EDNA ID (production): real LOCAL deletion — key, vault, model, log destroyed.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna_identity_create', description: 'EDNA ID (production): seal the device-signed identity anchor — only after edna.id.genesis and ≥3 minutes of full human verification on the Chladni hash chain. The seal is a device-key signature; it can only be created on the user\'s device (this endpoint validates it).', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna_identity_verify', description: 'EDNA ID (production): verify a handle against the genesis handle commitment + live Chladni pattern vs account vault. Three consecutive 100% matches authenticate the session into the EDNA ID account (behavioral login); any miss resets the streak.', inputSchema: { type: 'object', properties: { handle: { type: 'string' }, signals: { type: 'object' } }, required: ['handle'] } },
  { name: 'edna.get_response_guidance', description: 'Adaptive Response Layer (production): overridable mode (FLOW/FOCUS/EXPLORE/EXECUTE/REFLECT) from consented dynamics. The humanness score is NEVER an input.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.get_writing_process', description: 'Writing-process channel (production): HOW the current message came to be — typing bursts, thinking pauses (the reason is never inferred), correction runs, tempo dynamics and a quantized 12-step timeline. Never content, never key identity.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.get_live_brief', description: 'One-call live brief for continuous perception: current proof + human context + writing process + response guidance in a single pull. Call before each answer while an EDNA session is streaming.', inputSchema: { type: 'object', properties: {} } },
]
for (const t of TOOLS) {
  t.inputSchema.properties.session = { type: 'string', description: 'Test session id [a-zA-Z0-9_-]{1,64} — sensor bridge and AI client must use the SAME id. Omit to use the X-EDNA-Session header or the "default" session.' }
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Access-Control-Expose-Headers': 'WWW-Authenticate',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,MCP-Protocol-Version,MCP-Session-Id,Accept,X-EDNA-Session,X-EDNA-Key,stripe-signature,apikey',
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors, ...headers } })
}

async function sha384Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-384', new TextEncoder().encode(input))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function generateAccountKey(): string {
  const rnd = crypto.getRandomValues(new Uint8Array(16))
  let body = ''
  for (const b of rnd) body += b.toString(16).padStart(2, '0')
  return 'edna2_' + body
}

const accountIdFromKey = async (key: string) => (await sha384Hex('edna-account-id-v1|' + key)).slice(0, 32)
const keyHash = async (key: string) => sha384Hex('edna-account-key-v1|' + key)

// ── Supabase client (service role — server-mediated only) ──
function db() {
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new Error('Database not configured')
  return createClient(url, key)
}

// ── Account store (was: EdnaAccount Durable Object) ──
// The full EDNALedger object is reconstructed from ledger_state on every op —
// identical behaviour to the worker, with optimistic concurrency on ledger_head.
function newLedger(accountId: string) {
  const masterSecret = Deno.env.get('EDNA_LEDGER_MASTER')
  if (!masterSecret) throw new Error('EDNA ledger not configured')
  let signingKeyJwk: any = null
  try { signingKeyJwk = JSON.parse(Deno.env.get('EDNA_LEDGER_SIGNING_KEY_JWK') || 'null') } catch { throw new Error('Signing configuration unavailable') }
  if (signingKeyJwk?.kty !== 'EC' || signingKeyJwk?.crv !== 'P-384' || !signingKeyJwk?.d) throw new Error('Signing configuration unavailable')
  return EDNALedger.createLedger({
    masterSecret,
    accountId,
    signingKeyJwk,
  })
}

async function accountLogin(accountKey: string) {
  const accountId = await accountIdFromKey(accountKey)
  const svc = db()
  const { data: row, error } = await svc.from('edna_mcp_accounts').select('*').eq('account_id', accountId).maybeSingle()
  if (error) return { err: error.message }
  if (!row) return { err: 'invalid account key', code: 'invalid_key' }
  if (row.quarantined) return { err: 'Account temporarily protected following an integrity alert. Access is paused.', code: 'account_quarantined' }
  const now = Date.now()
  if (Number(row.locked_until) > now) return { err: 'locked — too many failed logins, try again later', code: 'locked' }
  if (row.key_hash !== await keyHash(accountKey)) {
    const fails = Number(row.login_fails) + 1
    const patch: Record<string, unknown> = { login_fails: fails }
    if (fails >= 10) { patch.locked_until = now + 10 * 60 * 1000; patch.login_fails = 0 }
    await svc.from('edna_mcp_accounts').update(patch).eq('account_id', accountId)
    return { err: 'invalid account key', code: 'invalid_key' }
  }
  if (Number(row.login_fails) > 0) {
    await svc.from('edna_mcp_accounts').update({ login_fails: 0 }).eq('account_id', accountId)
  }
  return accountStatusFromRow(row)
}

async function accountStatusFromRow(row: any) {
  const licenses = (row.licenses || []).map((l: any) => ({
    ...l, status: l.status === 'revoked' ? 'revoked' : activeLicense(l) ? 'active' : 'expired',
  }))
  return {
    accountId: row.account_id, handle: row.handle,
    balance: row.balance, ledgerHead: row.ledger_head,
    ledgerEntries: row.ledger_count ?? row.ledger_state?.count ?? row.ledger_state?.entries?.length ?? 0,
    usageCount: row.usage_count,
    licenses,
    activeLicense: licenses.find((l: any) => l.status === 'active') || null,
  }
}

/** Run a rare account op (purchase/grant/license) with ledger reconstruction
 *  from the append-only entry table + optimistic persist (0004). */
async function accountOp(accountId: string, op: (ledger: any, row: any) => Promise<any>, eventId?: string): Promise<any> {
  return retryConflict(() => accountOpOnce(accountId, op, eventId))
}
async function accountOpOnce(accountId: string, op: (ledger: any, row: any) => Promise<any>, eventId?: string) {
  const svc = db()
  const { data: row, error } = await svc.from('edna_mcp_accounts').select('*').eq('account_id', accountId).maybeSingle()
  if (error) return { err: error.message }
  if (!row) return { err: 'account not found', code: 'invalid_key' }
  const ledger = newLedger(accountId)
  if (row.quarantined) return { err: 'Account protected', code: 'account_quarantined' }
  const hs = headerState(row)
  ledger.importHeader(hs)
  const baseCount = hs.count
  let verified = false
  try { verified = (await ledger.loadEntries(await loadChainEntries(svc, accountId, row)))?.ok === true } catch { verified = false }
  if (!verified) {
    await svc.from('edna_mcp_accounts').update({ quarantined: true }).eq('account_id', accountId)
    return { err: 'Ledger integrity alert; account protected', code: 'ledger_integrity_failed' }
  }
  const result = await op(ledger, row)
  if (result && result.err !== undefined && result.err !== null && result.__noPersist) return result
  // Persist new chain entries first (append-only table, one row each); a
  // conflicting index means another writer won — surface as a retryable conflict.
  const newEntries = typeof ledger.entriesSince === 'function' ? ledger.entriesSince(baseCount) : []
  for (const e of newEntries) {
    const delta = e._type === 'consume' ? -e._amount : e._type === 'license' ? 0 : e._amount
    const { data: res, error: rpcErr } = await svc.rpc('edna_append_entry_atomic', {
      p_account: accountId, p_prev_head: e.prevHash, p_entry: e,
      p_new_head: e.hash, p_balance_delta: delta, p_meter: false,
    })
    if (rpcErr) return { err: 'Account update unavailable', code: 'activation_retry' }
    if (res !== 'ok') return { err: 'concurrent update — retry the request', code: 'concurrency_conflict' }
  }
  // Mirror patch: account metadata only — balance/head/count are owned by the RPC.
  const patch: Record<string, unknown> = {
    ledger_state: ledger.exportState ? ledger.exportState() : row.ledger_state,
    usage_count: row.usage_count,
    licenses: row.licenses,
    login_fails: row.login_fails,
    locked_until: row.locked_until,
  }
  const { data: committed, error: upErr } = await svc.rpc('edna_commit_account', { p_account: accountId, p_revision: row.revision, p_patch: patch, p_event: eventId || null })
  if (upErr) return { err: 'Account update unavailable', code: 'activation_retry' }
  if (!committed) return { err: 'concurrent update — retry the request', code: 'concurrency_conflict' }
  return { ...result, balance: ledger.balance, ledgerHead: ledger.head }
}

async function accountCreate(accountKey: string, handle: string) {
  const accountId = await accountIdFromKey(accountKey)
  const svc = db()
  // Handles are friendly, non-unique names (many users may share the same
  // name; a second device may reuse the first device's handle). Identity is
  // carried by the chain + device keys, never by the handle alone.
  const ledger = newLedger(accountId)
  if (PRICING.welcomeCredits > 0) {
    await ledger.append({ type: 'grant', amount: PRICING.welcomeCredits, detail: { reason: 'welcome', kind: 'signup' } })
  }
  const { error } = await svc.from('edna_mcp_accounts').insert({
    account_id: accountId,
    key_hash: await keyHash(accountKey),
    handle: handle || null,
    ledger_state: ledger.exportState(),
    balance: ledger.balance,
    ledger_head: ledger.head,
  })
  if (error) {
    if (error.code === '23505') return { err: 'account already exists' }
    return { err: error.message }
  }
  return {
    accountId, balance: ledger.balance,
    note: 'SAVE YOUR ACCOUNT KEY NOW. It is shown once and cannot be recovered — without it the account (and any credits/licenses on it) is inaccessible.',
  }
}

const ZERO_HEAD = '0'.repeat(96)

/** Load this account's chain entries from the append-only table
 *  (legacy fallback: pre-0004 snapshots carried them inside ledger_state). */
async function loadChainEntries(svc: any, accountId: string, row: any): Promise<any[]> {
  const { data } = await svc.from('edna_mcp_ledger_entries').select('entry')
    .eq('account_id', accountId).order('i', { ascending: true })
  const fromTable = (data || []).map((r: any) => r.entry)
  if (fromTable.length) return fromTable
  const legacy = row?.ledger_state?.entries
  return Array.isArray(legacy) ? legacy : []
}

function headerState(row: any) {
  return {
    v: 1,
    accountId: row.account_id,
    head: row.ledger_head || row.ledger_state?.head || ZERO_HEAD,
    balance: Number(row.balance ?? row.ledger_state?.balance ?? 0),
    count: Number(row.ledger_count ?? row.ledger_state?.count ?? row.ledger_state?.entries?.length ?? 0),
  }
}

/**
 * Meter one usage unit — O(1) fast path (0004): no chain rebuild, no
 * ledger_state rewrite. The signed entry is appended via one atomic RPC that
 * moves balance + head + count + meter in a single transaction; a concurrent
 * charge degrades to a cheap head-refresh retry instead of a failed call.
 * Rare ops (purchases, grants, licenses) still go through accountOp below.
 */
async function accountCharge(accountId: string, tool: string) {
  const svc = db()
  let { data: row, error } = await svc.from('edna_mcp_accounts')
    .select('account_id, balance, ledger_head, ledger_count, ledger_state, licenses, usage_count, quarantined')
    .eq('account_id', accountId).maybeSingle()
  if (error) return { err: error.message }
  if (!row) return { err: 'account not found', code: 'invalid_key' }
  if (row.quarantined) return { err: 'Account protected', code: 'account_quarantined' }

  const active = (row.licenses || []).map((l: any) => ({ ...l, status: l.status === 'revoked' ? 'revoked' : activeLicense(l) ? 'active' : 'expired' }))
    .find((l: any) => l.status === 'active')
  if (active) {
    await svc.rpc('edna_meter_included', { p_account: accountId })
    return { charged: 0, reason: 'included in active license ' + active.tier, usageCount: Number(row.usage_count) + 1, license: active.tier }
  }

  for (let attempt = 0; attempt < 12; attempt++) {
    const hs = headerState(row)
    const ledger = newLedger(accountId)
    ledger.importHeader(hs)
    let appended: any
    try {
      appended = await ledger.append({ type: 'consume', amount: 1, detail: { tool: tool || 'mcp' } })
    } catch (e: any) {
      if (e?.code === 'insufficient_credits') {
        return { err: 'out of credits — buy credits or an annual license: ' + OFFICIAL_SITE + '/', code: 'insufficient_credits', balance: e.balance }
      }
      throw e
    }
    const { data: res, error: rpcErr } = await svc.rpc('edna_append_entry_atomic', {
      p_account: accountId, p_prev_head: hs.head, p_entry: appended.fullEntry,
      p_new_head: ledger.head, p_balance_delta: -1, p_meter: true,
    })
    if (rpcErr && !String(rpcErr.message || '').includes('index_conflict')) {
      return { err: 'Account update unavailable', code: 'activation_retry' }
    }
    if (rpcErr || res === 'head_conflict') {
      // index or head conflict — another charge landed first; back off with
      // jitter, refresh mirrors and retry (immediate retries just collide again)
      await new Promise(r => setTimeout(r, Math.min(400, 20 * 2 ** attempt) * (0.5 + Math.random())))
      const fresh = await svc.from('edna_mcp_accounts')
        .select('balance, ledger_head, ledger_count, ledger_state, usage_count')
        .eq('account_id', accountId).maybeSingle()
      if (fresh.error || !fresh.data) return { err: 'Account update unavailable', code: 'activation_retry' }
      row = { ...row, ...fresh.data }
      continue
    }
    if (res === 'ok') {
      const newBalance = hs.balance - 1
      if (newBalance < 5000) await maybeAutoTopup(accountId, newBalance)
      return { charged: 1, balance: newBalance, usageCount: Number(row.usage_count) + 1, ledgerHead: ledger.head }
    }
    if (res === 'insufficient') {
      return { err: 'out of credits — buy credits or an annual license: ' + OFFICIAL_SITE + '/', code: 'insufficient_credits', balance: hs.balance }
    }
    if (res === 'not_found') return { err: 'account not found', code: 'invalid_key' }
  }
  return { err: 'concurrent update — retry the request', code: 'concurrency_conflict' }
}

async function accountGrantPurchase(accountId: string, arg: { kind: string; quantity: number; tier?: string; stripeSessionId?: string; subscriptionId?: string; validUntil?: string }, eventId?: string) {
  return accountOp(accountId, async (ledger: any, _row: any) => {
    if (arg.stripeSessionId) {
      const existing = await ledger.exportDecrypted()
      if (existing.some((e: any) => e.record?.detail?.stripeSessionId === arg.stripeSessionId || (arg.stripePaymentIntentId && e.record?.detail?.stripePaymentIntentId === arg.stripePaymentIntentId))) {
        return { ok: true, duplicate: true }
      }
    }
    if (arg.kind === 'credits') {
      const quantity = Math.max(1, Math.min(100000000000, Number(arg.quantity) || 0))
      await ledger.append({ type: 'purchase', amount: quantity, detail: { kind: 'credits', stripeSessionId: arg.stripeSessionId } })
      return { ok: true }
    }
    const tier = (PRICING.licenses as any)[arg.tier || '']
    if (!tier) return { err: 'unknown license tier', __noPersist: true }
    const validFrom = new Date()
    const validUntil = new Date(validFrom.getTime() + tier.termDays * 864e5)
    ;(_row.licenses = Array.isArray(_row.licenses) ? _row.licenses : []).push({
      tier: arg.tier, name: tier.name, validFrom: validFrom.toISOString(),
      validUntil: arg.validUntil || validUntil.toISOString(), stripeSessionId: arg.stripeSessionId, subscriptionId: arg.subscriptionId, scope: tier.scope,
    })
    await ledger.append({ type: 'license', amount: tier.priceCents,
      detail: { kind: 'license', tier: arg.tier, priceCents: tier.priceCents, currency: PRICING.currency, stripeSessionId: arg.stripeSessionId } })
    return { ok: true, license: _row.licenses[_row.licenses.length - 1] }
  }, eventId)
}

/** Auto top-up: when the balance drops below the customer's threshold, charge
 *  the saved card off-session and append the purchase to the ledger. Failures
 *  never break the metered call — they are logged and retried on the next
 *  charge that crosses the threshold. Rate-limited to one attempt / 60 s. */
async function maybeAutoTopup(accountId: string, balanceAfter: number) {
  try {
    const svc = db()
    const { data: cfg } = await svc.from('edna_auto_topups')
      .select('enabled, threshold, quantity, stripe_customer_id, stripe_payment_method, last_topup_at')
      .eq('account_id', accountId).maybeSingle()
    if (!cfg || !cfg.enabled || !cfg.stripe_customer_id || !cfg.stripe_payment_method) return
    if (balanceAfter >= Number(cfg.threshold)) return
    if (cfg.last_topup_at && Date.now() - Date.parse(cfg.last_topup_at) < 60000) return
    const quantity = Math.max(100, Math.min(100000000000, Number(cfg.quantity) || 1000))
    // Re-check the stored balance so concurrent charges cannot double-topup.
    const { data: acc } = await svc.from('edna_mcp_accounts').select('balance').eq('account_id', accountId).maybeSingle()
    if (!acc || Number(acc.balance) >= Number(cfg.threshold)) return
    const stripe = createStripeClient('live')
    const pi = await stripe.paymentIntents.create({
      customer: cfg.stripe_customer_id,
      payment_method: cfg.stripe_payment_method,
      amount: quantity,                 // 1 credit = €0.01
      currency: PRICING.currency.toLowerCase(),
      confirm: true,
      off_session: true,
      description: `OpenOS auto top-up — ${quantity} credits`,
      metadata: { accountId, kind: 'auto_topup', quantity: String(quantity) },
    })
    if (pi.status !== 'succeeded') return
    const grant = await accountGrantPurchase(accountId, { kind: 'credits', quantity, stripePaymentIntentId: pi.id } as any)
    if (!grant?.err) {
      await svc.from('edna_auto_topups').update({ last_topup_at: new Date().toISOString() }).eq('account_id', accountId)
    }
  } catch (e: any) {
    console.error('auto top-up failed:', e?.message || e)
  }
}

async function accountLedgerView(accountId: string) {  const svc = db()
  const { data: row, error } = await svc.from('edna_mcp_accounts')
    .select('account_id, balance, ledger_head, ledger_count, ledger_state')
    .eq('account_id', accountId).maybeSingle()
  if (error) return { err: error.message }
  if (!row) return { err: 'account not found', code: 'invalid_key' }
  const ledger = newLedger(accountId)
  ledger.importHeader(headerState(row))
  // Full verification replays every stored entry (audit path, not hot path).
  const integrity = await ledger.loadEntries(await loadChainEntries(svc, accountId, row))
  if (integrity?.ok !== true) return { err: 'Ledger integrity alert', code: 'ledger_integrity_failed' }
  return { entries: await ledger.exportDecrypted(), chain: integrity }
}

// ── Signup gate (was: EdnaSignupGate Durable Object) ──
async function signupAllowed(ip: string): Promise<{ ok: boolean; code?: string; retryAfterSec?: number }> {
  const svc = db()
  const day = new Date().toISOString().slice(0, 10)
  const { data: row } = await svc.from('edna_mcp_signups').select('*').eq('ip', ip).maybeSingle()
  const rec = row || { ip, day, day_count: 0, total: 0 }
  const stale = rec.day !== day
  const dayCount = stale ? 0 : Number(rec.day_count)
  if (dayCount >= SIGNUP_DAILY_LIMIT || Number(rec.total) >= SIGNUP_TOTAL_LIMIT) {
    return { ok: false, code: 'signup_rate_limited', retryAfterSec: 86400 }
  }
  const { error } = await svc.from('edna_mcp_signups').upsert({
    ip, day, day_count: dayCount + 1, total: Number(rec.total) + 1,
  })
  if (error) return { ok: false, code: error.message }
  return { ok: true }
}

// ── Sessions (was: EdnaSession Durable Object) ──
function newState() {
  return {
    latestProof: null as any, latestContext: null as any, latestReading: null as any,
    latestProcess: null as any, latestConsent: null as any,
    idChain: null as any,
    idConsent: { granted: false, scope: null, at: null },
    modeState: { current: 'FLOW', pending: null, streak: 0 },
  }
}

function resolveSession(args: any, header: string | null): string | null {
  const provided = (args && args.session) || header || null
  if (!provided) return 'default'
  const s = String(provided).trim()
  return /^[a-zA-Z0-9_-]{1,64}$/.test(s) ? s : null
}

function snapshotOf(s: any) {
  let chain = null
  try { if (s.idChain) chain = s.idChain.exportState() } catch { /* not initialized */ }
  return {
    latestProof: s.latestProof, latestContext: s.latestContext, latestReading: s.latestReading,
    latestProcess: s.latestProcess, latestConsent: s.latestConsent,
    idConsent: s.idConsent, modeState: s.modeState, chain,
  }
}

const needConsent = (consent: any, key: string) =>
  consent && consent.granted === true && consent.scope && consent.scope[key] === true

async function callTool(name: string, args: any, state: any) {
  switch (name) {
    case 'edna.submit_proof': {
      if (typeof args.confidence !== 'number' || !args.classification) return { err: 'confidence (number) and classification (string) are required' }
      if (!needConsent(args.consent, 'mcp')) return { err: 'consent required — consent: { granted: true, scope: { mcp: true }, at }' }
      state.latestProof = { confidence: Math.max(0, Math.min(0.999, args.confidence)), classification: args.classification, signals: args.signals || {}, hashPattern: args.hashPattern || null, timestamp: args.timestamp || new Date().toISOString() }
      state.latestConsent = { granted: true, scope: args.consent.scope, at: args.consent.at || state.latestProof.timestamp }
      if (args.context && typeof args.context === 'object') state.latestContext = { ...args.context, submittedAt: state.latestProof.timestamp }
      if (args.reading && typeof args.reading === 'object') state.latestReading = args.reading
      if (args.process && typeof args.process === 'object') state.latestProcess = { ...args.process, submittedAt: state.latestProof.timestamp }
      return { ok: true, received: state.latestProof.timestamp, product: 'EDNA MCP main-live production v1.4.2-main.1 (Supabase/Lovable) — commercial use requires paid credits or an annual license (EPCAL-1.0)' }
    }
    case 'edna.get_human_proof':
      if (!state.latestProof) return { status: 'no_data', hint: 'no proof submitted yet' }
      return { confidence: state.latestProof.confidence, classification: state.latestProof.classification, hashPattern: state.latestProof.hashPattern, timestamp: state.latestProof.timestamp, consent: state.latestConsent }
    case 'edna.get_signal_vector':
      if (!state.latestProof) return { status: 'no_data' }
      return { signals: state.latestProof.signals, timestamp: state.latestProof.timestamp, consent: state.latestConsent }
    case 'edna.get_human_context':
      if (!state.latestContext) return { status: 'no_data', hint: 'host app submits edna.getHumanContext() via edna.submit_proof after consent', consent: state.latestConsent }
      return { ...state.latestContext, sensoric: state.latestContext.sensoric || state.latestReading || undefined, consent: state.latestConsent }
    case 'edna.get_verification_info':
      return VERIFICATION_INFO
    case 'edna.id.genesis': {
      if (!needConsent(args.consent, 'id')) return { err: 'consent required — consent: { granted: true, scope: { id: true }, at }' }
      if (!args.handle || !String(args.handle).trim()) return { err: 'handle required' }
      if (state.idChain) return { err: 'chain already initialized — revoke first' }
      state.idChain = EDNAIDChain.createChain({})
      try {
        const g = await state.idChain.genesis(String(args.handle).trim(), state.latestProof)
        state.idConsent = { granted: true, scope: args.consent.scope, at: args.consent.at || new Date().toISOString() }
        return { ...g, consent: state.idConsent, honestLimit: 'An EDNA ID proves continuity of behavior — never a real-world identity by itself.' }
      } catch (e: any) {
        state.idChain = null
        return { err: e.message }
      }
    }
    case 'edna.id.feed': {
      if (!state.idChain) return { status: 'no_chain', hint: 'call edna.id.genesis first' }
      if (!state.latestProof) return { status: 'no_data', hint: 'submit a proof first' }
      return { ...(await state.idChain.feed(state.latestProof)), consent: state.idConsent }
    }
    case 'edna.id.status': {
      if (!state.idChain) return { status: 'no_chain', hint: 'call edna.id.genesis first' }
      return { ...state.idChain.status(), identityConfidence: state.idChain.identityConfidence(), consent: state.idConsent }
    }
    case 'edna.id.memory': {
      if (!state.idChain) return { status: 'no_chain', hint: 'call edna.id.genesis first' }
      const layer = ['live', 'session', 'longterm'].includes(args.layer) ? args.layer : 'live'
      return { layer, ...state.idChain.memory[layer](), consent: state.idConsent }
    }
    case 'edna.id.verify_resume': {
      if (!state.idChain) return { status: 'no_chain', hint: 'call edna.id.genesis first' }
      if (!state.latestProof) return { status: 'no_data', hint: 'no fresh proof to match' }
      const v = await state.idChain.verifyResume(state.latestProof.signals || {})
      return { ...v, note: 'Resume is decided by reference-window match, never by the last hash alone.' }
    }
    case 'edna.id.integrity': {
      if (!state.idChain) return { status: 'no_chain', hint: 'call edna.id.genesis first' }
      return state.idChain.verifyIntegrity(!!args.checkpointsOnly)
    }
    case 'edna.id.export_state': {
      if (!state.idChain) return { status: 'no_chain', hint: 'call edna.id.genesis first' }
      return { ...state.idChain.exportState(), doesNotContain: 'private key, raw biometric signals, plaintext handle' }
    }
    case 'edna.id.revoke': {
      if (!state.idChain) return { status: 'no_chain' }
      const r = state.idChain.revokeAll()
      state.idChain = null
      state.idConsent = { granted: false, scope: null, at: null }
      return { ...r, note: 'Complete LOCAL deletion — copies that already left this device cannot be retracted.' }
    }
    case 'edna_identity_create': {
      if (!state.idChain) return { status: 'no_chain', hint: 'edna_identity_create requires genesis first — call edna.id.genesis' }
      const es = state.idChain.enrollStatus()
      if (!es.ready) return { status: 'building', verifiedMs: es.verifiedMs, requiredMs: es.requiredMs, remainingMs: es.remainingMs, note: 'keep interacting — the Chladni chain needs ≥3 minutes of full human verification before an identity can be sealed', consent: state.idConsent }
      const blockCheck = await state.idChain.verifyIdentityBlock()
      return { status: 'created', ednaId: es.ednaId, deviceKeyId: es.deviceKeyId, verifiedMs: es.verifiedMs, requiredMs: es.requiredMs, identityBlock: es.identity, deviceSignatureValid: blockCheck.ok, consent: state.idConsent, note: 'The anchor itself is sealed on the user\'s device (device-key signature); this endpoint validates the exported, signed state.' }
    }
    case 'edna_identity_verify': {
      if (!state.idChain) return { status: 'no_chain', hint: 'edna_identity_verify requires genesis first — call edna.id.genesis' }
      if (!state.latestProof && !args.signals) return { status: 'no_data', hint: 'submit a proof via edna.submit_proof first, or pass signals explicitly' }
      const live = args.signals || state.latestProof.signals || {}
      const v = await state.idChain.verifyIdentity(String(args.handle || ''), live)
      return { ...v, loggedIn: !!v.identityAuth, consent: state.idConsent }
    }
    case 'edna.get_response_guidance': {
      if (!state.latestContext) return { status: 'no_data', hint: 'no human context submitted yet' }
      return { ...EDNAResponse.getResponseGuidance({ context: state.latestContext, modeState: state.modeState }), consent: state.latestConsent }
    }
    case 'edna.get_writing_process': {
      if (!state.latestProcess) return { status: 'no_data', hint: 'no writing-process stream submitted yet — the sensor bridge streams it with edna.submit_proof (process field)' }
      return { ...state.latestProcess, consent: state.latestConsent }
    }
    case 'edna.get_live_brief': {
      if (!state.latestProof && !state.latestContext && !state.latestProcess) return { status: 'no_data', hint: 'no EDNA stream in this session yet — start the sensor bridge with this session id' }
      return {
        proof: state.latestProof ? { confidence: state.latestProof.confidence, classification: state.latestProof.classification, timestamp: state.latestProof.timestamp } : null,
        humanContext: state.latestContext || null,
        writingProcess: state.latestProcess || null,
        guidance: state.latestContext ? EDNAResponse.getResponseGuidance({ context: state.latestContext, modeState: state.modeState }) : null,
        consent: state.latestConsent,
        limits: ['interaction patterns, not emotions', 'quantized values only', 'call again before each answer while the session streams'],
      }
    }
    default:
      return { err: `Unknown tool: ${name}` }
  }
}

async function sessionCall(sessionId: string, name: string, args: any) {
  const svc = db()
  const { data: row, error } = await svc.from('edna_mcp_sessions').select('state').eq('session_id', sessionId).maybeSingle()
  if (error) return { err: error.message }
  const state = newState()
  const snap = row?.state || {}
  try {
    state.latestProof = snap.latestProof || null
    state.latestContext = snap.latestContext || null
    state.latestReading = snap.latestReading || null
    state.latestProcess = snap.latestProcess || null
    state.latestConsent = snap.latestConsent || null
    if (snap.idConsent) state.idConsent = snap.idConsent
    if (snap.modeState) state.modeState = snap.modeState
    if (snap.chain) {
      state.idChain = EDNAIDChain.createChain({})
      await state.idChain.importState(snap.chain) // verify-only without the original key
    }
  } catch { /* a corrupt snapshot never blocks a session */ }
  const out = await callTool(name, args, state)
  const next = snapshotOf(state)
  const { data: updated, error: upErr } = await svc.from('edna_mcp_sessions')
    .upsert({ session_id: sessionId, state: next }, { onConflict: 'session_id' })
    .select('session_id')
  if (upErr) return { err: upErr.message }
  return out
}

// ── Auth ──
async function keyFromRequest(req: Request, url: URL): Promise<string | null> {
  const auth = req.headers.get('Authorization') || ''
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim()
  return (req.headers.get('X-EDNA-Key') || '').trim() || null
}

// ── OAuth (AI clients) ──
const PROJECT_REF = (Deno.env.get('SUPABASE_URL') || '').match(/https:\/\/([a-z0-9]+)\./)?.[1] || 'fbxzacsslrrmivdzjctx'
const OAUTH_ISSUER = `https://${PROJECT_REF}.supabase.co/auth/v1`
// Public-facing OpenOS authorization server (RFC 8414) — AI clients like
// ChatGPT/Claude discover OAuth via openos.space, never the Supabase domain.
const PUBLIC_BASE = OFFICIAL_SITE
const MCP_RESOURCE = `${PUBLIC_BASE}/mcp`
const RESOURCE_METADATA = `${PUBLIC_BASE}/.well-known/oauth-protected-resource`
const JWKS = createRemoteJWKSet(new URL(OAUTH_ISSUER + '/.well-known/jwks.json'))
const oauthChallenge = (msg: string) => json({ error: msg, code: 'oauth_required' }, 401, {
  'WWW-Authenticate': `Bearer resource_metadata="${RESOURCE_METADATA}"`,
})
async function accountFromOAuth(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: OAUTH_ISSUER, audience: 'authenticated' })
    if (!payload.sub || !(payload as any).client_id) return null // only OAuth-issued tokens, never copied sessions
    const { data } = await db().from('edna_oauth_links').select('account_id').eq('user_id', payload.sub).maybeSingle()
    return data?.account_id || null
  } catch { return null }
}
const oauthEmail = (accountId: string) => `${accountId}@accounts.openos.space`
async function oauthSession(accountKey: string) {
  const st = await accountLogin(accountKey)
  if ('err' in st) return { err: st.err }
  const accountId = await accountIdFromKey(accountKey)
  const svc = db()
  const email = oauthEmail(accountId)
  const { data: link } = await svc.from('edna_oauth_links').select('user_id').eq('account_id', accountId).maybeSingle()
  if (!link) {
    const { data: created, error } = await svc.auth.admin.createUser({ email, email_confirm: true, user_metadata: { edna_account: accountId } })
    let userId = created?.user?.id
    if (error || !userId) {
      const { data: list } = await svc.auth.admin.listUsers({ page: 1, perPage: 1000 })
      userId = list?.users?.find((u: any) => u.email === email)?.id
    }
    if (!userId) return { err: 'sign-in temporarily unavailable' }
    await svc.from('edna_oauth_links').upsert({ user_id: userId, account_id: accountId })
  }
  const { data: gen, error: genErr } = await svc.auth.admin.generateLink({ type: 'magiclink', email })
  if (genErr || !gen?.properties?.hashed_token) return { err: 'sign-in temporarily unavailable' }
  return { tokenHash: gen.properties.hashed_token, accountId }
}

// ── Login with OpenOS (passwordless identity provider, SDK @openos/login) ──
// Authorization-code flow: /login/register → /login/begin → consent page on
// openos.space → /login/handle_start + /login/verify (EDNA ID handle + live
// Chladni chain — the user types their handle and simply moves the mouse;
// 3 consecutive 100% pattern matches against the synced account vault
// authenticate the login) → code → /login/token → opaque access token +
// ES256 id_token (verified via /login/jwks). No passwords, no account keys
// anywhere in the flow.
const LOGIN_ISSUER = `https://${PROJECT_REF}.supabase.co/functions/v1/edna-mcp`
const hex = (n: number) => {
  const rnd = crypto.getRandomValues(new Uint8Array(n))
  let s = ''
  for (const b of rnd) s += b.toString(16).padStart(2, '0')
  return s
}
const loginId = (prefix: string) => `${prefix}_${hex(12)}`
const validRedirectUri = (u: string) => {
  try {
    const parsed = new URL(u)
    if (parsed.protocol === 'https:') return true
    return parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  } catch { return false }
}
async function loginSigningKey(svc: ReturnType<typeof db>) {
  const { data } = await svc.from('openos_signing_keys').select('kid, jwk').order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (data?.jwk?.d) return data
  const pair = await generateKeyPair('ES256', { extractable: true })
  const jwk: any = await exportJWK(pair.privateKey)
  const kid = 'osl_' + (await sha384Hex(JSON.stringify(jwk))).slice(0, 16)
  jwk.kid = kid; jwk.alg = 'ES256'; jwk.use = 'sig'
  const { error } = await svc.from('openos_signing_keys').insert({ kid, jwk })
  if (error) {
    // two isolates raced the lazy init — use the winner's key
    const { data: retry } = await svc.from('openos_signing_keys').select('kid, jwk').order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (retry?.jwk?.d) return retry
    throw new Error('signing key unavailable')
  }
  return { kid, jwk }
}

// EDNA ID account login: resolve an account by its Genesis handle and load the
// latest synced Chladni chain export (device pubkey + handle commitment + vault).
async function accountIdByHandle(svc: ReturnType<typeof db>, norm: string) {
  const own = await accountIdByHandleRaw(svc, norm)
  if (!own) return null
  // A device's own EDNA ID merged into a main account by sound pairing logs into the main account.
  const { data: m } = await svc.from('edna_linked_devices').select('account_id').eq('merged_account_id', own).limit(1).maybeSingle()
  return (m?.account_id as string) || own
}

async function accountIdByHandleRaw(svc: ReturnType<typeof db>, norm: string) {
  const esc = norm.replace(/[\\%_]/g, (c) => '\\' + c)
  // Several accounts may share a legacy handle: prefer the newest one that has a synced chain.
  const { data } = await svc.from('edna_mcp_accounts').select('account_id').ilike('handle', esc).order('created_at', { ascending: false }).limit(20)
  if (!data || !data.length) return null
  for (const row of data) {
    const { data: snap } = await svc.from('edna_chain_snapshots').select('id').eq('account_id', row.account_id).limit(1).maybeSingle()
    if (snap) return row.account_id as string
  }
  return data[0].account_id as string
}

// Handles are friendly, NON-UNIQUE names — every "Max Müller" may use their own
// name, and a second device may reuse the first device's handle. The handle is
// only a light hint; the real identity check is the vault pattern + device keys.
// All login endpoints therefore iterate EVERY candidate account with that
// handle and let the cryptographic / behavioral match decide.
async function accountCandidatesByHandle(svc: ReturnType<typeof db>, norm: string): Promise<string[]> {
  const esc = norm.replace(/[\\%_]/g, (c) => '\\' + c)
  const { data } = await svc.from('edna_mcp_accounts').select('account_id').ilike('handle', esc).order('created_at', { ascending: false }).limit(50)
  const mains: string[] = []
  for (const row of data || []) {
    const { data: m } = await svc.from('edna_linked_devices').select('account_id').eq('merged_account_id', row.account_id).neq('kind', 'passkey').limit(1).maybeSingle()
    const main = (m?.account_id as string) || (row.account_id as string)
    if (!mains.includes(main)) mains.push(main)
  }
  return mains
}

async function verifyP256(x: string, y: string, sigHex: string, msg: string) {
  try {
    if (!/^[0-9a-f]{128}$/.test(sigHex)) return false
    const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    const sig = new Uint8Array(sigHex.match(/../g)!.map((b) => parseInt(b, 16)))
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, new TextEncoder().encode(msg))
  } catch { return false }
}

// All login keys of one EDNA ID: the Genesis device + devices linked offline by sound.
async function accountDeviceKeys(svc: ReturnType<typeof db>, accountId: string, ex: any) {
  const keys: { x: string; y: string }[] = []
  if (ex?.loginPublicJwk?.x) keys.push({ x: ex.loginPublicJwk.x, y: ex.loginPublicJwk.y })
  const { data } = await svc.from('edna_linked_devices').select('key_x, key_y').eq('account_id', accountId).neq('kind', 'passkey').limit(10)
  for (const d of data || []) keys.push({ x: d.key_x, y: d.key_y })
  return keys
}

// ── WebAuthn passkeys (platform authenticator: Touch ID / Face ID / Android biometrics) ──
// Passkeys live in the OS keychain / secure enclave, not in browser storage —
// deleting the PWA or clearing site data cannot remove them. Public halves are
// stored as P-256 points (key_x/key_y) in edna_linked_devices with kind='passkey'
// plus mirrored inside the chain snapshot export, so a paired-device account
// restore carries them along.
const B64U_DEC = (s: string) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}
const B64U_ENC = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
// Fixed DER prefix of a P-256 ECDSA SubjectPublicKeyInfo; the key is prefix || 04 || x || y.
const SPKI_P256_PREFIX = '3059301306072a8648ce3d020106082a8648ce3d030107034200'
function spkiToXY(spki: Uint8Array): { x: string; y: string } | null {
  const hex = [...spki].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (!hex.startsWith(SPKI_P256_PREFIX) || hex.length !== SPKI_P256_PREFIX.length + 130) return null
  const point = hex.slice(SPKI_P256_PREFIX.length)
  if (!point.startsWith('04')) return null
  return { x: point.slice(2, 66), y: point.slice(66, 130) }
}
function xyToSpki(x: string, y: string): Uint8Array {
  return new Uint8Array((SPKI_P256_PREFIX + '04' + x + y).match(/../g)!.map((b) => parseInt(b, 16)))
}
// WebAuthn ECDSA signatures are DER-encoded; WebCrypto expects raw r||s.
function derToRawEcdsa(der: Uint8Array): Uint8Array | null {
  try {
    if (der[0] !== 0x30) return null
    let i = der[1] & 0x80 ? 2 + (der[1] & 0x7f) : 2
    if (der[i] !== 0x02) return null
    let r = der.slice(i + 2, i + 2 + der[i + 1])
    const j = i + 2 + der[i + 1]
    if (der[j] !== 0x02) return null
    let s = der.slice(j + 2, j + 2 + der[j + 1])
    if (r.length === 33 && r[0] === 0) r = r.slice(1)
    if (s.length === 33 && s[0] === 0) s = s.slice(1)
    if (r.length > 32 || s.length > 32) return null
    const out = new Uint8Array(64)
    out.set(r, 32 - r.length); out.set(s, 64 - s.length)
    return out
  } catch { return null }
}
async function accountPasskeys(svc: ReturnType<typeof db>, accountId: string, ex: any): Promise<{ credentialId: string; x: string; y: string }[]> {
  const out: { credentialId: string; x: string; y: string }[] = []
  const seen = new Set<string>()
  for (const p of Array.isArray(ex?.passkeys) ? ex.passkeys : []) {
    if (typeof p?.credentialId !== 'string' || typeof p?.spki !== 'string' || seen.has(p.credentialId)) continue
    const xy = spkiToXY(B64U_DEC(p.spki))
    if (xy) { seen.add(p.credentialId); out.push({ credentialId: p.credentialId, ...xy }) }
  }
  const { data } = await svc.from('edna_linked_devices').select('credential_id, key_x, key_y').eq('account_id', accountId).eq('kind', 'passkey').limit(10)
  for (const d of data || []) {
    if (!d.credential_id || seen.has(d.credential_id)) continue
    seen.add(d.credential_id)
    out.push({ credentialId: d.credential_id, x: d.key_x, y: d.key_y })
  }
  return out
}
async function verifyPasskeyAssertion(x: string, y: string, pk: any, expectedMessage: string): Promise<boolean> {
  try {
    const clientDataBytes = B64U_DEC(String(pk.clientDataJSON || ''))
    const clientData = JSON.parse(new TextDecoder().decode(clientDataBytes))
    if (clientData.type !== 'webauthn.get') return false
    if (clientData.challenge !== B64U_ENC(new TextEncoder().encode(expectedMessage))) return false
    if (!['https://openos.space', 'https://www.openos.space', 'https://app.openos.space'].includes(String(clientData.origin || ''))) return false
    const authData = B64U_DEC(String(pk.authenticatorData || ''))
    if (authData.length < 37) return false
    const flags = authData[32]
    if (!(flags & 0x01) || !(flags & 0x04)) return false // user present + user verified required
    const signed = new Uint8Array(authData.length + 32)
    signed.set(authData)
    signed.set(new Uint8Array(await crypto.subtle.digest('SHA-256', clientDataBytes)), authData.length)
    const key = await crypto.subtle.importKey('spki', xyToSpki(x, y), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    const raw = derToRawEcdsa(B64U_DEC(String(pk.signature || '')))
    if (!raw) return false
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw, signed)
  } catch { return false }
}

async function latestChainExport(svc: ReturnType<typeof db>, accountId: string) {
  const { data } = await svc.from('edna_chain_snapshots').select('chain_export').eq('account_id', accountId).order('id', { ascending: false }).limit(1).maybeSingle()
  const ex: any = data?.chain_export
  if (!ex || typeof ex !== 'object' || !ex.devicePublicJwk || !ex.handleCommit || !ex.vault?.signals || !Object.keys(ex.vault.signals).length) return null
  return ex
}

// ── CNSA-2.0 license tokens (ECDSA P-384 + SHA-384) for hardened engine builds ──
// The private key is born in the DB (lazy-init, service-role only) and never
// leaves the server. Tokens are offline-verifiable by the embedded public key.
async function licenseSigningKey(svc: ReturnType<typeof db>) {
  const { data } = await svc.from('openos_license_signing_keys').select('kid, jwk').order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (data?.jwk?.d) return data
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-384' }, true, ['sign', 'verify'])
  const jwk: any = await crypto.subtle.exportKey('jwk', pair.privateKey)
  const kid = 'elk_' + (await sha384Hex(JSON.stringify(jwk))).slice(0, 16)
  jwk.kid = kid; jwk.alg = 'ES384'; jwk.key_ops = ['sign', 'verify']
  const { error } = await svc.from('openos_license_signing_keys').insert({ kid, jwk })
  if (error) {
    const { data: retry } = await svc.from('openos_license_signing_keys').select('kid, jwk').order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (retry?.jwk?.d) return retry
    throw new Error('license signing key unavailable')
  }
  return { kid, jwk }
}

const b64u = (bytes: ArrayBuffer | Uint8Array) => {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function mintLicenseToken(svc: ReturnType<typeof db>, domains: string[], tier: string, days: number) {
  const keyRow = await licenseSigningKey(svc)
  // Deno/edge WebCrypto rejects a JWK whose key_ops differs from the requested
  // usages — strip metadata so only the raw key material goes into importKey.
  const { key_ops: _ko, ext: _ext, alg: _alg, kid: _kid, ...rawJwk } = keyRow.jwk as any
  const key = await crypto.subtle.importKey('jwk', rawJwk, { name: 'ECDSA', namedCurve: 'P-384' }, false, ['sign'])
  const now = Math.floor(Date.now() / 1000)
  const payload = { v: 1, domains, tier, iat: now, exp: now + days * 86400 }
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload))
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-384' }, key, payloadBytes)
  return { token: 'edl1_' + b64u(payloadBytes) + '.' + b64u(sig), expiresAt: new Date((now + days * 86400) * 1000).toISOString(), tier }
}

async function requireAccount(req: Request, url: URL) {
  const key = await keyFromRequest(req, url)
  // Opaque OAuth access tokens (Login with OpenOS / RFC 6749 token endpoint)
  if (key && /^oat_[0-9a-f]{48}$/.test(key)) {
    const { data: t } = await db().from('openos_access_tokens').select('account_id, expires_at, mcp_session_id').eq('token_hash', await sha384Hex(key)).maybeSingle()
    if (!t || new Date(t.expires_at).getTime() < Date.now()) return { error: oauthChallenge('OAuth access token invalid or expired — sign in with OpenOS again') }
    return { key: null as string | null, accountId: t.account_id as string, linkedSession: (t.mcp_session_id as string) || null }
  }
  if (key && key.split('.').length === 3) {
    const accountId = await accountFromOAuth(key)
    if (!accountId) return { error: oauthChallenge('OAuth token invalid or not linked to an EDNA account — reconnect OpenOS') }
    return { key: null as string | null, accountId }
  }
  if (!key || !/^edna[12]_[0-9a-f]{32}$/.test(key)) {
    return { error: json({ error: `account key required — create a production account at ${OFFICIAL_SITE}/ and pass Authorization: Bearer edna2_… or X-EDNA-Key`, code: 'account_key_required' }, 401) }
  }
  if (key.startsWith('edna1_')) {
    return { error: json({ error: `this Free-Beta account key (edna1_…) was revoked at the v1.4.1-main.1 go-live — beta balances and evaluations are no longer valid. Create a production account (edna2_…) and purchase credits or an annual license at ${OFFICIAL_SITE}/ — licensing: ${CONTACT}`, code: 'beta_key_revoked' }, 403) }
  }
  const accountId = await accountIdFromKey(key)
  const st = await accountLogin(key)
  if ('err' in st) return { error: json({ error: st.err, code: st.code || 'login_failed' }, 403) }
  return { key, accountId }
}

// ── Stripe (dependency-free REST, same as worker) ──
async function stripeCreateCheckout(opts: {
  kind: string; tier?: string; accountId: string; quantity: number
  unitAmountCents: number; productName: string; productDesc: string
}) {
  const svc = db()
  const { data: operation, error: controlError } = await svc.from('edna_operations').select('status').eq('key', 'payments_control').maybeSingle()
  if (controlError || operation?.status === 'paused') throw new Error('Payments temporarily unavailable; no charge was created.')
  const stripe = createStripeClient('live')
  const isSubscription = opts.kind === 'license'
  const p = new URLSearchParams({
    mode: isSubscription ? 'subscription' : 'payment',
    ui_mode: 'hosted_page',
    success_url: `${OFFICIAL_SITE}/app?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${OFFICIAL_SITE}/app?checkout=cancelled`,
    billing_address_collection: 'auto',
    allow_promotion_codes: 'false',
    client_reference_id: opts.accountId,
    'metadata[kind]': opts.kind,
    'metadata[accountId]': opts.accountId,
    'metadata[quantity]': String(opts.quantity),
    'line_items[0][quantity]': String(opts.quantity),
    'line_items[0][price_data][currency]': PRICING.currency.toLowerCase(),
    'line_items[0][price_data][unit_amount]': String(opts.unitAmountCents),
    'line_items[0][price_data][product_data][name]': opts.productName,
    'line_items[0][price_data][product_data][description]': opts.productDesc,
  })
  if (isSubscription) {
    p.set('payment_method_collection', 'always')
    p.set('line_items[0][price_data][recurring][interval]', 'year')
    p.set('metadata[tier]', String(opts.tier))
    p.set('subscription_data[metadata][accountId]', opts.accountId)
    p.set('subscription_data[metadata][tier]', String(opts.tier))
    p.set('subscription_data[metadata][kind]', 'license')
  } else {
    p.set('submit_type', 'auto')
  }
  const body: Record<string, any> = {}
  // Convert the form fields into the SDK's structured request shape.
  for (const [key, value] of p) {
    const parts = key.replaceAll(']', '').split('[')
    let target = body
    for (let i = 0; i < parts.length - 1; i++) target = target[parts[i]] ||= {}
    const last = parts[parts.length - 1]
    target[last] = ['quantity', 'unit_amount'].includes(last) ? Number(value) : key === 'allow_promotion_codes' ? false : value
  }
  body.line_items = [body.line_items['0']]
  const d = await stripe.checkout.sessions.create(body)
  return { url: d.url, id: d.id }
}

async function stripeVerifyWebhook(rawBody: string, sigHeader: string | null) {
  let r: any = { ok: false, reason: 'webhook not configured' }
  for (const k of ['STRIPE_WEBHOOK_SECRET', 'PAYMENTS_LIVE_WEBHOOK_SECRET']) {
    r = await verifyStripeSignature(rawBody, sigHeader, Deno.env.get(k))
    if (r.ok) return r
  }
  if (!r.ok) console.error('webhook signature rejected', r.reason)
  return r
}

// ── Routes ──
async function handleRequest(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const path = url.pathname.replace(/\/$/, '') || '/'
  const base = path.startsWith('/functions/v1/edna-mcp') ? '/functions/v1/edna-mcp' : '/edna-mcp'
  const route = path.startsWith(base) ? path.slice(base.length) || '/' : path

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (route === '/operations/run') {
    const denied = authenticateCronRequest(req)
    if (denied) return denied
    if (req.method !== 'POST') return json({ error: 'POST required' }, 405)
    return json(await runOperations(db(), accountGrantPurchase))
  }
  if (route === '/healthz' || route === '/status') {
    const svc = db()
    const { error } = await svc.from('edna_mcp_accounts').select('account_id').limit(1)
    const { data: billing, error: billingError } = await svc.from('edna_operations').select('status,code,checked_at').eq('key', 'billing').maybeSingle()
    const fresh = billing && Date.now() - Date.parse(billing.checked_at) < 2 * 3600000
    const status = error || billingError ? 'unavailable' : !fresh ? 'monitoring_stale' : billing.status
    return json({ status, checkedAt: billing?.checked_at || null, database: !error, version: SERVER_INFO.version }, status === 'unavailable' ? 503 : 200, { 'Cache-Control': 'no-store' })
  }

  if (route === '/' || route === '/index.html') {
    return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>EDNA MCP — Supabase Endpoint</title>
<meta name="robots" content="index,follow"><meta name="description" content="EDNA MCP main live production endpoint hosted on Supabase/Lovable: behavioral biometric human sensoric for AI, EDNA ID continuity, adaptive response layer.">
<style>body{margin:0;font-family:Inter,system-ui,sans-serif;background:#070b16;color:#e6eefc;display:grid;place-items:center;min-height:100vh}main{max-width:680px;padding:40px 24px}a{color:#67e8f9}.box{border:1px solid #22345a;border-radius:16px;padding:24px;background:#0c1428}code{color:#bfe7ff}</style></head>
<body><main><div class="box"><p style="color:#67e8f9;font-size:12px;letter-spacing:.18em;text-transform:uppercase;font-weight:800">EDNA · Main live production</p>
<h1>EDNA MCP endpoint (Supabase / Lovable)</h1>
<p>Server <b>${SERVER_INFO.name} v${SERVER_INFO.version}</b> · MCP protocol <code>${PROTOCOL_VERSION}</code></p>
<p>MCP endpoint: <code>POST ${base}/mcp</code><br>Health: <code>GET ${base}/healthz</code></p>
<p>Accounts, credits and annual licenses are managed on the official site:<br><a href="${OFFICIAL_SITE}">${OFFICIAL_SITE}</a> · license contact: <a href="mailto:${CONTACT}">${CONTACT}</a></p>
<p><a href="https://github.com/sebklaey/EDNA-verification">Public verification data (GitHub)</a></p>
<p style="color:#91a5c7;font-size:13px">License: EPCAL-1.0 · Free-Beta keys (edna1_…) revoked · © 2026 Sebastian Kläy / SEBKLAEY© Agency</p>
</div></main></body></html>`, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  }

  if (route === '/stripe/webhook') {
    if (req.method !== 'POST') return json({ error: 'POST required' }, 405)
    const raw = await req.text()
    const v = await stripeVerifyWebhook(raw, req.headers.get('stripe-signature'))
    if (!v.ok) return json({ received: false, reason: v.reason }, 400)
    let evt: any
    try { evt = JSON.parse(raw) } catch { return json({ received: false, reason: 'bad json' }, 400) }
    const svc = db()
    await recordEvent(svc, evt)
    await processEvent(svc, evt.id, accountGrantPurchase)
    return json({ received: true })
  }
  if (route === '/billing/result' && req.method === 'POST') {
    const auth = await requireAccount(req, url)
    if (auth.error) return auth.error
    const body = await req.json().catch(() => null)
    if (!/^cs_[A-Za-z0-9_]{1,200}$/.test(body?.sessionId || '')) return json({ error: 'Valid checkout session required' }, 400)
    const svc = db()
    let { data: events, error } = await svc.from('edna_payment_events').select('status,error_code').eq('account_id', auth.accountId).eq('object_id', body.sessionId)
    if (!error && !events?.some((event: any) => event.status === 'processed')) {
      // Webhook may be delayed or misrouted: pull the genuine signed-in-Stripe event via the authenticated API.
      try {
        const list = await createStripeClient('live').events.list({ types: ['checkout.session.completed', 'checkout.session.async_payment_succeeded'], created: { gte: Math.floor(Date.now() / 1000) - 86400 }, limit: 100 })
        for (const evt of list.data as any[]) {
          if (evt.data?.object?.id !== body.sessionId || evt.data.object.metadata?.accountId !== auth.accountId) continue
          await recordEvent(svc, evt)
          await processEvent(svc, evt.id, accountGrantPurchase)
        }
        ;({ data: events, error } = await svc.from('edna_payment_events').select('status,error_code').eq('account_id', auth.accountId).eq('object_id', body.sessionId))
      } catch (e) { console.error('billing reconcile failed', String(e)) }
    }
    if (error) return json({ error: 'Payment verification temporarily unavailable' }, 503)
    const done = events?.some((event: any) => event.status === 'processed' && !event.error_code)
    const failed = events?.some((event: any) => event.error_code === 'payment_failed')
    return json({ status: done ? 'activated' : failed ? 'payment_failed' : 'pending', message: done ? 'Payment confirmed. Your credits or license are active.' : failed ? 'Payment failed. Retry checkout; no access was granted.' : 'Payment confirmation is pending. Activation retries automatically; do not pay again.' })
  }
  if (route === '/account/support' && req.method === 'POST') {
    const auth = await requireAccount(req, url)
    if (auth.error) return auth.error
    const { data, error } = await db().from('edna_payment_events').select('event_id,status,error_code,created_at').eq('account_id', auth.accountId).order('created_at', { ascending: false }).limit(10)
    if (error) return json({ error: 'Support diagnostics temporarily unavailable' }, 503)
    return json({ payments: data, help: '/operations.md' })
  }

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

  // ── OAuth 2.0 discovery (RFC 9728 protected resource + RFC 8414 authorization server) ──
  if (route === '/.well-known/oauth-protected-resource' || route === '/mcp/.well-known/oauth-protected-resource' || route === '/.well-known/oauth-protected-resource/mcp') {
    return json({ resource: MCP_RESOURCE, authorization_servers: [PUBLIC_BASE], bearer_methods_supported: ['header'], resource_name: 'OpenOS EDNA MCP' })
  }
  if (route === '/.well-known/oauth-authorization-server' || route === '/mcp/.well-known/oauth-authorization-server' || route === '/.well-known/openid-configuration') {
    return json({
      issuer: PUBLIC_BASE,
      authorization_endpoint: `${PUBLIC_BASE}/oauth/authorize`,
      token_endpoint: `${PUBLIC_BASE}/oauth/token`,
      registration_endpoint: `${PUBLIC_BASE}/oauth/register`,
      userinfo_endpoint: `${PUBLIC_BASE}/oauth/userinfo`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code'],
      code_challenge_methods_supported: ['S256'],
      scopes_supported: ['profile', 'openid'],
      token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic'],
      service_documentation: `${PUBLIC_BASE}/app`,
    })
  }

  // ── RFC 7591 dynamic client registration (ChatGPT & co. register themselves here) ──
  if (route === '/oauth/register' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'invalid_request', error_description: 'JSON body required: { redirect_uris: string[], client_name? }' }, 400) }
    const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.map((u: any) => String(u)).slice(0, 10) : []
    const name = String(body.client_name || body.name || 'MCP client').trim().slice(0, 80) || 'MCP client'
    if (!uris.length || !uris.every(validRedirectUri)) return json({ error: 'invalid_request', error_description: 'redirect_uris must be https URLs (http only for localhost)' }, 400)
    const clientId = loginId('ocl')
    const secret = 'ocs_' + hex(24)
    const { error } = await db().from('openos_clients').insert({ client_id: clientId, client_secret_hash: await sha384Hex(secret), name, redirect_uris: uris })
    if (error) return json({ error: 'server_error', error_description: 'registration failed — try again' }, 500)
    return json({ client_id: clientId, client_secret: secret, client_id_issued_at: Math.floor(Date.now() / 1000), client_secret_expires_at: 0, client_name: name, redirect_uris: uris, grant_types: ['authorization_code'], response_types: ['code'], token_endpoint_auth_method: 'client_secret_post' }, 201)
  }

  // ── RFC 6749 authorization endpoint: validate, then hand over to the EDNA ID login SPA ──
  if (route === '/oauth/authorize' && req.method === 'GET') {
    const sp = url.searchParams
    const clientId = String(sp.get('client_id') || '')
    const redirectUri = String(sp.get('redirect_uri') || '')
    const state = String(sp.get('state') || '').slice(0, 200)
    if (sp.get('response_type') !== 'code') return json({ error: 'unsupported_response_type', error_description: 'response_type must be "code"' }, 400)
    const svc = db()
    const { data: client } = await svc.from('openos_clients').select('client_id, redirect_uris').eq('client_id', clientId).maybeSingle()
    if (!client) return json({ error: 'invalid_client', error_description: 'unknown client_id' }, 400)
    if (!client.redirect_uris.includes(redirectUri)) return json({ error: 'invalid_request', error_description: 'redirect_uri not registered for this client' }, 400)
    const codeChallenge = String(sp.get('code_challenge') || '').slice(0, 200)
    const codeChallengeMethod = String(sp.get('code_challenge_method') || '').slice(0, 20)
    if (codeChallenge && codeChallengeMethod !== 'S256') return json({ error: 'invalid_request', error_description: 'only code_challenge_method S256 is supported' }, 400)
    const scope = (sp.get('scope') || 'profile').slice(0, 100)
    const id = loginId('oar')
    const { error } = await svc.from('openos_auth_requests').insert({ id, client_id: client.client_id, redirect_uri: redirectUri, scope, state: state || null, code_challenge: codeChallenge || null, code_challenge_method: codeChallengeMethod || null, expires_at: new Date(Date.now() + 600000).toISOString() })
    if (error) return json({ error: 'server_error', error_description: 'could not start authorization — try again' }, 500)
    return new Response(null, { status: 302, headers: { Location: `${PUBLIC_BASE}/auth/authorize?request_id=${id}`, 'Cache-Control': 'no-store' } })
  }

  // ── Account-bound approval: the user is already signed in on openos.space
  // (account-key session). One click binds the auth request to that account,
  // mints the authorization code and carries the app's live MCP session id
  // over to the access token, so the connected AI starts in the user's session.
  if (route === '/oauth/complete' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'invalid_request', error_description: 'JSON body required: { request_id, key }' }, 400) }
    const requestId = String(body.request_id || '').slice(0, 64)
    const key = String(body.key || '')
    const denied = body.approve === false
    if (!requestId) return json({ error: 'invalid_request', error_description: 'request_id required' }, 400)
    if (!denied) {
      if (!/^edna2_[0-9a-f]{32}$/.test(key)) return json({ error: 'account key required', code: 'account_key_required' }, 401)
      const st = await accountLogin(key)
      if ('err' in st) return json({ error: st.err, code: st.code || 'login_failed' }, 403)
    }
    const accountId = denied ? null : await accountIdFromKey(key)
    const sess = String(body.session || '')
    const linkedSession = /^[a-zA-Z0-9_-]{1,64}$/.test(sess) ? sess : null
    const svc = db()
    const { data: r } = await svc.from('openos_auth_requests').select('id, redirect_uri, state, expires_at, code_used, account_id').eq('id', requestId).maybeSingle()
    if (!r) return json({ error: 'invalid_request', error_description: 'unknown or expired connection request — start again from your AI app' }, 400)
    if (r.code_used || r.account_id) return json({ error: 'invalid_request', error_description: 'connection request already used' }, 400)
    if (new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'invalid_request', error_description: 'connection request expired — start again from your AI app' }, 400)
    const code = 'oac_' + hex(24)
    const { data: upd } = await svc.from('openos_auth_requests')
      .update(denied
        ? { code, code_used: true } // single-use: a denied request can never be completed later
        : { account_id: accountId, code, mcp_session_id: linkedSession })
      .eq('id', r.id).is('account_id', null).select('id')
    if (!upd?.length) return json({ error: 'invalid_request', error_description: 'connection request already used' }, 400)
    const sep = r.redirect_uri.includes('?') ? '&' : '?'
    const statePart = r.state ? `&state=${encodeURIComponent(r.state)}` : ''
    const redirectTo = denied
      ? `${r.redirect_uri}${sep}error=access_denied${statePart}`
      : `${r.redirect_uri}${sep}code=${code}${statePart}`
    return json({ redirect_to: redirectTo, account_id: denied ? undefined : accountId })
  }

  // ── RFC 6749 token endpoint (authorization_code + PKCE S256) ──
  if (route === '/oauth/token' && req.method === 'POST') {
    const ct = req.headers.get('content-type') || ''
    let body: any = {}
    try { body = ct.includes('application/x-www-form-urlencoded') ? Object.fromEntries(new URLSearchParams(await req.text())) : await req.json() } catch { return json({ error: 'invalid_request', error_description: 'request body required' }, 400) }
    if (body.grant_type !== 'authorization_code') return json({ error: 'unsupported_grant_type' }, 400)
    let clientId = String(body.client_id || '')
    let clientSecret = String(body.client_secret || '')
    const basic = (req.headers.get('authorization') || '').match(/^Basic\s+(.+)$/i)
    if (basic) {
      try { const dec = atob(basic[1]); const i = dec.indexOf(':') ; clientId = dec.slice(0, i); clientSecret = dec.slice(i + 1) } catch { return json({ error: 'invalid_client' }, 401) }
    }
    const svc = db()
    const { data: client } = await svc.from('openos_clients').select('client_id, client_secret_hash').eq('client_id', clientId).maybeSingle()
    if (!client || client.client_secret_hash !== await sha384Hex(clientSecret)) return json({ error: 'invalid_client' }, 401)
    const { data: r } = await svc.from('openos_auth_requests').select('id, account_id, scope, redirect_uri, expires_at, code_used, code_challenge, code_challenge_method, mcp_session_id').eq('code', String(body.code || '')).eq('client_id', client.client_id).maybeSingle()
    if (!r || !r.account_id || r.code_used || new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'invalid_grant' }, 400)
    if (body.redirect_uri && String(body.redirect_uri) !== r.redirect_uri) return json({ error: 'invalid_grant', error_description: 'redirect_uri mismatch' }, 400)
    // PKCE (RFC 7636): a challenge stored at authorize time must be matched now.
    if (r.code_challenge) {
      const verifier = String(body.code_verifier || '')
      if (!verifier || r.code_challenge_method !== 'S256') return json({ error: 'invalid_grant', error_description: 'code_verifier required (PKCE)' }, 400)
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
      if (b64u(digest) !== r.code_challenge) return json({ error: 'invalid_grant', error_description: 'PKCE verification failed' }, 400)
    }
    const { data: marked } = await svc.from('openos_auth_requests').update({ code_used: true }).eq('id', r.id).eq('code_used', false).select('id')
    if (!marked?.length) return json({ error: 'invalid_grant' }, 400) // code was raced — single use enforced
    const accessToken = 'oat_' + hex(24)
    const expiresIn = 30 * 24 * 3600
    const { error: tokErr } = await svc.from('openos_access_tokens').insert({
      token_hash: await sha384Hex(accessToken), account_id: r.account_id, client_id: client.client_id,
      scope: r.scope, mcp_session_id: r.mcp_session_id || null, expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
    })
    if (tokErr) return json({ error: 'server_error', error_description: 'token issuance failed — try again' }, 500)
    const keyRow = await loginSigningKey(svc)
    const signingKey = await importJWK(keyRow.jwk, 'ES256')
    const now = Math.floor(Date.now() / 1000)
    const idToken = await new SignJWT({ scope: r.scope })
      .setProtectedHeader({ alg: 'ES256', kid: keyRow.kid, typ: 'JWT' })
      .setIssuer(LOGIN_ISSUER)
      .setAudience(client.client_id)
      .setSubject(r.account_id)
      .setIssuedAt(now)
      .setExpirationTime(now + 3600)
      .sign(signingKey)
    return json({ access_token: accessToken, token_type: 'Bearer', expires_in: expiresIn, scope: r.scope, id_token: idToken })
  }

  // ── OpenOS identity sign-in for the app: the device's non-extractable login key
  // signs a timestamped challenge; the server resolves the EDNA ID account and
  // issues an oat_ access token. The SAME account as the customer account key —
  // billing, ledger and licenses are shared, there is only one account.
  if (route === '/identity/session' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required: { handle, ts, signature, human }' }, 400) }
    const norm = String(body.handle || '').trim().toLowerCase()
    const t = Number(body.ts) || 0
    const sigHex = String(body.signature || '')
    if (!norm || norm.length > 64) return json({ error: 'your EDNA ID handle is required', code: 'handle_required' }, 400)
    if (!/^[0-9a-f]{128}$/.test(sigHex)) return json({ error: 'invalid signature', code: 'bad_signature' }, 400)
    if (body.human !== true) return json({ error: 'live human verification required on this device first', code: 'not_human' }, 401)
    if (Math.abs(Date.now() / 1000 - t) > 600) return json({ error: 'request expired — try again', code: 'bad_signature' }, 401)
    const svc = db()
    let accountId: string | null = null
    outer: for (const cand of await accountCandidatesByHandle(svc, norm)) {
      const ex = await latestChainExport(svc, cand)
      for (const k of await accountDeviceKeys(svc, cand, ex)) {
        if (await verifyP256(k.x, k.y, sigHex, `openos-identity|${norm}|${t}`)) { accountId = cand; break outer }
      }
    }
    if (!accountId) return json({ error: 'device signature invalid — run Genesis on this device first, or pair it, or use your account key', code: 'bad_signature' }, 401)
    // System client row so the access token satisfies the client FK.
    await svc.from('openos_clients').upsert({ client_id: 'ocl_openosapp', client_secret_hash: await sha384Hex('openos-app-system'), name: 'OpenOS App', redirect_uris: [] }, { onConflict: 'client_id', ignoreDuplicates: true })
    const accessToken = 'oat_' + hex(24)
    const expiresIn = 30 * 24 * 3600
    const { error: tokErr } = await svc.from('openos_access_tokens').insert({
      token_hash: await sha384Hex(accessToken), account_id: accountId, client_id: 'ocl_openosapp',
      scope: 'profile', expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
    })
    if (tokErr) return json({ error: 'token issuance failed — try again' }, 500)
    return json({ access_token: accessToken, token_type: 'Bearer', expires_in: expiresIn, account_id: accountId })
  }

  if (route === '/oauth/session' && req.method === 'POST') {
    const key = await keyFromRequest(req, url)
    if (!key || !/^edna2_[0-9a-f]{32}$/.test(key)) return json({ error: 'EDNA account key required', code: 'account_key_required' }, 401)
    const out = await oauthSession(key)
    if ('err' in out) return json({ error: out.err, code: 'oauth_session_failed' }, 403)
    return json(out)
  }

  // ── Login with OpenOS — passwordless identity provider ──
  if (route === '/login/register' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required: { name, redirect_uris: string[] }' }, 400) }
    const name = String(body.name || '').trim().slice(0, 80)
    const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.map((u: any) => String(u)).slice(0, 10) : []
    if (!name) return json({ error: 'name required' }, 400)
    if (!uris.length || !uris.every(validRedirectUri)) return json({ error: 'redirect_uris must be https URLs (http only for localhost)', code: 'invalid_redirect' }, 400)
    const clientId = loginId('ocl')
    const secret = 'ocs_' + hex(24)
    const { error } = await db().from('openos_clients').insert({ client_id: clientId, client_secret_hash: await sha384Hex(secret), name, redirect_uris: uris })
    if (error) return json({ error: 'registration failed — try again' }, 500)
    return json({ client_id: clientId, client_secret: secret, name, note: 'client_secret is shown exactly once — store it server-side, never in browser code' })
  }

  if (route === '/login/begin' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required: { client_id, redirect_uri, scope?, state? }' }, 400) }
    const svc = db()
    const { data: client } = await svc.from('openos_clients').select('client_id, name, redirect_uris').eq('client_id', String(body.client_id || '')).maybeSingle()
    if (!client) return json({ error: 'unknown client_id', code: 'invalid_client' }, 400)
    const redirectUri = String(body.redirect_uri || '')
    if (!client.redirect_uris.includes(redirectUri)) return json({ error: 'redirect_uri not registered for this client', code: 'invalid_redirect' }, 400)
    const id = loginId('oar')
    const scope = String(body.scope || 'profile').slice(0, 100)
    const state = String(body.state || '').slice(0, 200)
    const { error } = await svc.from('openos_auth_requests').insert({ id, client_id: client.client_id, redirect_uri: redirectUri, scope, state: state || null })
    if (error) return json({ error: 'could not start login — try again' }, 500)
    return json({ request_id: id, client_name: client.name, scope, expires_in: 600 })
  }

  if (route === '/login/request' && req.method === 'GET') {
    const svc = db()
    const { data: r } = await svc.from('openos_auth_requests').select('id, client_id, scope, redirect_uri, expires_at, code').eq('id', url.searchParams.get('id') || '').maybeSingle()
    if (!r) return json({ error: 'unknown login request', code: 'invalid_request' }, 404)
    if (r.code || new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'login request expired or already answered — start again from the app', code: 'request_expired' }, 410)
    const { data: c } = await svc.from('openos_clients').select('name').eq('client_id', r.client_id).maybeSingle()
    let host = ''
    try { host = new URL(r.redirect_uri).host } catch { /* validated at register */ }
    return json({ client_name: c?.name || 'An app', scope: r.scope, redirect_host: host, expires_at: r.expires_at })
  }

  if (route === '/login/handle_start' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required: { request_id, handle }' }, 400) }
    const norm = String(body.handle || '').trim().toLowerCase()
    if (!norm || norm.length > 64) return json({ error: 'your EDNA ID handle is required', code: 'handle_required' }, 400)
    const svc = db()
    const { data: r } = await svc.from('openos_auth_requests').select('id, expires_at, code').eq('id', String(body.request_id || '')).maybeSingle()
    if (!r) return json({ error: 'unknown login request', code: 'invalid_request' }, 404)
    if (r.code || new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'login request expired or already answered — start again from the app', code: 'request_expired' }, 410)
    const candidates = await accountCandidatesByHandle(svc, norm)
    if (!candidates.length) return json({ error: 'unknown handle — create your EDNA ID on openos.space first (Genesis)', code: 'unknown_handle' }, 404)
    // Any candidate with a synced chain makes the handle usable; device_login is
    // offered when any candidate has device keys or passkeys.
    let channels = 0
    let deviceLogin = false
    let anyChain = false
    for (const cand of candidates) {
      const ex = await latestChainExport(svc, cand)
      if (!ex) continue
      anyChain = true
      channels = Math.max(channels, Object.keys(ex.vault.signals).length)
      if (!deviceLogin) deviceLogin = (await accountDeviceKeys(svc, cand, ex)).length > 0 || (await accountPasskeys(svc, cand, ex)).length > 0
    }
    if (!anyChain) return json({ error: 'no Chladni chain synced for this EDNA ID yet — open the OpenOS app, reach HUMAN VERIFIED and sync once', code: 'no_chain_synced' }, 409)
    const { error } = await svc.from('openos_auth_requests').update({ handle_norm: norm, verify_streak: 0, verify_attempts: 0 }).eq('id', r.id).is('code', null)
    if (error) return json({ error: 'could not start handle login — try again' }, 500)
    return json({ ok: true, channels, required_streak: 3, device_login: deviceLogin })
  }

  // Fast device-key login: the device's non-extractable login key signs the
  // server-issued single-use request id + handle; the key's public half was
  // synced at Genesis. Requires a live human-verified proof on the device.
  if (route === '/login/device_verify' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required' }, 400) }
    const norm = String(body.handle || '').trim().toLowerCase()
    const hasPasskey = body.passkey && typeof body.passkey === 'object'
    if (!hasPasskey && !/^[0-9a-f]{128}$/.test(String(body.signature || ''))) return json({ error: 'invalid signature', code: 'bad_signature' }, 400)
    if (body.human !== true) return json({ error: 'live human verification required', code: 'not_human' }, 400)
    const svc = db()
    const { data: r } = await svc.from('openos_auth_requests').select('id, redirect_uri, state, expires_at, code, handle_norm, verify_attempts').eq('id', String(body.request_id || '')).maybeSingle()
    if (!r || !r.handle_norm) return json({ error: 'unknown login request — start with your handle first', code: 'invalid_request' }, 404)
    if (r.code || new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'login request expired or already answered — start again from the app', code: 'request_expired' }, 410)
    if (norm !== r.handle_norm) return json({ error: 'handle does not match this login request', code: 'handle_mismatch' }, 400)
    if (r.verify_attempts >= 240) return json({ error: 'too many attempts — start the login again', code: 'rate_limited' }, 429)
    await svc.from('openos_auth_requests').update({ verify_attempts: r.verify_attempts + 1 }).eq('id', r.id).is('code', null)
    // Resolve among ALL accounts carrying this (non-unique) handle: the first
    // candidate whose registered passkey or device key verifies the signature
    // is the account being logged into.
    let accountId: string | null = null
    if (hasPasskey) {
      const credId = String(body.passkey.credentialId || '')
      outerPass: for (const cand of await accountCandidatesByHandle(svc, norm)) {
        const ex = await latestChainExport(svc, cand)
        const cred = (await accountPasskeys(svc, cand, ex)).find((p) => p.credentialId === credId)
        if (cred && await verifyPasskeyAssertion(cred.x, cred.y, body.passkey, `openos-login|${r.id}|${norm}`)) { accountId = cand; break outerPass }
      }
      if (!accountId) return json({ error: 'passkey not registered for this EDNA ID or assertion invalid', code: 'bad_signature' }, 401)
    } else {
      const sigHex = String(body.signature || '')
      outerKey: for (const cand of await accountCandidatesByHandle(svc, norm)) {
        const ex = await latestChainExport(svc, cand)
        if (!ex?.loginPublicJwk && !(await accountDeviceKeys(svc, cand, ex)).length) continue
        for (const k of await accountDeviceKeys(svc, cand, ex)) {
          if (await verifyP256(k.x, k.y, sigHex, `openos-login|${r.id}|${norm}`)) { accountId = cand; break outerKey }
        }
      }
      if (!accountId) return json({ error: 'device signature invalid', code: 'bad_signature' }, 401)
    }
    const code = 'oac_' + hex(24)
    const { data: won } = await svc.from('openos_auth_requests').update({ account_id: accountId, code }).eq('id', r.id).is('code', null).select('id')
    if (!won?.length) return json({ error: 'login request expired or already answered — start again from the app', code: 'request_expired' }, 410)
    const u = new URL(r.redirect_uri)
    u.searchParams.set('code', code)
    if (r.state) u.searchParams.set('state', r.state)
    return json({ authenticated: true, redirect: u.toString(), basis: 'device-bound ECDSA P-256 signature over single-use login request + live human verification' })
  }

  // One-button pairing: both logged-in devices exchange signed frames by sound;
  // each submits {own sig, peer sig}. Accounts merge only after BOTH devices
  // submitted (each heard the other = both present and both clicked).
  if (route === '/device/pair' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required' }, 400) }
    const svc = db()
    const side = async (h: any, ts: any, sig: any) => {
      const norm = String(h || '').trim().toLowerCase()
      const t = Number(ts) || 0
      if (!norm || Math.abs(Date.now() / 1000 - t) > 600) return null
      // Non-unique handles: the signature itself picks the right account.
      for (const own of await accountCandidatesByHandle(svc, norm)) {
        const ex = await latestChainExport(svc, own)
        for (const k of await accountDeviceKeys(svc, own, ex)) {
          if (await verifyP256(k.x, k.y, String(sig || ''), `openos-pair|${norm}|${t}`)) {
            return { norm, own, main: own, x: k.x as string, y: k.y as string, sig: String(sig) }
          }
        }
      }
      return null
    }
    const a = await side(body.handle, body.ts, body.signature)
    const b = await side(body.peer_handle, body.peer_ts, body.peer_signature)
    if (!a || !b) return json({ error: 'pairing signal invalid or expired — press Pair device again on both devices', code: 'bad_signature' }, 401)
    if (a.main === b.main) return json({ paired: true, already: true })
    // Pair state is keyed by ACCOUNT, not handle: handles are non-unique and a
    // second device may carry the SAME handle as the first — with handle-based
    // keys both submissions would collapse into one and the merge never fired.
    const pairKey = [a.main, b.main].sort().join('|')
    await svc.from('edna_pair_requests').delete().lt('created_at', new Date(Date.now() - 900000).toISOString())
    const { data: pr } = await svc.from('edna_pair_requests').select('submitted_by').eq('pair_key', pairKey).maybeSingle()
    const by = new Set<string>(pr?.submitted_by || []); by.add(a.main)
    if (by.size < 2) {
      await svc.from('edna_pair_requests').upsert({ pair_key: pairKey, submitted_by: [...by], created_at: pr ? undefined : new Date().toISOString() })
      return json({ paired: false, waiting: true })
    }
    // Older account stays the main account; the other EDNA ID joins it.
    const { data: accs } = await svc.from('edna_mcp_accounts').select('account_id, created_at').in('account_id', [a.main, b.main])
    const age = (id: string) => new Date(accs?.find((r: any) => r.account_id === id)?.created_at || 0).getTime()
    const [main, joiner] = age(a.main) <= age(b.main) ? [a, b] : [b, a]
    const keys = await accountDeviceKeys(svc, main.main, await latestChainExport(svc, main.main))
    if (keys.length >= 6) return json({ error: 'maximum number of devices reached', code: 'device_limit' }, 409)
    // Move the joiner and every device already in its account to the main account.
    await svc.from('edna_linked_devices').update({ account_id: main.main }).eq('account_id', joiner.main)
    const { error } = await svc.from('edna_linked_devices').insert({ account_id: main.main, device_label: String(body.label || 'Device').slice(0, 60), key_x: joiner.x, key_y: joiner.y, endorsed_by_x: main.x, endorsement_sig: main.sig, endorsed_at: new Date().toISOString(), merged_account_id: joiner.main })
    if (error) return json({ error: 'could not save pairing — try again' }, 500)
    // Credits and usage of the joined account flow into the main account, so
    // nothing is lost when two EDNA IDs become one. Hash-chain-safe entries on
    // both ledgers keep integrity verification intact.
    const { data: joinerAcc } = await svc.from('edna_mcp_accounts').select('balance, usage_count').eq('account_id', joiner.main).maybeSingle()
    const joinerBalance = Number(joinerAcc?.balance || 0)
    if (joinerBalance > 0) {
      const out = await accountOp(joiner.main, async (ledger: any) => { await ledger.append({ type: 'consume', amount: joinerBalance, detail: { reason: 'account_merge', into: main.norm } }); return {} })
      if (out?.err) return json({ error: 'account merge settlement failed — nothing was lost, try again', code: 'merge_settlement_failed' }, 500)
      const inn = await accountOp(main.main, async (ledger: any) => { await ledger.append({ type: 'grant', amount: joinerBalance, detail: { reason: 'account_merge', from: joiner.norm } }); return {} })
      if (inn?.err) return json({ error: 'account merge settlement failed — nothing was lost, try again', code: 'merge_settlement_failed' }, 500)
    }
    if (Number(joinerAcc?.usage_count || 0) > 0) {
      const { data: mainAcc } = await svc.from('edna_mcp_accounts').select('usage_count').eq('account_id', main.main).maybeSingle()
      await svc.from('edna_mcp_accounts').update({ usage_count: Number(mainAcc?.usage_count || 0) + Number(joinerAcc!.usage_count || 0) }).eq('account_id', main.main)
      await svc.from('edna_mcp_accounts').update({ usage_count: 0 }).eq('account_id', joiner.main)
    }
    await svc.from('edna_pair_requests').delete().eq('pair_key', pairKey)
    return json({ paired: true })
  }

  // Confirm: this device pressed Pair (fresh own signature) and the peer already
  // submitted this device's genuine sound frame (peer heard us nearby) → merge.
  if (route === '/device/pair/confirm' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required' }, 400) }
    const svc = db()
    const norm = String(body.handle || '').trim().toLowerCase()
    const t = Number(body.ts) || 0
    if (!norm || Math.abs(Date.now() / 1000 - t) > 600) return json({ error: 'expired', code: 'bad_signature' }, 401)
    // Non-unique handles: the fresh own-device signature selects the account.
    let k: { x: string; y: string } | null = null
    let normMain: string | null = null
    for (const cand of await accountCandidatesByHandle(svc, norm)) {
      const ex = await latestChainExport(svc, cand)
      for (const key of await accountDeviceKeys(svc, cand, ex)) {
        if (await verifyP256(key.x, key.y, String(body.signature || ''), `openos-pair|${norm}|${t}`)) { k = key; normMain = cand; break }
      }
      if (k) break
    }
    if (!k || !normMain) return json({ error: 'device signature invalid', code: 'bad_signature' }, 401)
    await svc.from('edna_pair_requests').delete().lt('created_at', new Date(Date.now() - 900000).toISOString())
    // Pair state is account-keyed (handles are non-unique, see /device/pair).
    const { data: rows } = await svc.from('edna_pair_requests').select('pair_key, submitted_by').like('pair_key', `%${normMain}%`)
    const pr = (rows || []).find((r: any) => r.pair_key.split('|').includes(normMain) && !(r.submitted_by || []).includes(normMain))
    if (!pr) return json({ paired: false, waiting: true })
    // Peer side: the other ACCOUNT in the pair — its own sound frame was
    // already verified when the peer submitted it, so its first device key
    // represents that side.
    const peerMainId = pr.pair_key.split('|').find((id: string) => id !== normMain) || ''
    const pex = await latestChainExport(svc, peerMainId)
    const pkeys = await accountDeviceKeys(svc, peerMainId, pex)
    const pk = pkeys[0] || null
    if (!pk) return json({ paired: false, waiting: true })
    const a = { norm, main: normMain, x: k.x as string, y: k.y as string, sig: String(body.signature) }
    const b = { norm: peerMainId, main: peerMainId, x: pk.x as string, y: pk.y as string, sig: '' }
    if (a.main === b.main) { await svc.from('edna_pair_requests').delete().eq('pair_key', pr.pair_key); return json({ paired: true, already: true }) }
    const { data: accs } = await svc.from('edna_mcp_accounts').select('account_id, created_at').in('account_id', [a.main, b.main])
    const age = (id: string) => new Date(accs?.find((r: any) => r.account_id === id)?.created_at || 0).getTime()
    const [main, joiner] = age(a.main) <= age(b.main) ? [a, b] : [b, a]
    const keys = await accountDeviceKeys(svc, main.main, await latestChainExport(svc, main.main))
    if (keys.length >= 6) return json({ error: 'maximum number of devices reached', code: 'device_limit' }, 409)
    await svc.from('edna_linked_devices').update({ account_id: main.main }).eq('account_id', joiner.main)
    const { error } = await svc.from('edna_linked_devices').insert({ account_id: main.main, device_label: String(body.label || 'Device').slice(0, 60), key_x: joiner.x, key_y: joiner.y, endorsed_by_x: main.x, endorsement_sig: main.sig || a.sig, endorsed_at: new Date().toISOString(), merged_account_id: joiner.main })
    if (error) return json({ error: 'could not save pairing — try again' }, 500)
    // Same settlement as /device/pair: the joined account's credits and usage
    // flow into the main account — nothing is lost on either merge path.
    const { data: joinerAcc } = await svc.from('edna_mcp_accounts').select('balance, usage_count').eq('account_id', joiner.main).maybeSingle()
    const joinerBalance = Number(joinerAcc?.balance || 0)
    if (joinerBalance > 0) {
      const out = await accountOp(joiner.main, async (ledger: any) => { await ledger.append({ type: 'consume', amount: joinerBalance, detail: { reason: 'account_merge' } }); return {} })
      if (out?.err) return json({ error: 'account merge settlement failed — nothing was lost, try again', code: 'merge_settlement_failed' }, 500)
      const inn = await accountOp(main.main, async (ledger: any) => { await ledger.append({ type: 'grant', amount: joinerBalance, detail: { reason: 'account_merge' } }); return {} })
      if (inn?.err) return json({ error: 'account merge settlement failed — nothing was lost, try again', code: 'merge_settlement_failed' }, 500)
    }
    if (Number(joinerAcc?.usage_count || 0) > 0) {
      const { data: mainAcc } = await svc.from('edna_mcp_accounts').select('usage_count').eq('account_id', main.main).maybeSingle()
      await svc.from('edna_mcp_accounts').update({ usage_count: Number(mainAcc?.usage_count || 0) + Number(joinerAcc!.usage_count || 0) }).eq('account_id', main.main)
      await svc.from('edna_mcp_accounts').update({ usage_count: 0 }).eq('account_id', joiner.main)
    }
    await svc.from('edna_pair_requests').delete().eq('pair_key', pr.pair_key)
    return json({ paired: true })
  }

  // Devices of the account — request signed by this device's own key.
  if (route === '/device/list' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required' }, 400) }
    const svc = db()
    const norm = String(body.handle || '').trim().toLowerCase()
    const t = Number(body.ts) || 0
    if (!norm || Math.abs(Date.now() / 1000 - t) > 300) return json({ error: 'expired', code: 'bad_request' }, 400)
    // Non-unique handles: the device signature selects the account.
    let main: string | null = null
    for (const cand of await accountCandidatesByHandle(svc, norm)) {
      const ex = await latestChainExport(svc, cand)
      for (const key of await accountDeviceKeys(svc, cand, ex)) {
        if (await verifyP256(key.x, key.y, String(body.signature || ''), `openos-devices|${norm}|${t}`)) { main = cand; break }
      }
      if (main) break
    }
    if (!main) return json({ error: 'device signature invalid', code: 'bad_signature' }, 401)
    const ex = await latestChainExport(svc, main)
    const { data: acc } = await svc.from('edna_mcp_accounts').select('handle, created_at').eq('account_id', main).maybeSingle()
    const { data: rows } = await svc.from('edna_linked_devices').select('device_label, merged_account_id, created_at').eq('account_id', main).order('created_at').limit(10)
    const ids = (rows || []).map((r: any) => r.merged_account_id).filter(Boolean)
    const { data: hs } = ids.length ? await svc.from('edna_mcp_accounts').select('account_id, handle').in('account_id', ids) : { data: [] as any[] }
    const devices = [{ handle: acc?.handle || '', label: 'Main device', since: acc?.created_at, main: true },
      ...(rows || []).map((r: any) => ({ handle: hs?.find((h: any) => h.account_id === r.merged_account_id)?.handle || '', label: r.device_label, since: r.created_at, main: false }))]
    // Pending pair requests are keyed by account id (handles are non-unique).
    const { data: prs } = await svc.from('edna_pair_requests').select('pair_key').like('pair_key', `%${main}%`)
    const peerIds = (prs || []).map((r: any) => r.pair_key.split('|')).filter((p: string[]) => p.includes(main)).map((p: string[]) => p.find((id) => id !== main)).filter(Boolean)
    const { data: phs } = peerIds.length ? await svc.from('edna_mcp_accounts').select('account_id, handle').in('account_id', peerIds) : { data: [] as any[] }
    const pending = peerIds.map((id) => phs?.find((h: any) => h.account_id === id)?.handle).filter(Boolean)
    return json({ devices, pending })
  }

  // Offline device linking (sound, physical proximity): an already-trusted device
  // of this EDNA ID signs the new device's public key at home; the new device
  // submits that endorsement once it is online.
  if (route === '/device/link' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required' }, 400) }
    const norm = String(body.handle || '').trim().toLowerCase()
    const x = String(body.x || ''), y = String(body.y || ''), sig = String(body.signature || '')
    const ts = Number(body.ts) || 0
    const label = String(body.label || 'Linked device').slice(0, 60)
    if (!norm || !/^[A-Za-z0-9_-]{43}$/.test(x) || !/^[A-Za-z0-9_-]{43}$/.test(y)) return json({ error: 'invalid device key', code: 'bad_request' }, 400)
    if (Math.abs(Date.now() / 1000 - ts) > 7 * 86400) return json({ error: 'link expired — pair the devices again', code: 'link_expired' }, 410)
    const svc = db()
    // Non-unique handles: the endorsement signature selects the account.
    const msg = `openos-link|${norm}|${x}|${y}|${ts}`
    let accountId: string | null = null
    let by: string | null = null
    let keys: { x: string; y: string }[] = []
    for (const cand of await accountCandidatesByHandle(svc, norm)) {
      const ex = await latestChainExport(svc, cand)
      const ks = await accountDeviceKeys(svc, cand, ex)
      for (const k of ks) if (await verifyP256(k.x, k.y, sig, msg)) { accountId = cand; by = k.x; keys = ks; break }
      if (accountId) break
    }
    if (!accountId || !by) return json({ error: 'endorsement not signed by a device of this EDNA ID', code: 'bad_signature' }, 401)
    if (keys.some((k) => k.x === x && k.y === y)) return json({ linked: true, already: true })
    if (keys.length >= 6) return json({ error: 'maximum number of devices reached', code: 'device_limit' }, 409)
    // 1 device = 1 EDNA ID: the new device proves ownership of its own EDNA ID
    // (its Genesis login key must equal the endorsed key and sign the merge).
    let merged: string | null = null
    const ownNorm = String(body.own_handle || '').trim().toLowerCase()
    if (ownNorm) {
      // Same handle on both devices is fine (handles are non-unique): the
      // device's own account is selected by its login key, not by the name.
      let ownId: string | null = null
      for (const cand of await accountCandidatesByHandle(svc, ownNorm)) {
        const ownEx = await latestChainExport(svc, cand)
        if (ownEx?.loginPublicJwk?.x === x && ownEx?.loginPublicJwk?.y === y) { ownId = cand; break }
      }
      if (!ownId) return json({ error: 'device key does not belong to this device\'s EDNA ID (or this device has no EDNA ID yet — do Genesis on it first)', code: 'bad_signature' }, 401)
      if (ownId === accountId) return json({ linked: true, already: true })
      if (!(await verifyP256(x, y, String(body.merge_signature || ''), `openos-merge|${ownNorm}|${norm}|${ts}`))) return json({ error: 'merge not signed by this device', code: 'bad_signature' }, 401)
      const { data: already } = await svc.from('edna_linked_devices').select('account_id').eq('merged_account_id', ownId).limit(1).maybeSingle()
      if (already) return json({ error: 'this EDNA ID is already paired with an account', code: 'already_merged' }, 409)
      merged = ownId
    }
    const { error } = await svc.from('edna_linked_devices').insert({ account_id: accountId, device_label: label, key_x: x, key_y: y, endorsed_by_x: by, endorsement_sig: sig, endorsed_at: new Date(ts * 1000).toISOString(), merged_account_id: merged })
    if (error) return json({ error: 'could not save device link — try again' }, 500)
    return json({ linked: true, merged: !!merged })
  }

  if (route === '/login/verify' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required: { request_id, handle, signals }' }, 400) }
    const norm = String(body.handle || '').trim().toLowerCase()
    const svc = db()
    const { data: r } = await svc.from('openos_auth_requests').select('id, redirect_uri, state, expires_at, code, handle_norm, verify_streak, verify_attempts').eq('id', String(body.request_id || '')).maybeSingle()
    if (!r || !r.handle_norm) return json({ error: 'unknown login request — start with your handle first', code: 'invalid_request' }, 404)
    if (r.code || new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'login request expired or already answered — start again from the app', code: 'request_expired' }, 410)
    if (norm !== r.handle_norm) return json({ error: 'handle does not match this login request', code: 'handle_mismatch' }, 400)
    if (r.verify_attempts >= 240) return json({ error: 'too many attempts — start the login again', code: 'rate_limited' }, 429)
    const candidates = await accountCandidatesByHandle(svc, norm)
    if (!candidates.length) return json({ error: 'unknown handle', code: 'unknown_handle' }, 404)
    // Every account with this (non-unique) handle is tested against the live
    // pattern; the account whose vault matches 100 % is the one logging in.
    let accountId: string | null = null
    let v: any = null
    let anyChain = false
    for (const cand of candidates) {
      const ex = await latestChainExport(svc, cand)
      if (!ex) continue
      anyChain = true
      try {
        const chain = EDNAIDChain.createChain({})
        await chain.importState(ex)
        const res = await chain.verifyIdentity(norm, body.signals && typeof body.signals === 'object' ? body.signals : {})
        if (res?.handleMatch && res.match === 1 && res.totalChannels > 0) { accountId = cand; v = res; break }
        if (!v || (res?.match ?? 0) > (v?.match ?? 0)) v = res
      } catch { /* unreadable candidate chain — try the next */ }
    }
    if (!anyChain) return json({ error: 'no Chladni chain synced for this EDNA ID — sync once from the OpenOS app', code: 'no_chain_synced' }, 409)
    if (!v) return json({ error: 'chain state unreadable — sync again from the OpenOS app', code: 'chain_unreadable' }, 409)
    const pass = !!accountId
    const streak = pass ? r.verify_streak + 1 : 0
    const attempts = r.verify_attempts + 1
    if (streak >= 3) {
      const code = 'oac_' + hex(24)
      const { data: won } = await svc.from('openos_auth_requests').update({ account_id: accountId, code, verify_streak: streak, verify_attempts: attempts }).eq('id', r.id).is('code', null).select('id')
      if (!won?.length) return json({ error: 'login request expired or already answered — start again from the app', code: 'request_expired' }, 410)
      const u = new URL(r.redirect_uri)
      u.searchParams.set('code', code)
      if (r.state) u.searchParams.set('state', r.state)
      return json({ authenticated: true, streak, requiredStreak: 3, redirect: u.toString(), basis: '3 consecutive 100% Chladni-pattern matches against the account vault + handle commitment verified' })
    }
    const { error } = await svc.from('openos_auth_requests').update({ verify_streak: streak, verify_attempts: attempts }).eq('id', r.id).is('code', null)
    if (error) return json({ error: 'verification failed — try again' }, 500)
    return json({ authenticated: false, handleMatch: !!v.handleMatch, match: v.match, matchingChannels: v.matchingChannels, totalChannels: v.totalChannels, streak, requiredStreak: 3 })
  }

  if (route === '/login/token' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required: { grant_type, code, client_id, client_secret }' }, 400) }
    if (body.grant_type !== 'authorization_code') return json({ error: 'unsupported_grant_type' }, 400)
    const svc = db()
    const { data: client } = await svc.from('openos_clients').select('client_id, client_secret_hash, redirect_uris').eq('client_id', String(body.client_id || '')).maybeSingle()
    if (!client) return json({ error: 'invalid_client' }, 401)
    // First-party clients (redirect allowlist on openos.space itself) may exchange
    // without a secret: authorization codes are single-use, live 10 minutes and are
    // only ever delivered to the registered openos.space redirect URIs, so the code
    // possession already proves the same-origin round trip. Third-party clients
    // must present their client_secret.
    const firstParty = Array.isArray(client.redirect_uris) && client.redirect_uris.some((u: any) => String(u).startsWith('https://openos.space') || String(u).startsWith('https://www.openos.space'))
    if (!firstParty && client.client_secret_hash !== await sha384Hex(String(body.client_secret || ''))) return json({ error: 'invalid_client' }, 401)
    const { data: r } = await svc.from('openos_auth_requests').select('id, account_id, scope, expires_at, code_used').eq('code', String(body.code || '')).eq('client_id', client.client_id).maybeSingle()
    if (!r || !r.account_id || r.code_used || new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'invalid_grant' }, 400)
    const { data: marked } = await svc.from('openos_auth_requests').update({ code_used: true }).eq('id', r.id).eq('code_used', false).select('id')
    if (!marked?.length) return json({ error: 'invalid_grant' }, 400) // code was raced — single use enforced
    const accessToken = 'oat_' + hex(24)
    const expiresIn = 30 * 24 * 3600
    const { error: tokErr } = await svc.from('openos_access_tokens').insert({
      token_hash: await sha384Hex(accessToken), account_id: r.account_id, client_id: client.client_id,
      scope: r.scope, mcp_session_id: r.mcp_session_id || null, expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
    })
    if (tokErr) return json({ error: 'token issuance failed — try again' }, 500)
    const keyRow = await loginSigningKey(svc)
    const signingKey = await importJWK(keyRow.jwk, 'ES256')
    const now = Math.floor(Date.now() / 1000)
    const idToken = await new SignJWT({ scope: r.scope })
      .setProtectedHeader({ alg: 'ES256', kid: keyRow.kid, typ: 'JWT' })
      .setIssuer(LOGIN_ISSUER)
      .setAudience(client.client_id)
      .setSubject(r.account_id)
      .setIssuedAt(now)
      .setExpirationTime(now + 3600)
      .sign(signingKey)
    return json({ access_token: accessToken, token_type: 'Bearer', expires_in: expiresIn, id_token: idToken })
  }

  if ((route === '/login/userinfo' || route === '/oauth/userinfo') && req.method === 'GET') {
    const m = (req.headers.get('Authorization') || '').match(/^Bearer\s+(oat_[0-9a-f]{48})$/)
    if (!m) return json({ error: 'Bearer access token required', code: 'invalid_token' }, 401)
    const { data: t } = await db().from('openos_access_tokens').select('account_id, client_id, scope, expires_at').eq('token_hash', await sha384Hex(m[1])).maybeSingle()
    if (!t || new Date(t.expires_at).getTime() < Date.now()) return json({ error: 'invalid or expired token', code: 'invalid_token' }, 401)
    return json({ sub: t.account_id, client_id: t.client_id, scope: t.scope, iss: LOGIN_ISSUER })
  }

  if (route === '/login/license_pubkey' && req.method === 'GET') {
    const keyRow = await licenseSigningKey(db())
    const pub: any = { kty: keyRow.jwk.kty, crv: keyRow.jwk.crv, x: keyRow.jwk.x, y: keyRow.jwk.y, kid: keyRow.kid, alg: 'ES384', key_ops: ['verify'], ext: true }
    return json(pub)
  }

  if (route === '/login/eval_license' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required: { domain }' }, 400) }
    const domain = String(body.domain || '').trim().toLowerCase()
    if (!/^(?!.*\.\.)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain) || domain.length > 100) {
      return json({ error: 'a valid domain is required (e.g. app.example.com)', code: 'invalid_domain' }, 400)
    }
    const svc = db()
    // Owner path: a valid EDNA account key unlocks production tokens & custom duration.
    const authKey = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim()
    let isOwner = false
    if (/^edna2_[0-9a-f]{32}$/.test(authKey)) {
      const st = await accountLogin(authKey)
      isOwner = !('err' in st)
    }
    const tier = isOwner && body.tier === 'production' ? 'production' : 'evaluation'
    const days = isOwner ? Math.min(Math.max(parseInt(body.days) || 365, 1), 3650) : 30
    if (!isOwner) {
      const { count } = await svc.from('openos_eval_licenses').select('id', { count: 'exact', head: true }).eq('domain', domain).gt('expires_at', new Date().toISOString())
      if ((count ?? 0) >= 3) return json({ error: 'this domain already has 3 active evaluation tokens — contact us for a production license', code: 'rate_limited' }, 429)
    }
    const minted = await mintLicenseToken(svc, [domain], tier, days)
    const { error } = await svc.from('openos_eval_licenses').insert({ id: loginId('evl'), domain, tier, expires_at: minted.expiresAt })
    if (error) return json({ error: 'license issuance failed — try again' }, 500)
    return json({
      token: minted.token, domain, tier, expires_at: minted.expiresAt,
      embed: `<script src="https://openos.space/edna.js" data-edna-license="${minted.token}"></script>`,
      note: tier === 'evaluation' ? '30-day evaluation, locked to ' + domain + ' — production licenses per EPCAL-1.0 contract' : 'production token — keep it with your deployment',
    })
  }

  if (route === '/login/jwks' && req.method === 'GET') {
    const keyRow = await loginSigningKey(db())
    const { d: _d, ...pub } = keyRow.jwk as any
    return json({ keys: [pub] })
  }

  if (route === '/account/create' && req.method === 'POST') {
    let body: any = {}
    try { body = await req.json() } catch { /* optional body */ }
    const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim().slice(0, 64) || 'unknown'
    const gate = await signupAllowed(ip)
    if (!gate.ok) return json({ error: 'signup rate limit reached — try again later or contact ' + CONTACT, code: gate.code, retryAfterSec: gate.retryAfterSec }, 429)
    const accountKey = generateAccountKey()
    const out = await accountCreate(accountKey, String(body.handle || '').slice(0, 64))
    if (out.err) return json({ error: out.err }, 409)
    return json({ ...out, accountKey })
  }

  if (route === '/account/login' || route === '/account/status') {
    if (req.method === 'POST' || route === '/account/status') {
      const auth = await requireAccount(req, url)
      if (auth.error) return auth.error
      if (!auth.key) return json({ error: 'account key required' }, 401)
      const st = await accountLogin(auth.key)
      return json(st)
    }
    return json({ error: 'POST with Authorization: Bearer edna2_… or GET ?key=edna2_…' }, 405)
  }

  if (route === '/account/ledger') {
    const auth = await requireAccount(req, url)
    if (auth.error) return auth.error
    if (!auth.accountId) return json({ error: 'account required' }, 401)
    return json(await accountLedgerView(auth.accountId))
  }

  if (route === '/billing/auto-topup' && req.method === 'GET') {
    const auth = await requireAccount(req, url)
    if (auth.error) return auth.error
    if (!auth.accountId) return json({ error: 'account required' }, 401)
    const { data } = await db().from('edna_auto_topups')
      .select('enabled, threshold, quantity, pm_brand, pm_last4, stripe_payment_method, last_topup_at')
      .eq('account_id', auth.accountId).maybeSingle()
    return json({
      enabled: !!data?.enabled,
      threshold: Number(data?.threshold ?? 100),
      quantity: Number(data?.quantity ?? 1000),
      card: data?.stripe_payment_method ? { brand: data.pm_brand || 'card', last4: data.pm_last4 || '····' } : null,
      last_topup_at: data?.last_topup_at || null,
    })
  }

  if (route === '/billing/auto-topup' && req.method === 'PUT') {
    const auth = await requireAccount(req, url)
    if (auth.error) return auth.error
    if (!auth.accountId) return json({ error: 'account required' }, 401)
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required: { enabled, threshold, quantity }' }, 400) }
    const enabled = !!body.enabled
    const threshold = Number(body.threshold)
    const quantity = Number(body.quantity)
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100000000000) return json({ error: 'threshold must be between 0 and 100000000000' }, 400)
    if (!Number.isInteger(quantity) || quantity < 100 || quantity > 100000000000) return json({ error: 'quantity must be an integer between 100 and 100000000000' }, 400)
    const { error } = await db().from('edna_auto_topups').upsert({
      account_id: auth.accountId, enabled, threshold, quantity, updated_at: new Date().toISOString(),
    })
    if (error) return json({ error: 'Auto top-up unavailable' }, 503)
    const { data } = await db().from('edna_auto_topups')
      .select('enabled, threshold, quantity, pm_brand, pm_last4, stripe_payment_method, last_topup_at')
      .eq('account_id', auth.accountId).maybeSingle()
    return json({
      enabled: !!data?.enabled,
      threshold: Number(data?.threshold ?? threshold),
      quantity: Number(data?.quantity ?? quantity),
      card: data?.stripe_payment_method ? { brand: data.pm_brand || 'card', last4: data.pm_last4 || '····' } : null,
      last_topup_at: data?.last_topup_at || null,
    })
  }

  if (route === '/billing/auto-topup/checkout' && req.method === 'POST') {
    const auth = await requireAccount(req, url)
    if (auth.error) return auth.error
    if (!auth.accountId) return json({ error: 'account required' }, 401)
    let body: any = {}
    try { body = await req.json() } catch { /* optional body */ }
    const returnUrl = String(body.returnUrl || OFFICIAL_SITE + '/app').slice(0, 500)
    try {
      const { data: operation, error: controlError } = await db().from('edna_operations').select('status').eq('key', 'payments_control').maybeSingle()
      if (controlError || operation?.status === 'paused') throw new Error('paused')
      const stripe = createStripeClient('live')
      const d = await stripe.checkout.sessions.create({
        mode: 'setup',
        ui_mode: 'hosted_page',
        currency: PRICING.currency.toLowerCase(),
        success_url: returnUrl,
        cancel_url: returnUrl,
        client_reference_id: auth.accountId,
        metadata: { accountId: auth.accountId, kind: 'auto_topup_card' },
      })
      return json({ url: d.url })
    } catch (e: any) {
      console.error('auto-topup checkout error:', e?.message || String(e))
      return json({ error: 'Checkout temporarily unavailable. No payment was created; try again later.' }, 503)
    }
  }

  if (route === '/billing/checkout' && req.method === 'POST') {
    const auth = await requireAccount(req, url)
    if (auth.error) return auth.error
    if (!auth.accountId) return json({ error: 'account required' }, 401)
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required: { kind: "credits", quantity } or { kind: "license", tier }' }, 400) }
    try {
      if (body.kind === 'license') {
        const tier = (PRICING.licenses as any)[body.tier]
        if (!tier) return json({ error: 'unknown tier — one of: ' + Object.keys(PRICING.licenses).join(', ') }, 400)
        return json(await stripeCreateCheckout({
          kind: 'license', tier: body.tier, accountId: auth.accountId, quantity: 1,
          unitAmountCents: tier.priceCents,
          productName: 'EDNA Annual License — ' + tier.name,
          productDesc: tier.scope + ' · 365 days · ' + PRICING.currency,
        }))
      }
      if (body.kind !== 'credits') return json({ error: 'Choose credits or license' }, 400)
      const quantity = Number(body.quantity)
      if (!Number.isInteger(quantity) || quantity < 100 || quantity > 100000000000) return json({ error: 'Credit quantity must be an integer between 100 and 100000000000' }, 400)
      return json(await stripeCreateCheckout({
        kind: 'credits', accountId: auth.accountId, quantity,
        unitAmountCents: PRICING.credit.priceCents,
        productName: PRICING.credit.label + ' — EDNA usage',
        productDesc: '1 credit = 1 MCP tool call / API usage · valid until spent · ' + PRICING.currency,
      }))
    } catch (e: any) {
      return json({ error: 'Checkout temporarily unavailable. No payment was created; try again later.', code: 'checkout_failed' }, 503)
    }
  }

  if (route !== '/mcp') return json({ error: `not found — MCP endpoint is ${base}/mcp, official site ${OFFICIAL_SITE}` }, 404)

  if (req.method === 'DELETE') return json({})

  let msg: any = null
  if (req.method !== 'GET') {
    try { msg = await req.json() } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'invalid JSON body' } }, 400) }
  }
  if (!msg || !msg.method) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'invalid request' } }, 400)

  // Public MCP handshake & tool discovery (health checks, directory crawlers like Glama/mcp.so).
  // Only tools/call requires credentials — requireAccount inside the case enforces it.
  const PUBLIC_METHODS = new Set(['initialize', 'notifications/initialized', 'notifications/cancelled', 'ping', 'tools/list'])
  if (!(req.headers.get('Authorization') || req.headers.get('X-EDNA-Key')) && !PUBLIC_METHODS.has(msg.method)) {
    return oauthChallenge('Sign in with OpenOS (OAuth) to use EDNA tools')
  }

  switch (msg.method) {
    case 'initialize':
      return json({ jsonrpc: '2.0', id: msg.id, result: { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO,
        instructions: `EDNA MCP main live production v${SERVER_INFO.version} hosted on Supabase/Lovable (EDNA-1 + EDNA ID + Response Layer + Writing Process). PAID PRODUCT: connect with OAuth (sign in with your EDNA ID handle at ${OFFICIAL_SPACE_HOST}) or pass a production account key (Authorization: Bearer edna2_…). Free-Beta keys (edna1_…) are revoked. Usage: 1 credit per tool call (€0.01) or included with an active annual license. Consent enforced: submit_proof needs scope.mcp, edna.id.* needs scope.id. State is keyed by session: pass session (tool argument) or X-EDNA-Session header.` } })
    case 'notifications/initialized':
    case 'notifications/cancelled':
      return new Response(null, { status: 202 })
    case 'ping':
      return json({ jsonrpc: '2.0', id: msg.id, result: {} })
    case 'tools/list':
      return json({ jsonrpc: '2.0', id: msg.id, result: { tools: TOOLS } })
    case 'tools/call': {
      const args = (msg.params && msg.params.arguments) || {}
      const headerSession = req.headers.get('X-EDNA-Session')
      let session = resolveSession(args, headerSession)
      if (session === null) {
        return json({ jsonrpc: '2.0', id: msg.id, error: { code: -32602,
          message: 'invalid session id — allowed: [a-zA-Z0-9_-]{1,64}. Copy the id from the sensor bridge exactly (no quotes, spaces or unicode characters).' } })
      }
      const toolName = (msg.params && msg.params.name) || ''
      if (!TOOLS.some((t) => t.name === toolName)) {
        return json({ jsonrpc: '2.0', id: msg.id, error: { code: -32602, message: `Unknown tool: ${toolName}` } })
      }
      const auth = await requireAccount(req, url)
      if (auth.error) return auth.error
      if (!auth.accountId) return json({ error: 'account required' }, 401)
      // Session inheritance: OAuth tokens minted through the openos.space
      // connect flow carry the user's live app session — an AI client that
      // passes no session id lands directly in that session (proof, identity
      // and context continuity) instead of starting from an empty 'default'.
      if (!args.session && !headerSession && auth.linkedSession) session = auth.linkedSession
      const charge = await accountCharge(auth.accountId, toolName)
      if (charge.err) {
        return json({ jsonrpc: '2.0', id: msg.id, error: { code: -32042, message: charge.err, data: { balance: charge.balance, topUp: OFFICIAL_SITE + '/' } } })
      }
      const scopedSession = (await sha384Hex('edna-session-v1|' + auth.accountId + '|' + session)).slice(0, 64)
      const out = await sessionCall(scopedSession, toolName, args)
      if (out.err) return json({ jsonrpc: '2.0', id: msg.id, error: { code: -32602, message: out.err } })
      out.session = session
      out.usage = { charged: charge.charged, balance: charge.balance ?? undefined, license: charge.license }
      return json({ jsonrpc: '2.0', id: msg.id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } })
    }
    default:
      return json({ jsonrpc: '2.0', id: msg.id ?? null, error: { code: -32601, message: `Method not found: ${msg.method}` } })
  }
}
Deno.serve(async (req: Request) => {
  const requestId = crypto.randomUUID()
  try { return await handleRequest(req) } catch (err) {
    console.error(JSON.stringify({ code: 'request_failed', requestId, error: String(err), stack: (err as Error)?.stack?.split('\n').slice(0, 3).join(' | ') }))
    return json({ error: 'Service temporarily unavailable. Your request was not confirmed; retry later.', code: 'request_failed', requestId }, 503)
  }
})

// referenced in initialize instructions (template var safety)
const OFFICIAL_SPACE_HOST = OFFICIAL_SITE
