/**
 * web4-sync — Edge Function for Web4 state mutations
 * 
 * All Web4 state changes go through this function:
 * 1. Validates the mutation request
 * 2. Signs the mutation via system wallet
 * 3. Writes to DB (canonical source of truth)
 * 4. All clients get the update via Realtime
 * 
 * Mutation types: create-token, transfer, mint, seal, stake, unstake, place-order, cancel-order
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { ethers } from "https://esm.sh/ethers@5.7.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { mutation, identity_hash, payload } = await req.json();
    if (!mutation || !identity_hash) {
      return json({ error: "Missing mutation or identity_hash" }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const privateKey = Deno.env.get("SYSTEM_WALLET_PRIVATE_KEY");

    const db = createClient(supabaseUrl, serviceKey);

    // Sign the mutation
    let sigHash = "";
    if (privateKey) {
      const wallet = new ethers.Wallet(privateKey);
      const dataHash = ethers.utils.id(JSON.stringify({ mutation, identity_hash, payload, ts: Date.now() }));
      const sig = await wallet.signMessage(ethers.utils.arrayify(dataHash));
      sigHash = ethers.utils.id(sig).slice(0, 18);
    }

    // Log mutation
    await db.from("web4_state_log").insert({
      mutation_type: mutation,
      identity_hash,
      payload: payload || {},
      signature: sigHash,
      sig_hash: sigHash,
    });

    // Execute mutation
    switch (mutation) {
      case "create-token": {
        const { symbol, name, standard, total_supply, max_supply, decimals, mintable, burnable } = payload;
        if (!symbol || !name) return json({ error: "Missing symbol or name" }, 400);

        // Check if token already exists
        const { data: existing } = await db.from("web4_tokens").select("id").eq("symbol", symbol).single();
        if (existing) return json({ error: `Token ${symbol} already exists` }, 409);

        await db.from("web4_tokens").insert({
          token_id: ethers.utils.id(`web4:${symbol}:${Date.now()}`),
          standard: standard || "W20",
          name,
          symbol,
          decimals: decimals || 18,
          total_supply: total_supply || 0,
          max_supply: max_supply || null,
          creator: identity_hash,
          creation_signature: sigHash,
          mintable: mintable !== false,
          burnable: burnable || false,
        });

        // Give creator the initial supply
        if (total_supply && total_supply > 0) {
          await db.from("web4_balances").upsert({
            identity_hash,
            symbol,
            balance: total_supply,
          }, { onConflict: "identity_hash,symbol" });
        }

        return json({ success: true, sigHash, symbol });
      }

      case "mint": {
        const { symbol, amount, to } = payload;
        if (!symbol || !amount) return json({ error: "Missing symbol or amount" }, 400);

        // Check token exists and is mintable
        const { data: token } = await db.from("web4_tokens").select("*").eq("symbol", symbol).single();
        if (!token) return json({ error: `Token ${symbol} not found` }, 404);
        if (symbol === "USDW4") return json({ error: "USDW4 is cryptographically sealed" }, 403);
        if (!token.mintable || token.sealed) return json({ error: `Token ${symbol} is not mintable` }, 403);
        if (token.creator !== identity_hash) return json({ error: "Only creator can mint" }, 403);

        const recipient = to || identity_hash;

        // Update supply
        await db.from("web4_tokens").update({
          total_supply: Number(token.total_supply) + amount,
          updated_at: new Date().toISOString(),
        }).eq("symbol", symbol);

        // Update balance
        const { data: bal } = await db.from("web4_balances")
          .select("balance").eq("identity_hash", recipient).eq("symbol", symbol).single();
        
        await db.from("web4_balances").upsert({
          identity_hash: recipient,
          symbol,
          balance: (Number(bal?.balance) || 0) + amount,
        }, { onConflict: "identity_hash,symbol" });

        return json({ success: true, sigHash, amount });
      }

      case "transfer": {
        const { symbol, to, amount } = payload;
        if (!symbol || !to || !amount || amount <= 0) return json({ error: "Invalid transfer" }, 400);

        // Check sender balance
        const { data: senderBal } = await db.from("web4_balances")
          .select("balance").eq("identity_hash", identity_hash).eq("symbol", symbol).single();
        
        if (!senderBal || Number(senderBal.balance) < amount) {
          return json({ error: "Insufficient balance" }, 400);
        }

        // Debit sender
        await db.from("web4_balances").upsert({
          identity_hash,
          symbol,
          balance: Number(senderBal.balance) - amount,
        }, { onConflict: "identity_hash,symbol" });

        // Credit receiver
        const { data: recvBal } = await db.from("web4_balances")
          .select("balance").eq("identity_hash", to).eq("symbol", symbol).single();
        
        await db.from("web4_balances").upsert({
          identity_hash: to,
          symbol,
          balance: (Number(recvBal?.balance) || 0) + amount,
        }, { onConflict: "identity_hash,symbol" });

        // Log transfer
        await db.from("web4_transfers").insert({
          symbol, from_identity: identity_hash, to_identity: to, amount,
          signature: sigHash, sig_hash: sigHash,
        });

        return json({ success: true, sigHash });
      }

      case "seal": {
        const { symbol } = payload;
        if (!symbol) return json({ error: "Missing symbol" }, 400);

        const { data: token } = await db.from("web4_tokens").select("*").eq("symbol", symbol).single();
        if (!token) return json({ error: `Token ${symbol} not found` }, 404);
        if (token.creator !== identity_hash) return json({ error: "Only creator can seal" }, 403);

        await db.from("web4_tokens").update({
          sealed: true, mintable: false, updated_at: new Date().toISOString(),
        }).eq("symbol", symbol);

        return json({ success: true, sigHash, sealed: true });
      }

      case "place-order": {
        const { pair, side, amount, price } = payload;
        if (!pair || !side || !amount || !price) return json({ error: "Missing order fields" }, 400);

        const { data: order } = await db.from("web4_orders").insert({
          identity_hash, pair, side, amount, price, signature: sigHash,
        }).select().single();

        return json({ success: true, sigHash, orderId: order?.id });
      }

      case "cancel-order": {
        const { orderId } = payload;
        if (!orderId) return json({ error: "Missing orderId" }, 400);

        const { data: order } = await db.from("web4_orders")
          .select("*").eq("id", orderId).eq("identity_hash", identity_hash).single();
        if (!order) return json({ error: "Order not found" }, 404);

        await db.from("web4_orders").update({ status: "cancelled", updated_at: new Date().toISOString() })
          .eq("id", orderId);

        return json({ success: true, sigHash });
      }

      case "stake": {
        const { symbol, amount } = payload;
        if (!symbol || !amount || amount <= 0) return json({ error: "Invalid stake" }, 400);

        // Check balance
        const { data: bal } = await db.from("web4_balances")
          .select("balance").eq("identity_hash", identity_hash).eq("symbol", symbol).single();
        if (!bal || Number(bal.balance) < amount) return json({ error: "Insufficient balance" }, 400);

        // Debit balance
        await db.from("web4_balances").upsert({
          identity_hash, symbol, balance: Number(bal.balance) - amount,
        }, { onConflict: "identity_hash,symbol" });

        // Create staking position
        await db.from("web4_staking").insert({
          identity_hash, symbol, amount, stake_signature: sigHash, price_at_stake: 1,
        });

        return json({ success: true, sigHash });
      }

      case "unstake": {
        const { stakeId } = payload;
        if (!stakeId) return json({ error: "Missing stakeId" }, 400);

        const { data: stake } = await db.from("web4_staking")
          .select("*").eq("id", stakeId).eq("identity_hash", identity_hash).single();
        if (!stake) return json({ error: "Stake not found" }, 404);

        // Return tokens to balance
        const { data: bal } = await db.from("web4_balances")
          .select("balance").eq("identity_hash", identity_hash).eq("symbol", stake.symbol).single();
        
        await db.from("web4_balances").upsert({
          identity_hash, symbol: stake.symbol,
          balance: (Number(bal?.balance) || 0) + Number(stake.amount),
        }, { onConflict: "identity_hash,symbol" });

        // Delete stake
        await db.from("web4_staking").delete().eq("id", stakeId);

        return json({ success: true, sigHash });
      }

      case "sync-local": {
        // Bootstrap: sync localStorage tokens to DB (one-time migration)
        const { tokens, balances } = payload;
        
        if (tokens && Array.isArray(tokens)) {
          for (const t of tokens) {
            const { data: existing } = await db.from("web4_tokens").select("id").eq("symbol", t.symbol).single();
            if (!existing) {
              await db.from("web4_tokens").insert({
                token_id: t.tokenId || ethers.utils.id(`web4:${t.symbol}:${Date.now()}`),
                standard: t.standard || "W20",
                name: t.name,
                symbol: t.symbol,
                decimals: t.decimals || 18,
                total_supply: t.totalSupply || 0,
                max_supply: t.maxSupply || null,
                creator: t.creator || identity_hash,
                creation_signature: t.creationSignature || sigHash,
                mintable: t.mintable !== false,
                burnable: t.burnable || false,
                sealed: !t.mintable,
              });
            }
          }
        }

        if (balances && typeof balances === "object") {
          for (const [symbol, holders] of Object.entries(balances)) {
            if (typeof holders === "object" && holders) {
              for (const [holder, amount] of Object.entries(holders as Record<string, number>)) {
                if (amount > 0) {
                  await db.from("web4_balances").upsert({
                    identity_hash: holder, symbol, balance: amount,
                  }, { onConflict: "identity_hash,symbol" });
                }
              }
            }
          }
        }

        return json({ success: true, sigHash, migrated: true });
      }

      case "reward-signature": {
        // Mint 1 OSHASH per signature — called automatically by autoSign
        const OSHASH_SYMBOL = "OSHASH";
        const rewardAmount = 1;

        // Auto-create OSHASH token if it doesn't exist yet
        const { data: oshashToken } = await db.from("web4_tokens")
          .select("id, total_supply").eq("symbol", OSHASH_SYMBOL).single();

        if (!oshashToken) {
          await db.from("web4_tokens").insert({
            token_id: ethers.utils.id(`web4:OSHASH:genesis`),
            standard: "W20",
            name: "OpenOS Signature Hash",
            symbol: OSHASH_SYMBOL,
            decimals: 0,
            total_supply: 0,
            max_supply: null,
            creator: "system",
            creation_signature: sigHash,
            mintable: true,
            burnable: false,
            metadata: { description: "Earned 1:1 per EDNA signature. Proof of human activity." },
          });
        }

        // Increment total supply
        const currentSupply = Number(oshashToken?.total_supply) || 0;
        await db.from("web4_tokens").update({
          total_supply: currentSupply + rewardAmount,
          updated_at: new Date().toISOString(),
        }).eq("symbol", OSHASH_SYMBOL);

        // Credit user balance
        const { data: userBal } = await db.from("web4_balances")
          .select("balance").eq("identity_hash", identity_hash).eq("symbol", OSHASH_SYMBOL).single();

        await db.from("web4_balances").upsert({
          identity_hash,
          symbol: OSHASH_SYMBOL,
          balance: (Number(userBal?.balance) || 0) + rewardAmount,
        }, { onConflict: "identity_hash,symbol" });

        const newBalance = (Number(userBal?.balance) || 0) + rewardAmount;

        return json({ success: true, sigHash, reward: rewardAmount, balance: newBalance, symbol: OSHASH_SYMBOL });
      }

      default:
        return json({ error: `Unknown mutation: ${mutation}` }, 400);
    }
  } catch (err: any) {
    console.error("[web4-sync] Error:", err);
    return json({ error: err.message || "Internal error" }, 500);
  }
});
