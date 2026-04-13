/**
 * verify-identity — Human Proof API + Silent Genesis
 * 
 * Every API verification call:
 * 1. Verifies the human (behavioral samples)
 * 2. Collects Genesis identity signals (background)
 * 3. AUTO-CREATES a Silent Genesis for NEW users:
 *    - Identity hash generated server-side
 *    - EIP-712 signed genesis certificate (0 gas)
 *    - Chladni flower generated & signed
 *    - EDNA signature-chain starts growing immediately
 * 
 * When Human Identity API launches post-beta, every user
 * already has a genesis moment + grown signature chain.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { ethers } from "npm:ethers@5.7.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key",
  "Content-Type": "application/json",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const GASLESS_TEXT_ADDRESS = "0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218";

const EIP712_DOMAIN = {
  name: "Web4 Identity Anchor",
  version: "1",
  chainId: 8453,
  verifyingContract: GASLESS_TEXT_ADDRESS,
};

const EIP712_TYPES = {
  IdentityProof: [
    { name: "subject", type: "address" },
    { name: "dataHash", type: "bytes32" },
    { name: "timestamp", type: "uint256" },
    { name: "nonce", type: "uint256" },
  ],
};

const BodySchema = z.object({
  samples: z.array(z.array(z.number())).min(20).max(24),
  threshold: z.number().min(0.5).max(1).optional().default(0.85),
  // OpenOS Genesis identity signals — collected in background during verification
  identity_signals: z.object({
    identity_hash: z.string().min(8),
    vector: z.array(z.number()).min(5).max(20),
    raw_vector: z.array(z.number()).min(5).max(20).optional(),
    session_duration: z.number().min(0).optional().default(0),
    device_hash: z.string().optional(),
  }).optional(),
});

// ── Crypto helpers ──

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}
function strToBuf(str: string): ArrayBuffer {
  return new TextEncoder().encode(str).buffer as ArrayBuffer;
}
async function sha512(data: string): Promise<string> {
  return "0x" + bufToHex(await crypto.subtle.digest("SHA-512", strToBuf(data)));
}
async function hmacSha512(key: string, data: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw", strToBuf(key), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]
  );
  return "0x" + bufToHex(await crypto.subtle.sign("HMAC", cryptoKey, strToBuf(data)));
}

// ── Wallet (cached) ──

let _wallet: InstanceType<typeof ethers.Wallet> | null = null;
function getWallet(): InstanceType<typeof ethers.Wallet> {
  if (!_wallet) {
    const key = Deno.env.get("SYSTEM_WALLET_PRIVATE_KEY");
    if (!key) throw new Error("SYSTEM_WALLET_PRIVATE_KEY not configured");
    _wallet = new ethers.Wallet(key);
  }
  return _wallet;
}

function normalizeSubject(subject: string): string {
  if (ethers.utils.isAddress(subject)) return ethers.utils.getAddress(subject);
  const hash = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(subject));
  return ethers.utils.getAddress("0x" + hash.slice(26));
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0, mA = 0, mB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]; mA += a[i] * a[i]; mB += b[i] * b[i];
  }
  return mA && mB ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

// ── Silent Genesis: Server-side EIP-712 signing ──

async function signGenesisEvent(
  eventType: string,
  identityHash: string,
  vector: number[],
): Promise<{ signature: string; sigHash: string }> {
  const wallet = getWallet();
  const ts = Math.floor(Date.now() / 1000);
  const nonce = Date.now();

  const vectorHash = vector.slice(0, 6).map(v => v.toFixed(4)).join("|");
  const dataStr = `silent-genesis-${eventType}|${identityHash}|${vectorHash}|${ts}`;
  const dataHash = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(dataStr));
  const subject = normalizeSubject(identityHash);

  const signature = await wallet._signTypedData(
    EIP712_DOMAIN, EIP712_TYPES,
    { subject, dataHash, timestamp: ts, nonce }
  );
  const sigHash = ethers.utils.id(signature);

  return { signature, sigHash };
}

// ── Generate Chladni flower ID from vector ──

function generateChladniFlowerId(vector: number[], ts: number): string {
  const vecStr = vector.map(v => v.toFixed(6)).join(",");
  return ethers.utils.keccak256(ethers.utils.toUtf8Bytes(`chladni:${vecStr}:${ts}`)).slice(0, 18);
}

// ── Silent Genesis: Auto-create identity for new API users ──

async function performSilentGenesis(
  identityHash: string,
  vector: number[],
  rawVector: number[],
  deviceHash: string | undefined,
  apiKeyId: string,
): Promise<{
  isNew: boolean;
  genesisSignature?: string;
  genesisSigHash?: string;
  chainLength: number;
  lastFlowerId?: string;
  deduplicatedTo?: string;
}> {
  // ── CRITICAL: Check for behavioral duplicate BEFORE creating new identity ──
  // Query ALL known EDNA vectors and check if this person already exists
  const { data: allVectors } = await supabase
    .from("paired_edna_vectors")
    .select("identity_hash, weighted_vector")
    .order("updated_at", { ascending: false })
    .limit(500);

  if (allVectors && allVectors.length > 0) {
    let bestMatch: string | null = null;
    let bestScore = 0;
    for (const row of allVectors) {
      const stored = row.weighted_vector as number[];
      if (!stored || stored.length === 0) continue;
      const sim = cosineSimilarity(vector, stored);
      if (sim > bestScore) { bestScore = sim; bestMatch = row.identity_hash; }
    }

    // If behavioral match found AND it's a DIFFERENT identity hash,
    // redirect to existing identity (prevent duplicate)
    if (bestScore >= 0.88 && bestMatch && bestMatch !== identityHash) {
      console.log(`[SilentGenesis] ⚠ Duplicate prevented: ${identityHash.slice(0,12)}… → existing ${bestMatch.slice(0,12)}… (score=${bestScore.toFixed(4)})`);
      identityHash = bestMatch; // Use existing identity
    }
  }

  // Check if this identity already exists in genesis_progress
  const { data: existing } = await supabase
    .from("genesis_progress")
    .select("total_visits")
    .eq("identity_hash", identityHash)
    .single();

  const isNew = !existing;
  const ts = Date.now();

  if (isNew) {
    // ── FIRST CALL: Full Silent Genesis ──
    console.log(`[SilentGenesis] 🌱 New identity: ${identityHash.slice(0, 12)}… — creating genesis moment`);

    // 1. Sign the genesis moment via EIP-712
    const { signature: genesisSignature, sigHash: genesisSigHash } = await signGenesisEvent(
      "genesis-moment", identityHash, vector
    );

    // 2. Generate first Chladni flower
    const flowerId = generateChladniFlowerId(vector, ts);
    const { signature: flowerSig } = await signGenesisEvent("chladni-flower", identityHash, vector);

    // 3. Store Chladni flower in vault (starts the signature chain)
    await supabase.from("chladni_flower_vault").insert({
      identity_hash: identityHash,
      flower_id: flowerId,
      fingerprint_hash: ethers.utils.keccak256(ethers.utils.toUtf8Bytes(vector.join(","))),
      session_duration: 0,
      session_events: 0,
      signature: flowerSig,
    });

    // 4. Store EDNA vector if device_hash provided
    if (deviceHash) {
      await supabase.from("paired_edna_vectors").upsert({
        identity_hash: identityHash,
        device_hash: deviceHash,
        weighted_vector: vector,
        raw_vector: rawVector,
        match_score: 1.0,
      }, { onConflict: "identity_hash,device_hash" }).then(() => {});
    }

    // 5. Log to web4_state_log (signature chain entry #1)
    await supabase.from("web4_state_log").insert({
      identity_hash: identityHash,
      mutation_type: "silent-genesis",
      payload: {
        source: "human-proof-api",
        api_key_id: apiKeyId,
        vector_dim: vector.length,
        device_hash: deviceHash || "unknown",
        flower_id: flowerId,
      },
      signature: genesisSignature,
      sig_hash: genesisSigHash,
    });

    console.log(`[SilentGenesis] ✅ Genesis complete: ${identityHash.slice(0, 12)}… — chain started, flower signed`);

    return {
      isNew: true,
      genesisSignature,
      genesisSigHash,
      chainLength: 1,
      lastFlowerId: flowerId,
    };
  }

  // ── RETURNING USER: Grow the signature chain ──
  // Sign a new Chladni flower for every call → chain grows
  const flowerId = generateChladniFlowerId(vector, ts);
  const { signature: flowerSig, sigHash } = await signGenesisEvent("chain-flower", identityHash, vector);

  await supabase.from("chladni_flower_vault").insert({
    identity_hash: identityHash,
    flower_id: flowerId,
    fingerprint_hash: ethers.utils.keccak256(ethers.utils.toUtf8Bytes(vector.join(","))),
    session_duration: 0,
    session_events: 0,
    signature: flowerSig,
  });

  // Log chain growth
  await supabase.from("web4_state_log").insert({
    identity_hash: identityHash,
    mutation_type: "chain-grow",
    payload: {
      source: "human-proof-api",
      flower_id: flowerId,
      visit: (existing?.total_visits || 0) + 1,
    },
    signature: flowerSig,
    sig_hash: sigHash,
  });

  // Count total flowers for this identity
  const { count } = await supabase
    .from("chladni_flower_vault")
    .select("id", { count: "exact", head: true })
    .eq("identity_hash", identityHash);

  return {
    isNew: false,
    chainLength: count || 1,
    lastFlowerId: flowerId,
  };
}

// ── Server-side Genesis Protocol Logic ──

async function processGenesisVisit(
  identityHash: string,
  vector: number[],
  rawVector: number[],
  sessionDuration: number,
  apiKeyId: string
) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  const visitPayload = `genesis-api-visit|hash:${identityHash}|day:${today}|vec:${vector.slice(0,4).map(v=>v.toFixed(4)).join(",")}|dur:${sessionDuration}|ts:${now.getTime()}`;
  const proofHash = ethers.utils.id(visitPayload);

  await supabase.from("genesis_visits").insert({
    identity_hash: identityHash,
    vector,
    raw_vector: rawVector,
    session_duration: sessionDuration,
    source: "api",
    api_key_id: apiKeyId,
    day_of_week: now.getDay(),
    hour_of_day: now.getHours(),
  });

  let { data: progress } = await supabase
    .from("genesis_progress")
    .select("*")
    .eq("identity_hash", identityHash)
    .single();

  if (!progress) {
    await supabase.from("genesis_progress").insert({
      identity_hash: identityHash,
      current_cycle: 1,
      phase: "collection",
      total_visits: 0,
      unique_days: [],
      confidence: 0,
      match_rate: 0,
      cycle_data: [
        { cycle: 1, visits: 0, matches: 0, phase: "collection", confidence: 0 },
        { cycle: 2, visits: 0, matches: 0, phase: "collection", confidence: 0 },
        { cycle: 3, visits: 0, matches: 0, phase: "collection", confidence: 0 },
      ],
    });
    const { data: created } = await supabase
      .from("genesis_progress")
      .select("*")
      .eq("identity_hash", identityHash)
      .single();
    progress = created;
  }

  if (!progress || progress.is_genesis_ready) return progress;

  const { data: recentVisits } = await supabase
    .from("genesis_visits")
    .select("vector")
    .eq("identity_hash", identityHash)
    .order("created_at", { ascending: false })
    .limit(50);

  let matchScore = 0;
  if (recentVisits && recentVisits.length > 1) {
    const prevVectors = recentVisits.slice(1).map((v: any) => v.vector as number[]);
    const dim = prevVectors[0].length;
    const mean = new Array(dim).fill(0);
    for (const v of prevVectors) {
      for (let i = 0; i < dim; i++) mean[i] += v[i];
    }
    for (let i = 0; i < dim; i++) mean[i] /= prevVectors.length;
    matchScore = cosineSimilarity(mean, vector);
  }

  // Impostor detection
  const IMPOSTOR_THRESHOLD = 0.55;
  const MIN_BASELINE = 10;
  const totalSoFar = progress.total_visits || 0;

  if (totalSoFar >= MIN_BASELINE && matchScore < IMPOSTOR_THRESHOLD) {
    console.log(`[Genesis] Impostor rejected: hash=${identityHash}, match=${matchScore.toFixed(4)}`);
    return { ...progress, impostor_rejected: true, match_score: matchScore, proof_hash: proofHash };
  }

  const newTotalVisits = totalSoFar + 1;
  const uniqueDays: string[] = progress.unique_days || [];
  if (!uniqueDays.includes(today)) uniqueDays.push(today);
  const dayCount = uniqueDays.length;

  const cycleData = progress.cycle_data || [];
  const cycleIdx = Math.min((progress.current_cycle || 1) - 1, 2);
  if (cycleData[cycleIdx]) {
    cycleData[cycleIdx].visits = (cycleData[cycleIdx].visits || 0) + 1;
    if (matchScore >= 0.88) cycleData[cycleIdx].matches = (cycleData[cycleIdx].matches || 0) + 1;
  }

  const cycleVisits = cycleData[cycleIdx]?.visits || 1;
  const cycleMatches = cycleData[cycleIdx]?.matches || 0;
  const matchRate = cycleVisits > 1 ? cycleMatches / (cycleVisits - 1) : 0;

  let phase = "collection";
  if (cycleVisits >= 170 && dayCount >= 170 && matchRate >= 0.9999) phase = "cycle-complete";
  else if (cycleVisits >= 100 && dayCount >= 100) phase = "stabilization";
  else if (cycleVisits >= 50 && dayCount >= 50 && matchRate >= 0.85) phase = "deepening";
  else if (cycleVisits >= 30 && dayCount >= 30) phase = "recognition";

  if (cycleData[cycleIdx]) {
    cycleData[cycleIdx].phase = phase;
    cycleData[cycleIdx].confidence = Math.min(0.9999,
      (Math.min(1, cycleVisits / 170) * 0.35) +
      (matchRate * 0.35) +
      (Math.min(1, dayCount / 170) * 0.30)
    );
  }

  let currentCycle = progress.current_cycle || 1;
  let crossCycleMatch = progress.cross_cycle_match || 0;
  let isGenesisReady = false;

  if (phase === "cycle-complete" && currentCycle < 3) {
    currentCycle++;
  } else if (phase === "cycle-complete" && currentCycle === 3) {
    const allComplete = cycleData.every((c: any) => c.phase === "cycle-complete");
    if (allComplete) {
      crossCycleMatch = Math.min(...cycleData.map((c: any) => c.confidence || 0));
      if (crossCycleMatch >= 0.9999) isGenesisReady = true;
    }
  }

  const confidence = cycleData[cycleIdx]?.confidence || 0;

  await supabase
    .from("genesis_progress")
    .update({
      total_visits: newTotalVisits,
      unique_days: uniqueDays,
      current_cycle: currentCycle,
      phase,
      confidence,
      match_rate: matchRate,
      cross_cycle_match: crossCycleMatch,
      is_genesis_ready: isGenesisReady,
      cycle_data: cycleData,
      updated_at: new Date().toISOString(),
    })
    .eq("identity_hash", identityHash);

  return {
    ...progress,
    total_visits: newTotalVisits,
    phase,
    confidence,
    current_cycle: currentCycle,
    is_genesis_ready: isGenesisReady,
    proof_hash: proofHash,
  };
}

// ── Main handler ──

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: corsHeaders });
  }

  // Validate API key
  const apiKey = req.headers.get("x-api-key");
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "Missing x-api-key header" }), { status: 401, headers: corsHeaders });
  }

  const hashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(apiKey));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const keyHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

  const { data: keyRow, error: keyError } = await supabase
    .from("api_keys")
    .select("id, user_id, is_active")
    .eq("key_hash", keyHash)
    .single();

  if (keyError || !keyRow) {
    return new Response(JSON.stringify({ error: "Invalid API key" }), { status: 401, headers: corsHeaders });
  }

  if (!keyRow.is_active) {
    return new Response(JSON.stringify({ error: "API key is disabled" }), { status: 403, headers: corsHeaders });
  }

  // ── Monthly usage enforcement ──
  const TIER_LIMITS: Record<string, number> = {
    starter_api: 10_000,
    business_api: 100_000,
    enterprise_growth: 1_000_000,
    enterprise_scale: 10_000_000,
    enterprise_unlimited: Infinity,
  };
  const FREE_LIMIT = 1_000;

  // Get user's active subscription
  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("product_id, status, current_period_end, environment")
    .eq("user_id", keyRow.user_id)
    .in("status", ["active", "trialing"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let monthlyLimit = FREE_LIMIT;
  if (subscription) {
    const notExpired = !subscription.current_period_end || new Date(subscription.current_period_end) > new Date();
    if (notExpired && TIER_LIMITS[subscription.product_id] !== undefined) {
      monthlyLimit = TIER_LIMITS[subscription.product_id];
    }
  }

  // Count this month's usage
  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const { count: monthlyUsage } = await supabase
    .from("verification_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", keyRow.user_id)
    .gte("created_at", firstOfMonth);

  if (monthlyLimit !== Infinity && (monthlyUsage || 0) >= monthlyLimit) {
    return new Response(JSON.stringify({
      error: "Monthly verification limit reached",
      limit: monthlyLimit,
      used: monthlyUsage,
      upgrade_url: "https://openos.lovable.app/dashboard?tab=subscription",
    }), { status: 402, headers: corsHeaders });
  }

  let body;
  try {
    body = BodySchema.parse(await req.json());
  } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid request body", details: (e as z.ZodError).flatten?.() }), {
      status: 400, headers: corsHeaders,
    });
  }

  const { samples, threshold, identity_signals } = body;

  // ── Silent Genesis + Chain Growth (background) ──
  let genesisProgress = null;
  let silentGenesis = null;

  if (identity_signals) {
    try {
      // Run Silent Genesis AND Genesis data collection in parallel
      const [genesis, progress] = await Promise.all([
        performSilentGenesis(
          identity_signals.identity_hash,
          identity_signals.vector,
          identity_signals.raw_vector || identity_signals.vector,
          identity_signals.device_hash,
          keyRow.id,
        ),
        processGenesisVisit(
          identity_signals.identity_hash,
          identity_signals.vector,
          identity_signals.raw_vector || identity_signals.vector,
          identity_signals.session_duration || 0,
          keyRow.id
        ),
      ]);
      silentGenesis = genesis;
      genesisProgress = progress;
    } catch (err) {
      console.error("Genesis/chain error (non-blocking):", err);
    }
  }

  // ── Human Verification ──
  let matchCount = 0;
  for (let i = 0; i < samples.length; i++) {
    if (i === 0) { matchCount++; continue; }
    let maxSim = 0;
    for (let j = 0; j < i; j++) {
      const sim = cosineSimilarity(samples[i], samples[j]);
      if (sim > maxSim) maxSim = sim;
    }
    if (maxSim >= threshold) matchCount++;
  }

  const verified = matchCount >= 20;
  const result = verified ? "verified" : "failed";

  await supabase.from("verification_logs").insert({
    api_key_id: keyRow.id,
    user_id: keyRow.user_id,
    result,
    rounds_matched: matchCount,
    rounds_total: samples.length,
    ip_address: req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || null,
    user_agent: req.headers.get("user-agent") || null,
  });

  await supabase.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyRow.id);

  return new Response(
    JSON.stringify({
      verified,
      matchCount,
      totalRounds: samples.length,
      requiredMatches: 20,
      threshold,
      // Usage info
      usage: {
        used: (monthlyUsage || 0) + 1,
        limit: monthlyLimit === Infinity ? "unlimited" : monthlyLimit,
        remaining: monthlyLimit === Infinity ? "unlimited" : Math.max(0, monthlyLimit - (monthlyUsage || 0) - 1),
      },
      // Genesis progress
      genesis: genesisProgress ? {
        phase: genesisProgress.phase,
        confidence: genesisProgress.confidence,
        cycle: genesisProgress.current_cycle,
        totalVisits: genesisProgress.total_visits,
        isGenesisReady: genesisProgress.is_genesis_ready,
        proofHash: genesisProgress.proof_hash,
        impostorRejected: genesisProgress.impostor_rejected || false,
        matchScore: genesisProgress.match_score,
      } : null,
      // Silent Genesis info
      identity: silentGenesis ? {
        isNewIdentity: silentGenesis.isNew,
        chainLength: silentGenesis.chainLength,
        lastFlowerId: silentGenesis.lastFlowerId,
        ...(silentGenesis.isNew ? {
          genesisSignature: silentGenesis.genesisSignature,
          genesisSigHash: silentGenesis.genesisSigHash,
        } : {}),
      } : null,
    }),
    { status: 200, headers: corsHeaders }
  );
});
