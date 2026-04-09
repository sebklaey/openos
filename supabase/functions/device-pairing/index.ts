/**
 * device-pairing — Cross-Device Identity Pairing via QR Code
 * 
 * Actions:
 * - create_pairing: Generate a pairing code (shown as QR on primary device)
 * - accept_pairing: Second device scans QR and joins the identity
 * - list_devices: Get all paired devices for an identity
 * - check_pairing: Poll if pairing was accepted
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
    const { action, identity_hash, device_hash, device_name, pairing_code } = await req.json();

    // CREATE PAIRING — primary device generates a code
    if (action === "create_pairing") {
      if (!identity_hash || !device_hash) {
        return new Response(JSON.stringify({ error: "Missing identity_hash or device_hash" }), { status: 400, headers: corsHeaders });
      }

      // Ensure primary device is registered
      await supabase.from("device_pairings").upsert({
        identity_hash,
        device_hash,
        device_name: device_name || "Primary Device",
        is_primary: true,
        last_seen: new Date().toISOString(),
      }, { onConflict: "identity_hash,device_hash" });

      // Create pairing request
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
        expires_in: 300, // 5 minutes
      }), { headers: corsHeaders });
    }

    // ACCEPT PAIRING — second device scans QR and joins
    if (action === "accept_pairing") {
      if (!pairing_code || !device_hash) {
        return new Response(JSON.stringify({ error: "Missing pairing_code or device_hash" }), { status: 400, headers: corsHeaders });
      }

      // Find the pairing request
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

      // Don't pair with yourself
      if (request.device_hash === device_hash) {
        return new Response(JSON.stringify({ error: "Cannot pair device with itself" }), { status: 400, headers: corsHeaders });
      }

      // Register the new device under the same identity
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

      // Mark pairing request as accepted
      await supabase.from("pairing_requests")
        .update({ status: "accepted", accepted_by_device: device_hash })
        .eq("id", request.id);

      return new Response(JSON.stringify({
        success: true,
        identity_hash: request.identity_hash,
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

    return new Response(JSON.stringify({ error: "Unknown action" }), { status: 400, headers: corsHeaders });
  } catch (err) {
    console.error("Device pairing error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), { status: 500, headers: corsHeaders });
  }
});
