/**
 * sign-identity — Server-side EIP-712 signing with CNSA 2.0 protection.
 * Supports single AND batch signing for maximum throughput.
 * Private key NEVER leaves the server.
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

let _cnsaKey: string | null = null;
async function getCnsaIntegrityKey(): Promise<string> {
  if (!_cnsaKey) {
    const wallet = getWallet();
    _cnsaKey = await sha512(`cnsa2.0-server-integrity:${wallet.address}:${wallet.privateKey.slice(0, 10)}`);
  }
  return _cnsaKey;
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

  return { version: "CNSA2.0-SERVER", sha512Hash, doubleSha512Hash, hmacTag, timestamp: Date.now(), nonce };
}

// ── Normalize subject ──

function normalizeSubject(subject: string): string {
  if (ethers.utils.isAddress(subject)) {
    return ethers.utils.getAddress(subject);
  }
  const hash = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(subject));
  return ethers.utils.getAddress("0x" + hash.slice(26));
}

// ── Sign one item ──

async function signOne(
  wallet: InstanceType<typeof ethers.Wallet>,
  subject: string,
  dataHash: string,
  ts: number,
  nonce: number
) {
  const normalizedSubject = normalizeSubject(subject);
  const signature = await wallet._signTypedData(
    EIP712_DOMAIN, EIP712_TYPES,
    { subject: normalizedSubject, dataHash, timestamp: ts, nonce }
  );
  const sigHash = ethers.utils.id(signature);
  const envelopeData = `${signature}:${subject}:${dataHash}:${ts}:${nonce}`;
  const cnsa = await createServerIntegrityEnvelope(envelopeData);
  return { success: true, signature, sigHash, timestamp: ts, nonce, signer: wallet.address, domain: EIP712_DOMAIN, cnsa };
}

// ── Handler ──

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const wallet = getWallet();
    const ts = Math.floor(Date.now() / 1000);

    // ── BATCH MODE: array of {subject, dataHash} ──
    if (Array.isArray(body.batch)) {
      const results = await Promise.all(
        body.batch.map((item: { subject: string; dataHash: string }, i: number) =>
          signOne(wallet, item.subject, item.dataHash, ts, Date.now() + i)
        )
      );
      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── SINGLE MODE (backward compatible) ──
    const { subject, dataHash, action, humanId, identityHash, deviceHash } = body;

    if (!subject || !dataHash) {
      return new Response(JSON.stringify({ error: "subject and dataHash required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = await signOne(wallet, subject, dataHash, ts, Date.now());

    // Genesis anchor signing
    let genesisSignature: string | undefined;
    let genesisCnsa: CnsaIntegrityEnvelope | undefined;
    if (action === "anchor" && humanId && identityHash && deviceHash) {
      const payloadHash = ethers.utils.solidityKeccak256(
        ["bytes32", "bytes32", "bytes32", "uint256"],
        [humanId, identityHash, deviceHash, ts]
      );
      genesisSignature = await wallet.signMessage(ethers.utils.arrayify(payloadHash));
      genesisCnsa = await createServerIntegrityEnvelope(
        `${genesisSignature}:${humanId}:${identityHash}:${deviceHash}`
      );
    }

    return new Response(JSON.stringify({
      ...result,
      ...(genesisSignature ? { genesisSignature, genesisCnsa } : {}),
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Sign failed";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
