// EDNA Stripe checkout — hosted on the Lovable-managed Supabase project.
// Creates Stripe Checkout sessions (credits / annual licenses) using the
// Stripe secret that Lovable stores as the STRIPE_SECRET_KEY secret.
// Payment fulfillment: the Stripe webhook (registered in the Stripe
// dashboard) posts checkout.session.completed to the EDNA ledger endpoint,
// which appends the purchase to the account's SHA-384 credit hash-chain.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Mirrors deploy/edna-billing.js PRICING — keep in sync.
const PRICING = {
  currency: "EUR",
  credit: { priceCents: 1, minQuantity: 100, label: "Usage Credit" },
  licenses: {
    pro:      { name: "Professional",      priceCents: 990000,
                scope: "1 production product, MCP/API/SDK usage included (fair use), attribution seal" },
    business: { name: "Business",          priceCents: 2990000,
                scope: "Up to 5 products / 1M MAU, usage included, priority support, roadmap vote" },
    resale:   { name: "Enterprise Resale", priceCents: 9900000,
                scope: "Sublicense EDNA in your own products, unlimited end customers, resale rights, SLA, dedicated support" },
  },
} as const;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function sha384Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-384", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return Response.json({ error: "POST required" }, { status: 405, headers: cors });

  const secret = Deno.env.get("STRIPE_SECRET_KEY");
  if (!secret) return Response.json({ error: "stripe not configured" }, { status: 503, headers: cors });

  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }

  const accountKey = String(body.accountKey || "");
  if (!/^edna[12]_[0-9a-f]{32}$/.test(accountKey)) {
    return Response.json({ error: "valid accountKey (edna2_…) required" }, { status: 400, headers: cors });
  }
  if (accountKey.startsWith("edna1_")) {
    return Response.json({ error: "Free-Beta keys (edna1_…) were revoked at the v1.4.1-main.1 go-live — create a production account and purchase credits or a license at https://openos.space/", code: "beta_key_revoked" }, { status: 403, headers: cors });
  }
  // Same derivation as the EDNA ledger worker (cloudflare-worker.js
  // accountIdFromKey) — the Stripe webhook grants credits to THIS id.
  const accountId = (await sha384Hex("edna-account-id-v1|" + accountKey)).slice(0, 32);

  const origin = req.headers.get("origin") || "https://openos.space";

  let kind: string;
  let params: URLSearchParams;
  if (body.kind === "license") {
    const tier = (PRICING.licenses as any)[body.tier];
    if (!tier) return Response.json({ error: "unknown tier — one of: pro, business, resale" }, { status: 400, headers: cors });
    kind = "license";
    params = new URLSearchParams({
      mode: "subscription",
      ui_mode: "hosted_page",
      payment_method_collection: "always",
      "payment_method_types[0]": "card",
      "line_items[0][price_data][currency]": PRICING.currency,
      "line_items[0][price_data][unit_amount]": String(tier.priceCents),
      "line_items[0][price_data][recurring][interval]": "year",
      "line_items[0][price_data][product_data][name]": "EDNA Annual License — " + tier.name,
      "line_items[0][price_data][product_data][description]": tier.scope + " · 365 days · " + PRICING.currency,
      "line_items[0][quantity]": "1",
      success_url: origin + "/app?checkout=success&kind=license",
      cancel_url: origin + "/app?checkout=cancelled",
      client_reference_id: accountId,
      "metadata[kind]": "license",
      "metadata[accountId]": accountId,
      "metadata[quantity]": "1",
      "metadata[tier]": String(body.tier),
    });
  } else {
    const quantity = Math.max(PRICING.credit.minQuantity, Math.min(1000000, Number(body.quantity) || PRICING.credit.minQuantity));
    kind = "credits";
    params = new URLSearchParams({
      mode: "payment",
      ui_mode: "hosted_page",
      submit_type: "auto",
      billing_address_collection: "auto",
      "payment_method_types[0]": "card",
      "line_items[0][price_data][currency]": PRICING.currency,
      "line_items[0][price_data][unit_amount]": String(PRICING.credit.priceCents),
      "line_items[0][price_data][product_data][name]": PRICING.credit.label + " — EDNA usage",
      "line_items[0][price_data][product_data][description]": "1 credit = 1 MCP tool call / API usage · valid until spent · " + PRICING.currency,
      "line_items[0][quantity]": String(quantity),
      success_url: origin + "/app?checkout=success&kind=credits",
      cancel_url: origin + "/app?checkout=cancelled",
      client_reference_id: accountId,
      "metadata[kind]": "credits",
      "metadata[accountId]": accountId,
      "metadata[quantity]": String(quantity),
    });
  }

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return Response.json({ error: (data as any).error?.message || `stripe HTTP ${res.status}` }, { status: 502, headers: cors });
  return Response.json({ url: (data as any).url, id: (data as any).id, kind, accountId }, { headers: cors });
});
