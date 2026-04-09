/**
 * sign-identity — Server-side EIP-712 signing with secure private key.
 * The private key NEVER leaves the server. Frontend sends data, gets back signature.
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

let _wallet: InstanceType<typeof ethers.Wallet> | null = null;

function getWallet(): InstanceType<typeof ethers.Wallet> {
  if (!_wallet) {
    const key = Deno.env.get("SYSTEM_WALLET_PRIVATE_KEY");
    if (!key) throw new Error("SYSTEM_WALLET_PRIVATE_KEY not configured");
    _wallet = new ethers.Wallet(key);
  }
  return _wallet;
}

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

    const wallet = getWallet();
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = Date.now();

    // EIP-712 typed data signature
    const signature = await wallet._signTypedData(
      EIP712_DOMAIN,
      EIP712_TYPES,
      { subject, dataHash, timestamp, nonce }
    );

    const sigHash = ethers.utils.id(signature);

    // If this is an anchor action, also sign the genesis payload
    let genesisSignature: string | undefined;
    if (action === "anchor" && humanId && identityHash && deviceHash) {
      const payloadHash = ethers.utils.solidityKeccak256(
        ["bytes32", "bytes32", "bytes32", "uint256"],
        [humanId, identityHash, deviceHash, timestamp]
      );
      genesisSignature = await wallet.signMessage(ethers.utils.arrayify(payloadHash));
    }

    return new Response(JSON.stringify({
      success: true,
      signature,
      sigHash,
      timestamp,
      nonce,
      signer: wallet.address,
      domain: EIP712_DOMAIN,
      ...(genesisSignature ? { genesisSignature } : {}),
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
