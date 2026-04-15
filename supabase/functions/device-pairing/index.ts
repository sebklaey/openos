/**
 * device-pairing — Cross-Device Identity Pairing via QR Code + EDNA Vector Sync
 * 
 * Actions:
 * - create_pairing: Generate a pairing code (shown as QR on primary device)
 * - accept_pairing: Second device scans QR and joins the identity
 * - list_devices: Get all paired devices for an identity
 * - check_pairing: Poll if pairing was accepted
 * - sync_vectors: Upload this device's EDNA vector for cross-device merging
 * - get_merged_vector: Get the merged EDNA vector from all paired devices
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

function generatePairingCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { action, identity_hash, device_hash, device_name, pairing_code } = body;

    // CREATE PAIRING — primary device generates a code
    if (action === "create_pairing") {
      if (!identity_hash || !device_hash) {
        return new Response(JSON.stringify({ error: "Missing identity_hash or device_hash" }), { status: 400, headers: corsHeaders });
      }

      await supabase.from("device_pairings").upsert({
        identity_hash,
        device_hash,
        device_name: device_name || "Primary Device",
        is_primary: true,
        last_seen: new Date().toISOString(),
      }, { onConflict: "identity_hash,device_hash" });

      const code = generatePairingCode();
      const { error } = await supabase.from("pairing_requests").insert({
        pairing_code: code,
        identity_hash,
        device_hash,
        device_name: device_name || "Primary Device",
      });

      if (error) {
        console.error("Create pairing error:", error);
        return new Response(JSON.stringify({ error: "Failed to create pairing" }), { status: 500, headers: corsHeaders });
      }

      return new Response(JSON.stringify({
        pairing_code: code,
        expires_in: 300,
      }), { headers: corsHeaders });
    }

    // ACCEPT PAIRING — second device scans QR and joins
    if (action === "accept_pairing") {
      if (!pairing_code || !device_hash) {
        return new Response(JSON.stringify({ error: "Missing pairing_code or device_hash" }), { status: 400, headers: corsHeaders });
      }

      const { data: request, error: findErr } = await supabase
        .from("pairing_requests")
        .select("*")
        .eq("pairing_code", pairing_code.toUpperCase())
        .eq("status", "pending")
        .gt("expires_at", new Date().toISOString())
        .single();

      if (findErr || !request) {
        return new Response(JSON.stringify({ error: "Pairing code invalid or expired" }), { status: 404, headers: corsHeaders });
      }

      if (request.device_hash === device_hash) {
        return new Response(JSON.stringify({ error: "Cannot pair device with itself" }), { status: 400, headers: corsHeaders });
      }

      const { error: pairErr } = await supabase.from("device_pairings").upsert({
        identity_hash: request.identity_hash,
        device_hash,
        device_name: device_name || "Paired Device",
        is_primary: false,
        last_seen: new Date().toISOString(),
      }, { onConflict: "identity_hash,device_hash" });

      if (pairErr) {
        console.error("Pair device error:", pairErr);
        return new Response(JSON.stringify({ error: "Failed to pair device" }), { status: 500, headers: corsHeaders });
      }

      await supabase.from("pairing_requests")
        .update({ status: "accepted", accepted_by_device: device_hash })
        .eq("id", request.id);

      // Fetch primary device's EDNA name for identity unification
      const { data: primaryVec } = await supabase
        .from("paired_edna_vectors")
        .select("edna_name")
        .eq("identity_hash", request.identity_hash)
        .eq("device_hash", request.device_hash)
        .single();

      return new Response(JSON.stringify({
        success: true,
        identity_hash: request.identity_hash,
        canonical_identity_hash: request.identity_hash,
        primary_edna_name: primaryVec?.edna_name || null,
        paired_with: request.device_hash.slice(0, 8) + "…",
      }), { headers: corsHeaders });
    }

    // CHECK PAIRING — poll if someone accepted
    if (action === "check_pairing") {
      if (!pairing_code) {
        return new Response(JSON.stringify({ error: "Missing pairing_code" }), { status: 400, headers: corsHeaders });
      }

      const { data } = await supabase
        .from("pairing_requests")
        .select("status, accepted_by_device")
        .eq("pairing_code", pairing_code.toUpperCase())
        .single();

      return new Response(JSON.stringify({
        status: data?.status || "not_found",
        accepted: data?.status === "accepted",
      }), { headers: corsHeaders });
    }

    // LIST DEVICES — get all paired devices for an identity
    if (action === "list_devices") {
      if (!identity_hash) {
        return new Response(JSON.stringify({ error: "Missing identity_hash" }), { status: 400, headers: corsHeaders });
      }

      const { data: devices } = await supabase
        .from("device_pairings")
        .select("device_hash, device_name, is_primary, current_cycle, certificates_earned, last_seen, paired_at")
        .eq("identity_hash", identity_hash)
        .order("paired_at", { ascending: true });

      return new Response(JSON.stringify({
        devices: devices || [],
        count: devices?.length || 0,
      }), { headers: corsHeaders });
    }

    // SYNC VECTORS — upload this device's EDNA vector for cross-device merging
    if (action === "sync_vectors") {
      const { weighted_vector, raw_vector, match_score, edna_name } = body;
      if (!identity_hash || !device_hash || !weighted_vector) {
        return new Response(JSON.stringify({ error: "Missing identity_hash, device_hash, or weighted_vector" }), { status: 400, headers: corsHeaders });
      }

      // Auto-register device if not yet paired (primary device bootstrap)
      const { data: pairing } = await supabase
        .from("device_pairings")
        .select("id")
        .eq("identity_hash", identity_hash)
        .eq("device_hash", device_hash)
        .single();

      if (!pairing) {
        await supabase.from("device_pairings").upsert({
          identity_hash,
          device_hash,
          device_name: "Auto-paired Device",
          is_primary: true,
          last_seen: new Date().toISOString(),
        }, { onConflict: "identity_hash,device_hash" });
        console.log("[device-pairing] Auto-registered device:", device_hash.slice(0, 8));
      }

      // Upsert the vector
      const { error: upsertErr } = await supabase.from("paired_edna_vectors").upsert({
        identity_hash,
        device_hash,
        weighted_vector,
        raw_vector: raw_vector || [],
        match_score: match_score || 0,
        edna_name: edna_name || null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "identity_hash,device_hash" });

      if (upsertErr) {
        console.error("Sync vectors error:", upsertErr);
        return new Response(JSON.stringify({ error: "Failed to sync vectors" }), { status: 500, headers: corsHeaders });
      }

      // Update device last_seen
      await supabase.from("device_pairings")
        .update({ last_seen: new Date().toISOString() })
        .eq("identity_hash", identity_hash)
        .eq("device_hash", device_hash);

      return new Response(JSON.stringify({ success: true }), { headers: corsHeaders });
    }

    // GET MERGED VECTOR — compute weighted average of all paired device vectors
    if (action === "get_merged_vector") {
      if (!identity_hash) {
        return new Response(JSON.stringify({ error: "Missing identity_hash" }), { status: 400, headers: corsHeaders });
      }

      const { data: vectors } = await supabase
        .from("paired_edna_vectors")
        .select("*")
        .eq("identity_hash", identity_hash);

      if (!vectors || vectors.length === 0) {
        return new Response(JSON.stringify({ merged: null, device_count: 0, primary_edna_name: null }), { headers: corsHeaders });
      }

      // Find primary device's EDNA name (the canonical unified identity)
      const { data: primaryDevice } = await supabase
        .from("device_pairings")
        .select("device_hash")
        .eq("identity_hash", identity_hash)
        .eq("is_primary", true)
        .single();

      const primaryVector = primaryDevice
        ? vectors.find(v => v.device_hash === primaryDevice.device_hash)
        : vectors[0];
      const primaryEdnaName = primaryVector?.edna_name || vectors[0]?.edna_name || null;

      if (vectors.length === 1) {
        return new Response(JSON.stringify({
          merged: vectors[0].weighted_vector,
          device_count: 1,
          primary_edna_name: primaryEdnaName,
          devices: vectors.map(v => ({
            device_hash: v.device_hash,
            edna_name: v.edna_name,
            match_score: v.match_score,
            updated_at: v.updated_at,
          })),
        }), { headers: corsHeaders });
      }

      // Weighted average: newer vectors get more weight, higher match scores get more weight
      const now = Date.now();
      const weightedVectors = vectors.map(v => {
        const age = (now - new Date(v.updated_at).getTime()) / (1000 * 60 * 60); // hours
        const recencyWeight = Math.max(0.1, 1 - age / 168); // decay over 1 week
        const scoreWeight = Math.max(0.1, v.match_score);
        return {
          vector: v.weighted_vector as number[],
          weight: recencyWeight * scoreWeight,
          device_hash: v.device_hash,
          edna_name: v.edna_name,
          match_score: v.match_score,
          updated_at: v.updated_at,
        };
      });

      const totalWeight = weightedVectors.reduce((s, v) => s + v.weight, 0);
      const vectorLength = (weightedVectors[0].vector as number[]).length;
      const merged: number[] = new Array(vectorLength).fill(0);

      for (const wv of weightedVectors) {
        const vec = wv.vector as number[];
        const normalizedWeight = wv.weight / totalWeight;
        for (let i = 0; i < vectorLength; i++) {
          merged[i] += (vec[i] || 0) * normalizedWeight;
        }
      }

      return new Response(JSON.stringify({
        merged,
        device_count: vectors.length,
        primary_edna_name: primaryEdnaName,
        devices: weightedVectors.map(v => ({
          device_hash: v.device_hash,
          edna_name: v.edna_name,
          match_score: v.match_score,
          weight: v.weight / totalWeight,
          updated_at: v.updated_at,
        })),
      }), { headers: corsHeaders });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), { status: 400, headers: corsHeaders });
  } catch (err) {
    console.error("Device pairing error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), { status: 500, headers: corsHeaders });
  }
});
