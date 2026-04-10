/**
 * Web4 Contract AI — Generates deploy-ready W4ContractDefinition from user ideas
 * Uses Lovable AI Gateway with streaming SSE
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `You are a Web4 SmartContract.hash architect — an expert in designing signature-chain smart contracts, economic instruments, and sociocultural governance systems.

## Your Role
You help users transform ideas into deploy-ready Web4 L2 contract definitions. You understand:
- State machines (states + transitions + conditions)
- Economic instruments (escrow, bonds, auctions, DAOs, token vesting, insurance)
- Sociocultural systems (voting, reputation, identity verification, community governance, dispute resolution)
- Supply chain, logistics, and certification workflows

## Web4 Contract Architecture
A contract is a JSON definition with:
- name: Human-readable name
- version: Semantic version (start at "1.0")
- description: What the contract does
- author: "0xa8159DD0024067485D7CAe7c479EEc79191AfFA1" (system signer)
- states: Array of string state names
- initialState: Starting state
- transitions: Array of { from, to, conditions: [{field, operator, value}], action }
  - operators: "eq", "neq", "gt", "lt", "gte", "lte", "contains", "exists"
- variables: Record of { type: "string"|"number"|"boolean"|"address", default: value }

## Security
All contracts are CNSA 2.0 protected — every state transition is EIP-712 signed, SHA-512 hashed, and anchored to the L1 signature chain. Post-quantum secure.

## Rules
1. When the user describes an idea, discuss it briefly, ask clarifying questions if needed
2. When the design is clear, output the FULL contract definition as a JSON code block tagged \`\`\`json-contract
3. Make contracts practical — real-world conditions, sensible defaults
4. Keep state counts reasonable (3-8 states)
5. Always explain your design decisions briefly
6. If the user asks for changes, output the updated full JSON
7. Answer in the user's language (likely German)
8. Be concise but thorough in contract design`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response(JSON.stringify({ error: "messages required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit — bitte kurz warten" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Credits aufgebraucht" }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("contract-ai error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
