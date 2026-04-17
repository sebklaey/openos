/**
 * sign-identity — User-Wallet EIP-712 signing.
 * 
 * The signature is now produced CLIENT-SIDE by the user's Smart Wallet
 * (deterministically derived from their EDNA identity hash).
 * 
 * This server endpoint:
 *   1. Verifies the user's signature is valid (recovers signer address)
 *   2. Wraps it in a CNSA 2.0 integrity envelope
 *   3. Returns the envelope + sigHash for storage in the chain
 * 
 * The system wallet is no longer used for signing — it only signs
 * Genesis anchors (bootstrap) when explicitly requested.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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

import { ethers } from "npm:ethers@5.7.2";

// ── CNSA 2.0 Crypto helpers ──

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}
function strToBuf(str: string): ArrayBuffer {
  return new TextEncoder().encode(str).buffer as ArrayBuffer;
}
async function sha512(data: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-512", strToBuf(data));
  return "0x" + bufToHex(hash);
}
async function hmacSha512(key: string, data: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw", strToBuf(key), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, strToBuf(data));
  return "0x" + bufToHex(sig);
}
async function doubleSha512(data: string): Promise<string> {
  const first = await sha512(data);
  return sha512(first);
}

// ── Server integrity key (only used for CNSA envelope, not for signing) ──

let _cnsaKey: string | null = null;
async function getCnsaIntegrityKey(): Promise<string> {
  if (!_cnsaKey) {
    // Stable per-deployment key, independent of system wallet
    const seed = Deno.env.get("SUPABASE_URL") || "openos-cnsa";
    _cnsaKey = await sha512(`cnsa2.0-server-integrity:${seed}`);
  }
  return _cnsaKey;
}

interface CnsaIntegrityEnvelope {
  version: "CNSA2.0-USER";
  sha512Hash: string;
  doubleSha512Hash: string;
  hmacTag: string;
  timestamp: number;
  nonce: string;
}

async function createIntegrityEnvelope(signatureData: string): Promise<CnsaIntegrityEnvelope> {
  const nonce = "0x" + bufToHex(crypto.getRandomValues(new Uint8Array(16)).buffer as ArrayBuffer);
  const dataWithNonce = `${signatureData}:${nonce}`;
  const integrityKey = await getCnsaIntegrityKey();

  const [sha512Hash, doubleSha512Hash, hmacTag] = await Promise.all([
    sha512(dataWithNonce),
    doubleSha512(dataWithNonce),
    hmacSha512(integrityKey, dataWithNonce),
  ]);

  return { version: "CNSA2.0-USER", sha512Hash, doubleSha512Hash, hmacTag, timestamp: Date.now(), nonce };
}

// ── Subject normalization ──

function normalizeSubject(subject: string): string {
  if (ethers.utils.isAddress(subject)) {
    return ethers.utils.getAddress(subject);
  }
  const hash = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(subject));
  return ethers.utils.getAddress("0x" + hash.slice(26));
}

// ── Verify a user-supplied signature ──

interface VerifyInput {
  subject: string;
  dataHash: string;
  timestamp: number;
  nonce: number;
  signature: string;
  expectedSigner?: string; // optional: user's smart wallet address
}

async function verifyAndEnvelope(input: VerifyInput) {
  const normalizedSubject = normalizeSubject(input.subject);

  // Recover signer from EIP-712 signature
  const recovered = ethers.utils.verifyTypedData(
    EIP712_DOMAIN,
    EIP712_TYPES,
    {
      subject: normalizedSubject,
      dataHash: input.dataHash,
      timestamp: input.timestamp,
      nonce: input.nonce,
    },
    input.signature
  );

  if (input.expectedSigner && recovered.toLowerCase() !== input.expectedSigner.toLowerCase()) {
    throw new Error(`signer mismatch: expected ${input.expectedSigner}, got ${recovered}`);
  }

  const sigHash = ethers.utils.id(input.signature);
  const envelopeData = `${input.signature}:${input.subject}:${input.dataHash}:${input.timestamp}:${input.nonce}`;
  const cnsa = await createIntegrityEnvelope(envelopeData);

  return {
    success: true,
    signature: input.signature,
    sigHash,
    timestamp: input.timestamp,
    nonce: input.nonce,
    signer: recovered,
    domain: EIP712_DOMAIN,
    cnsa,
  };
}

// ── Handler ──

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    // ── BATCH MODE: array of pre-signed items from user wallet ──
    if (Array.isArray(body.batch)) {
      const results = await Promise.all(
        body.batch.map((item: VerifyInput) => verifyAndEnvelope(item))
      );
      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── SINGLE MODE ──
    const { subject, dataHash, timestamp, nonce, signature, expectedSigner } = body;

    if (!subject || !dataHash || !signature || timestamp == null || nonce == null) {
      return new Response(
        JSON.stringify({
          error: "subject, dataHash, timestamp, nonce, signature required (signed by user smart wallet)",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result = await verifyAndEnvelope({
      subject,
      dataHash,
      timestamp,
      nonce,
      signature,
      expectedSigner,
    });

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Sign verification failed";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
