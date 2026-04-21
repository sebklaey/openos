/**
 * submit-proof — Append an existence-based human proof to a session chain.
 *
 * Accepts an EDNA-1 behavioral snapshot, computes proof hash, links it to the
 * previous block of the same session_nonce. NO identity is stored.
 *
 * POST { account_ref?, session_nonce, entropy_hash, liveness }
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return "0x" + Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  try {
    const body = await req.json();
    const account_ref = String(body.account_ref || "anon").toLowerCase().slice(0, 80);
    const session_nonce = String(body.session_nonce || "").slice(0, 128);
    const entropy_hash = String(body.entropy_hash || "").slice(0, 130);
    const liveness = Math.max(0, Math.min(1, Number(body.liveness) || 0));

    if (!session_nonce || !/^[a-z0-9:_.\-]+$/i.test(session_nonce)) {
      return json({ error: "Invalid session_nonce" }, 400);
    }
    if (!entropy_hash || !/^0x[a-f0-9]{64}$/i.test(entropy_hash)) {
      return json({ error: "Invalid entropy_hash (expect 0x + 64 hex)" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Find previous block in this session
    const { data: prev } = await supabase
      .from("session_proofs")
      .select("block_index, proof_hash")
      .eq("session_nonce", session_nonce)
      .order("block_index", { ascending: false })
      .limit(1)
      .maybeSingle();

    const block_index = prev ? prev.block_index + 1 : 0;
    const prev_hash = prev?.proof_hash || "0x0000000000000000000000000000000000000000000000000000000000000000";
    const ts = Date.now();
    const proof_hash = await sha256(`${block_index}|${prev_hash}|${session_nonce}|${entropy_hash}|${liveness}|${ts}`);

    const { error } = await supabase.from("session_proofs").insert({
      account_ref, session_nonce, block_index, prev_hash, proof_hash, entropy_hash, liveness,
    });
    if (error) return json({ error: error.message }, 500);

    return json({ ok: true, block_index, proof_hash, prev_hash });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
