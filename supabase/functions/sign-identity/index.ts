/**
 * sign-identity — Server-side EIP-712 signing with CNSA 2.0 protection.
 * Private key NEVER leaves the server. Every signature is wrapped in a
 * CNSA 2.0 integrity envelope (SHA-512 + HMAC-SHA-512 + nonce).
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

// ── CNSA 2.0 Crypto (server-side) ──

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

// ── Wallet ──

let _wallet: InstanceType<typeof ethers.Wallet> | null = null;

function getWallet(): InstanceType<typeof ethers.Wallet> {
  if (!_wallet) {
    const key = Deno.env.get("SYSTEM_WALLET_PRIVATE_KEY");
    if (!key) throw new Error("SYSTEM_WALLET_PRIVATE_KEY not configured");
    _wallet = new ethers.Wallet(key);
  }
  return _wallet;
}

// CNSA 2.0 integrity key derived from system wallet + server secret
async function getCnsaIntegrityKey(): Promise<string> {
  const wallet = getWallet();
  return await sha512(`cnsa2.0-server-integrity:${wallet.address}:${wallet.privateKey.slice(0, 10)}`);
}

// ── CNSA 2.0 Integrity Envelope ──

interface CnsaIntegrityEnvelope {
  version: "CNSA2.0-SERVER";
  sha512Hash: string;
  doubleSha512Hash: string;
  hmacTag: string;
  timestamp: number;
  nonce: string;
}

async function createServerIntegrityEnvelope(
  signatureData: string
): Promise<CnsaIntegrityEnvelope> {
  const nonce = "0x" + bufToHex(crypto.getRandomValues(new Uint8Array(16)).buffer as ArrayBuffer);
  const dataWithNonce = `${signatureData}:${nonce}`;
  const integrityKey = await getCnsaIntegrityKey();

  const [sha512Hash, doubleSha512Hash, hmacTag] = await Promise.all([
    sha512(dataWithNonce),
    doubleSha512(dataWithNonce),
    hmacSha512(integrityKey, dataWithNonce),
  ]);

  return {
    version: "CNSA2.0-SERVER",
    sha512Hash,
    doubleSha512Hash,
    hmacTag,
    timestamp: Date.now(),
    nonce,
  };
}

// ── Handler ──

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { subject, dataHash, action, humanId, identityHash, deviceHash } = await req.json();

    if (!subject || !dataHash) {
      return new Response(JSON.stringify({ error: "subject and dataHash required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Normalize subject to a valid EVM address — prevents ENS resolution errors
    let normalizedSubject: string;
    if (ethers.utils.isAddress(subject)) {
      normalizedSubject = ethers.utils.getAddress(subject);
    } else {
      // Derive a deterministic address from non-address subjects
      const hash = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(subject));
      normalizedSubject = ethers.utils.getAddress("0x" + hash.slice(26)); // last 20 bytes
    }

    const wallet = getWallet();
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = Date.now();

    // EIP-712 typed data signature — server-side only
    const signature = await wallet._signTypedData(
      EIP712_DOMAIN,
      EIP712_TYPES,
      { subject: normalizedSubject, dataHash, timestamp, nonce }
    );

    const sigHash = ethers.utils.id(signature);

    // CNSA 2.0 integrity envelope wrapping the signature
    const envelopeData = `${signature}:${subject}:${dataHash}:${timestamp}:${nonce}`;
    const cnsa = await createServerIntegrityEnvelope(envelopeData);

    // Genesis anchor signing
    let genesisSignature: string | undefined;
    let genesisCnsa: CnsaIntegrityEnvelope | undefined;
    if (action === "anchor" && humanId && identityHash && deviceHash) {
      const payloadHash = ethers.utils.solidityKeccak256(
        ["bytes32", "bytes32", "bytes32", "uint256"],
        [humanId, identityHash, deviceHash, timestamp]
      );
      genesisSignature = await wallet.signMessage(ethers.utils.arrayify(payloadHash));
      genesisCnsa = await createServerIntegrityEnvelope(
        `${genesisSignature}:${humanId}:${identityHash}:${deviceHash}`
      );
    }

    return new Response(JSON.stringify({
      success: true,
      signature,
      sigHash,
      timestamp,
      nonce,
      signer: wallet.address,
      domain: EIP712_DOMAIN,
      cnsa,
      ...(genesisSignature ? { genesisSignature, genesisCnsa } : {}),
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Sign failed";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
