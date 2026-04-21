/**
 * platform-register — Self-service registration for platforms that want to
 * stream verified human counts to openos.space.
 *
 * Returns: pk_live_xxxxx public key + DNS-TXT challenge string the platform
 * must publish on their domain before counts start being accepted.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const BodySchema = z.object({
  domain: z.string().min(3).max(253).regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i),
  display_name: z.string().min(1).max(64),
  contact_email: z.string().email().optional(),
});

function randHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), { status: 405, headers: corsHeaders });
  }

  let body;
  try {
    body = BodySchema.parse(await req.json());
  } catch (e: any) {
    return new Response(JSON.stringify({ error: "invalid input", detail: String(e?.message || e) }), {
      status: 400, headers: corsHeaders,
    });
  }

  const domain = body.domain.toLowerCase();

  // Existing registration → return current key + challenge so the user can re-check
  const { data: existing } = await supabase
    .from("platforms")
    .select("domain, display_name, public_key, dns_challenge, verified")
    .eq("domain", domain)
    .maybeSingle();

  if (existing) {
    return new Response(JSON.stringify({
      ok: true,
      existing: true,
      ...existing,
      txt_record_name: "openos-verify",
      txt_record_value: existing.dns_challenge,
    }), { headers: corsHeaders });
  }

  const publicKey = `pk_live_${randHex(16)}`;
  const dnsChallenge = `openos-${randHex(12)}`;

  const { data, error } = await supabase
    .from("platforms")
    .insert({
      domain,
      display_name: body.display_name,
      public_key: publicKey,
      dns_challenge: dnsChallenge,
      contact_email: body.contact_email,
      verified: false,
    })
    .select("domain, display_name, public_key, dns_challenge, verified")
    .single();

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  }

  return new Response(JSON.stringify({
    ok: true,
    existing: false,
    ...data,
    txt_record_name: "openos-verify",
    txt_record_value: data.dns_challenge,
    instructions: `Add a TXT record on ${domain}: openos-verify=${data.dns_challenge}, then call platform-verify-dns to flip verified=true.`,
  }), { headers: corsHeaders });
});
