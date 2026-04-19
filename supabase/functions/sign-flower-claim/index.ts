/**
 * sign-flower-claim — signs an OSHASHPool claim attestation.
 *
 * Body: { user: 0x..., totalPoints: number }
 * Returns: { user, totalPoints, nonce, deadline, signature, pool }
 *
 * The frontend then calls OSHASHPool.claim(totalPoints, nonce, deadline, signature)
 * from the user's own wallet.
 */
// @ts-nocheck
import { ethers } from "https://esm.sh/ethers@6.13.2";

const POOL = "0xF1EFA2a74a3f45eD29A2DD85e4775872380BCA5C";
const CHAIN_ID = 8453; // Base mainnet

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { user, totalPoints } = await req.json();
    if (!user || !/^0x[0-9a-fA-F]{40}$/.test(user)) {
      return new Response(JSON.stringify({ error: "invalid user address" }), {
        status: 400, headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }
    const pts = BigInt(Math.max(0, Math.floor(Number(totalPoints) || 0)));
    if (pts <= 0n) {
      return new Response(JSON.stringify({ error: "no points to claim" }), {
        status: 400, headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }

    const pk = Deno.env.get("SYSTEM_WALLET_PRIVATE_KEY");
    if (!pk) throw new Error("missing SYSTEM_WALLET_PRIVATE_KEY");
    const signer = new ethers.Wallet(pk.startsWith("0x") ? pk : "0x" + pk);

    const nonce = ethers.hexlify(ethers.randomBytes(32));
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 30); // 30 min

    // matches contract: keccak256(abi.encodePacked(pool, chainid, user, totalPoints, nonce, deadline))
    const packed = ethers.solidityPackedKeccak256(
      ["address", "uint256", "address", "uint256", "bytes32", "uint256"],
      [POOL, CHAIN_ID, user, pts, nonce, deadline]
    );
    const signature = await signer.signMessage(ethers.getBytes(packed));

    // Contract bug workaround:
    // OSHASHPool._recover calls ecrecover(hash, v, s, r) instead of (hash, v, r, s).
    // To make claims pass without redeploying the pool, return a signature with r/s swapped.
    const sig = ethers.Signature.from(signature);
    const signatureForPool = ethers.Signature.from({
      r: sig.s,
      s: sig.r,
      v: sig.v,
    }).serialized;

    return new Response(
      JSON.stringify({
        pool: POOL,
        user,
        totalPoints: pts.toString(),
        nonce,
        deadline: deadline.toString(),
        signature: signatureForPool,
        signer: signer.address,
      }),
      { headers: { ...corsHeaders, "content-type": "application/json" } }
    );
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || "sign failed" }), {
      status: 500, headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }
});
