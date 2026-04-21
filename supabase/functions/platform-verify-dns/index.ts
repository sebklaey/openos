/**
 * platform-verify-dns — Looks up the TXT record on the platform's domain and
 * flips verified=true if the openos-verify challenge matches.
 *
 * Uses Cloudflare DNS-over-HTTPS (no extra credentials needed).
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
  domain: z.string().min(3).max(253),
});

async function lookupTxt(domain: string): Promise<string[]> {
  const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=TXT`;
  const res = await fetch(url, { headers: { accept: "application/dns-json" } });
  if (!res.ok) throw new Error(`dns lookup failed: ${res.status}`);
  const json = await res.json();
  const answers = (json.Answer || []) as Array<{ type: number; data: string }>;
  return answers
    .filter((a) => a.type === 16)
    .map((a) => a.data.replace(/^"|"$/g, "").replace(/""/g, ""));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), { status: 405, headers: corsHeaders });
  }

  let body;
  try {
    body = BodySchema.parse(await req.json());
  } catch {
    return new Response(JSON.stringify({ error: "invalid body" }), { status: 400, headers: corsHeaders });
  }

  const domain = body.domain.toLowerCase();

  const { data: platform } = await supabase
    .from("platforms")
    .select("id, dns_challenge, verified")
    .eq("domain", domain)
    .maybeSingle();

  if (!platform) {
    return new Response(JSON.stringify({ error: "platform not registered" }), { status: 404, headers: corsHeaders });
  }

  const expected = `openos-verify=${platform.dns_challenge}`;
  let txtRecords: string[] = [];
  try {
    txtRecords = await lookupTxt(domain);
  } catch (e: any) {
    return new Response(JSON.stringify({ error: "dns lookup failed", detail: String(e?.message || e) }), {
      status: 502, headers: corsHeaders,
    });
  }

  const found = txtRecords.some((r) => r.trim() === expected);

  if (!found) {
    return new Response(JSON.stringify({
      ok: false,
      verified: false,
      expected,
      found_records: txtRecords,
      hint: `Add a TXT record on ${domain} containing exactly: ${expected}`,
    }), { headers: corsHeaders });
  }

  await supabase
    .from("platforms")
    .update({ verified: true, verified_at: new Date().toISOString() })
    .eq("id", platform.id);

  return new Response(JSON.stringify({
    ok: true,
    verified: true,
    domain,
    message: "Domain verified. Heartbeats will now be counted.",
  }), { headers: corsHeaders });
});
