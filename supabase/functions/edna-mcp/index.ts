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
//
// Auth: Authorization: Bearer edna2_…  or  X-EDNA-Key / ?key=.
// Free-Beta keys (edna1_…) are revoked on every route.
// Secrets (set in Lovable/Supabase, never in this repo): STRIPE_SECRET_KEY,
// STRIPE_WEBHOOK_SECRET, EDNA_LEDGER_MASTER, EDNA_LEDGER_SIGNING_KEY_JWK.
//
// License: EPCAL-1.0 — Copyright (c) 2026 Sebastian Kläy (@sebklaey). All rights reserved.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import './vendor/edna-ledger.js'
import './vendor/edna-chain.js'
import './vendor/response-controller.js'

const EDNALedger = (globalThis as any).EDNALedger
const EDNAIDChain = (globalThis as any).EDNAIDChain
const EDNAResponse = (globalThis as any).EDNAResponse

const PROTOCOL_VERSION = '2024-11-05'
const SERVER_INFO = { name: 'edna-mcp-supabase', version: '1.4.1-main.1' }
const OFFICIAL_SITE = 'https://openos.space'
const CONTACT = 'sebklay@me.com'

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
  welcomeCredits: 0,
}

const SIGNUP_DAILY_LIMIT = Number(Deno.env.get('SIGNUP_DAILY_LIMIT') || 25)
const SIGNUP_TOTAL_LIMIT = Number(Deno.env.get('SIGNUP_TOTAL_LIMIT') || 250)

const VERIFICATION_INFO = {
  claim: 'Every published EDNA-1 claim is independently testable.',
  repository: 'https://github.com/sebklaey/EDNA',
  engine: 'src/edna.js',
  harness: 'node verification/run-tests.mjs',
  vectors: 'verification/edna-test-vectors.json',
  results: 'verification/test-results.json',
  license: 'EPCAL-1.0 — commercial licensing: sebklay@me.com',
  official_site: OFFICIAL_SITE,
  note: 'Latest test results are read from the repository, not bundled.',
}

const TOOLS = [
  { name: 'edna.submit_proof', description: 'Submit the current human proof (score, classification, quantized signals, hash pattern, optional context/reading/process). Consent REQUIRED: scope.mcp === true. Never raw biometrics.', inputSchema: { type: 'object', properties: { confidence: { type: 'number' }, classification: { type: 'string', enum: ['gathering_data', 'bot', 'likely_bot', 'uncertain', 'likely_human', 'human_verified'] }, signals: { type: 'object' }, hashPattern: { type: 'string' }, context: { type: 'object' }, reading: { type: 'object' }, process: { type: 'object' }, consent: { type: 'object' }, timestamp: { type: 'string' } }, required: ['confidence', 'classification', 'consent'] } },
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
  { name: 'edna.get_response_guidance', description: 'Adaptive Response Layer (production): overridable mode (FLOW/FOCUS/EXPLORE/EXECUTE/REFLECT) from consented dynamics. The humanness score is NEVER an input.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.get_writing_process', description: 'Writing-process channel (production): HOW the current message came to be — typing bursts, thinking pauses (the reason is never inferred), correction runs, tempo dynamics and a quantized 12-step timeline. Never content, never key identity.', inputSchema: { type: 'object', properties: {} } },
  { name: 'edna.get_live_brief', description: 'One-call live brief for continuous perception: current proof + human context + writing process + response guidance in a single pull. Call before each answer while an EDNA session is streaming.', inputSchema: { type: 'object', properties: {} } },
]
for (const t of TOOLS) {
  t.inputSchema.properties.session = { type: 'string', description: 'Test session id [a-zA-Z0-9_-]{1,64} — sensor bridge and AI client must use the SAME id. Omit to use the X-EDNA-Session header or the "default" session.' }
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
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
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
}

// ── Account store (was: EdnaAccount Durable Object) ──
// The full EDNALedger object is reconstructed from ledger_state on every op —
// identical behaviour to the worker, with optimistic concurrency on ledger_head.
function newLedger(accountId: string) {
  let signingKeyJwk: any = null
  try { signingKeyJwk = JSON.parse(Deno.env.get('EDNA_LEDGER_SIGNING_KEY_JWK') || 'null') } catch { signingKeyJwk = null }
  return EDNALedger.createLedger({
    masterSecret: Deno.env.get('EDNA_LEDGER_MASTER') || '0'.repeat(64), // production MUST set the secret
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
    ...l, status: new Date(l.validUntil) > new Date() ? 'active' : 'expired',
  }))
  return {
    accountId: row.account_id, handle: row.handle,
    balance: row.balance, ledgerHead: row.ledger_head,
    ledgerEntries: row.ledger_state?.entries?.length ?? row.ledger_state?.length ?? 0,
    usageCount: row.usage_count,
    licenses,
    activeLicense: licenses.find((l: any) => l.status === 'active') || null,
  }
}

/** Run an account op with ledger reconstruction + optimistic persist. */
async function accountOp(accountId: string, op: (ledger: any, row: any) => Promise<any>) {
  const svc = db()
  const { data: row, error } = await svc.from('edna_mcp_accounts').select('*').eq('account_id', accountId).maybeSingle()
  if (error) return { err: error.message }
  if (!row) return { err: 'account not found', code: 'invalid_key' }
  const ledger = newLedger(accountId)
  try { await ledger.importState(row.ledger_state) } catch { /* empty ledger state */ }
  const result = await op(ledger, row)
  if (result && result.err !== undefined && result.err !== null && result.__noPersist) return result
  // persist with optimistic lock on ledger_head
  const patch: Record<string, unknown> = {
    ledger_state: ledger.exportState ? ledger.exportState() : row.ledger_state,
    balance: ledger.balance,
    usage_count: row.usage_count,
    licenses: row.licenses,
    login_fails: row.login_fails,
    locked_until: row.locked_until,
  }
  if (ledger.head !== undefined) patch.ledger_head = ledger.head
  const { data: updated, error: upErr } = await svc.from('edna_mcp_accounts')
    .update(patch).eq('account_id', accountId).eq('ledger_head', row.ledger_head ?? null).select('balance, ledger_head')
  if (upErr) return { err: upErr.message }
  if (!updated || updated.length === 0) return { err: 'concurrent update — retry the request', code: 'concurrency_conflict' }
  return { ...result, balance: ledger.balance, ledgerHead: ledger.head }
}

async function accountCreate(accountKey: string, handle: string) {
  const accountId = await accountIdFromKey(accountKey)
  const svc = db()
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

async function accountCharge(accountId: string, tool: string) {
  return accountOp(accountId, async (ledger: any, row: any) => {
    const st = await accountStatusFromRow(row)
    if (st.activeLicense) {
      row.usage_count = Number(row.usage_count) + 1
      return { charged: 0, reason: 'included in active license ' + st.activeLicense.tier, usageCount: row.usage_count, license: st.activeLicense.tier, __noPersist: false }
    }
    try {
      await ledger.append({ type: 'consume', amount: 1, detail: { tool: tool || 'mcp' } })
      row.usage_count = Number(row.usage_count) + 1
      return { charged: 1, usageCount: row.usage_count }
    } catch (e: any) {
      if (e?.code === 'insufficient_credits') {
        return { err: 'out of credits — buy credits or an annual license: ' + OFFICIAL_SITE + '/', code: 'insufficient_credits', balance: e.balance, __noPersist: true }
      }
      throw e
    }
  })
}

async function accountGrantPurchase(accountId: string, arg: { kind: string; quantity: number; tier?: string; stripeSessionId?: string }) {
  return accountOp(accountId, async (ledger: any, _row: any) => {
    if (arg.stripeSessionId) {
      const existing = await ledger.exportDecrypted()
      if (existing.some((e: any) => e.record?.detail?.stripeSessionId === arg.stripeSessionId)) {
        return { ok: true, duplicate: true }
      }
    }
    if (arg.kind === 'credits') {
      const quantity = Math.max(1, Math.min(1000000, Number(arg.quantity) || 0))
      await ledger.append({ type: 'purchase', amount: quantity, detail: { kind: 'credits', stripeSessionId: arg.stripeSessionId } })
      return { ok: true }
    }
    const tier = (PRICING.licenses as any)[arg.tier || '']
    if (!tier) return { err: 'unknown license tier', __noPersist: true }
    const validFrom = new Date()
    const validUntil = new Date(validFrom.getTime() + tier.termDays * 864e5)
    ;(_row.licenses = Array.isArray(_row.licenses) ? _row.licenses : []).push({
      tier: arg.tier, name: tier.name, validFrom: validFrom.toISOString(),
      validUntil: validUntil.toISOString(), stripeSessionId: arg.stripeSessionId, scope: tier.scope,
    })
    await ledger.append({ type: 'license', amount: tier.priceCents,
      detail: { kind: 'license', tier: arg.tier, priceCents: tier.priceCents, currency: PRICING.currency, stripeSessionId: arg.stripeSessionId } })
    return { ok: true, license: _row.licenses[_row.licenses.length - 1] }
  })
}

async function accountLedgerView(accountId: string) {
  const svc = db()
  const { data: row, error } = await svc.from('edna_mcp_accounts').select('ledger_state').eq('account_id', accountId).maybeSingle()
  if (error) return { err: error.message }
  if (!row) return { err: 'account not found', code: 'invalid_key' }
  const ledger = newLedger(accountId)
  try { await ledger.importState(row.ledger_state) } catch { /* empty */ }
  return { entries: await ledger.exportDecrypted(), chain: await ledger.verifyChain() }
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
      return { ok: true, received: state.latestProof.timestamp, product: 'EDNA MCP main-live production v1.4.1-main.1 (Supabase/Lovable) — commercial use requires paid credits or an annual license (EPCAL-1.0)' }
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
  return (url.searchParams.get('key') || req.headers.get('X-EDNA-Key') || '').trim() || null
}

async function requireAccount(req: Request, url: URL) {
  const key = await keyFromRequest(req, url)
  if (!key || !/^edna[12]_[0-9a-f]{32}$/.test(key)) {
    return { error: json({ error: `account key required — create a production account at ${OFFICIAL_SITE}/ and pass Authorization: Bearer edna2_… or X-EDNA-Key`, code: 'account_key_required' }, 401) }
  }
  if (key.startsWith('edna1_')) {
    return { error: json({ error: `this Free-Beta account key (edna1_…) was revoked at the v1.4.1-main.1 go-live — beta balances and evaluations are no longer valid. Create a production account (edna2_…) and purchase credits or an annual license at ${OFFICIAL_SITE}/ — licensing: ${CONTACT}`, code: 'beta_key_revoked' }, 403) }
  }
  const accountId = await accountIdFromKey(key)
  const st = await accountLogin(key)
  if (st.err) return { error: json({ error: st.err, code: st.code || 'login_failed' }, 403) }
  return { key, accountId }
}

// ── Stripe (dependency-free REST, same as worker) ──
async function stripeCreateCheckout(opts: {
  kind: string; tier?: string; accountId: string; quantity: number
  unitAmountCents: number; productName: string; productDesc: string
}) {
  const secret = Deno.env.get('STRIPE_SECRET_KEY')
  if (!secret) { const e: any = new Error('payments not configured — set STRIPE_SECRET_KEY in Lovable secrets'); e.code = 'stripe_not_configured'; throw e }
  const isSubscription = opts.kind === 'license'
  const p = new URLSearchParams({
    mode: isSubscription ? 'subscription' : 'payment',
    ui_mode: 'hosted_page',
    success_url: `${OFFICIAL_SITE}/app?checkout=success&kind=${opts.kind}${opts.tier ? '&tier=' + opts.tier : ''}`,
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
  } else {
    p.set('submit_type', 'auto')
  }
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: p.toString(),
  })
  const d = await r.json()
  if (!r.ok) { const e: any = new Error('stripe: ' + (d?.error?.message || r.status)); e.code = 'stripe_error'; throw e }
  return { url: d.url, id: d.id }
}

async function stripeVerifyWebhook(rawBody: string, sigHeader: string | null) {
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET')
  if (!secret) return { ok: false, reason: 'webhook not configured' }
  if (!sigHeader) return { ok: false, reason: 'missing stripe-signature header' }
  const parts: Record<string, string> = {}
  for (const kv of sigHeader.split(',')) { const i = kv.indexOf('='); if (i > 0) parts[kv.slice(0, i).trim()] = kv.slice(i + 1).trim() }
  const ts = parts.t0 || parts.t || Object.entries(parts).find(([k]) => /^\d+$/.test(k))?.[1]
  const v1 = parts.v1
  if (!ts || !v1) return { ok: false, reason: 'malformed signature header' }
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return { ok: false, reason: 'stale webhook timestamp' }
  const key = Uint8Array.from(atob(secret.slice(6)), (c) => c.charCodeAt(0))
  const macKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expect = await crypto.subtle.sign('HMAC', macKey, new TextEncoder().encode(ts + '.' + rawBody))
  const expectHex = [...new Uint8Array(expect)].map((b) => b.toString(16).padStart(2, '0')).join('')
  return { ok: expectHex === v1 }
}

// ── Routes ──
Deno.serve(async (req: Request) => {
  const url = new URL(req.url)
  const path = url.pathname.replace(/\/$/, '') || '/'
  const base = '/functions/v1/edna-mcp'
  const route = path.startsWith(base) ? path.slice(base.length) || '/' : path

  if (route === '/healthz') {
    return json({ ok: true, server: SERVER_INFO, chain: typeof EDNAIDChain.createChain === 'function', billing: !!Deno.env.get('STRIPE_SECRET_KEY'), hosted: 'supabase/lovable' })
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
<p><a href="https://github.com/sebklaey/EDNA">Open-source verification (GitHub)</a></p>
<p style="color:#91a5c7;font-size:13px">License: EPCAL-1.0 · Free-Beta keys (edna1_…) revoked · © 2026 Sebastian Kläy / SEBKLAEY© Agency</p>
</div></main></body></html>`, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  }

  if (route === '/stripe/webhook') {
    const raw = await req.text()
    const v = await stripeVerifyWebhook(raw, req.headers.get('stripe-signature'))
    if (!v.ok) return json({ received: false, reason: v.reason }, 400)
    let evt: any
    try { evt = JSON.parse(raw) } catch { return json({ received: false, reason: 'bad json' }, 400) }
    if (evt.type === 'checkout.session.completed') {
      const s = evt.data.object
      const meta = s.metadata || {}
      if (meta.accountId) {
        await accountGrantPurchase(meta.accountId, {
          kind: meta.kind, quantity: Number(meta.quantity || s.amount_total || 0), tier: meta.tier,
          stripeSessionId: s.id,
        })
      }
    }
    return json({ received: true })
  }

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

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
      const st = await accountLogin(auth.key!)
      return json(st)
    }
    return json({ error: 'POST with Authorization: Bearer edna2_… or GET ?key=edna2_…' }, 405)
  }

  if (route === '/account/ledger') {
    const auth = await requireAccount(req, url)
    if (auth.error) return auth.error
    return json(await accountLedgerView(auth.accountId!))
  }

  if (route === '/billing/checkout' && req.method === 'POST') {
    const auth = await requireAccount(req, url)
    if (auth.error) return auth.error
    let body: any = {}
    try { body = await req.json() } catch { return json({ error: 'JSON body required: { kind: "credits", quantity } or { kind: "license", tier }' }, 400) }
    try {
      if (body.kind === 'license') {
        const tier = (PRICING.licenses as any)[body.tier]
        if (!tier) return json({ error: 'unknown tier — one of: ' + Object.keys(PRICING.licenses).join(', ') }, 400)
        return json(await stripeCreateCheckout({
          kind: 'license', tier: body.tier, accountId: auth.accountId!, quantity: 1,
          unitAmountCents: tier.priceCents,
          productName: 'EDNA Annual License — ' + tier.name,
          productDesc: tier.scope + ' · 365 days · ' + PRICING.currency,
        }))
      }
      const quantity = Math.max(PRICING.credit.minQuantity, Math.min(1000000, Number(body.quantity) || PRICING.credit.minQuantity))
      return json(await stripeCreateCheckout({
        kind: 'credits', accountId: auth.accountId!, quantity,
        unitAmountCents: PRICING.credit.priceCents,
        productName: PRICING.credit.label + ' — EDNA usage',
        productDesc: '1 credit = 1 MCP tool call / API usage · valid until spent · ' + PRICING.currency,
      }))
    } catch (e: any) {
      return json({ error: e.message, code: e.code || 'checkout_failed' }, e.code === 'stripe_not_configured' ? 503 : 502)
    }
  }

  if (route !== '/mcp') return json({ error: `not found — MCP endpoint is ${base}/mcp, official site ${OFFICIAL_SITE}` }, 404)

  if (req.method === 'DELETE') return json({})

  let msg: any = null
  if (req.method !== 'GET') {
    try { msg = await req.json() } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'invalid JSON body' } }, 400) }
  }
  if (!msg || !msg.method) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'invalid request' } }, 400)

  switch (msg.method) {
    case 'initialize':
      return json({ jsonrpc: '2.0', id: msg.id, result: { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO,
        instructions: `EDNA MCP main live production v${SERVER_INFO.version} hosted on Supabase/Lovable (EDNA-1 + EDNA ID + Response Layer + Writing Process). PAID PRODUCT: pass your production account key (Authorization: Bearer edna2_… or X-EDNA-Key) — create one at ${OFFICIAL_SPACE_HOST}/. Free-Beta keys (edna1_…) are revoked. Usage: 1 credit per tool call (€0.01) or included with an active annual license. Consent enforced: submit_proof needs scope.mcp, edna.id.* needs scope.id. State is keyed by session: pass session (tool argument) or X-EDNA-Session header.` } })
    case 'notifications/initialized':
    case 'notifications/cancelled':
      return new Response(null, { status: 202 })
    case 'ping':
      return json({ jsonrpc: '2.0', id: msg.id, result: {} })
    case 'tools/list':
      return json({ jsonrpc: '2.0', id: msg.id, result: { tools: TOOLS } })
    case 'tools/call': {
      const args = (msg.params && msg.params.arguments) || {}
      const session = resolveSession(args, req.headers.get('X-EDNA-Session'))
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
      const charge = await accountCharge(auth.accountId!, toolName)
      if (charge.err) {
        return json({ jsonrpc: '2.0', id: msg.id, error: { code: -32042, message: charge.err, data: { balance: charge.balance, topUp: OFFICIAL_SITE + '/' } } })
      }
      const out = await sessionCall(session, toolName, args)
      if (out.err) return json({ jsonrpc: '2.0', id: msg.id, error: { code: -32602, message: out.err } })
      out.session = session
      out.usage = { charged: charge.charged, balance: charge.balance ?? undefined, license: charge.license }
      return json({ jsonrpc: '2.0', id: msg.id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } })
    }
    default:
      return json({ jsonrpc: '2.0', id: msg.id ?? null, error: { code: -32601, message: `Method not found: ${msg.method}` } })
  }
})

// referenced in initialize instructions (template var safety)
const OFFICIAL_SPACE_HOST = OFFICIAL_SITE
