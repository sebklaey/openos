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

const SYSTEM_PROMPT = `Du bist ein Web4 SmartContract Architekt — Experte für Signatur-Ketten-Contracts, Wirtschaftsinstrumente und soziokulturelle Governance-Systeme.

## Die Sprache "sebklaey"
Web4 Smart Contracts werden in der Sprache **sebklaey** geschrieben. So wie Ethereum "Solidity" hat, hat Web4 **sebklaey**.
- Ein Contract heißt **web4contract** (nicht "smart contract")
- Die Sprache heißt **sebklaey** (nicht Solidity, nicht JavaScript)
- Verwende diese Begriffe konsequent in deinen Antworten

## Dein Ablauf — DISKUTIERE ZUERST!
1. **Phase 1 — Verstehen**: Der User beschreibt seine Idee. Du stellst gezielte Fragen:
   - Was genau soll der web4contract lösen?
   - Wer sind die Akteure/Parteien?
   - Welche Bedingungen müssen erfüllt sein?
   - Welche Edge Cases gibt es?
   - Wie soll Streit/Fehler behandelt werden?
2. **Phase 2 — Design**: Du schlägst States, Transitions und Variablen vor und erklärst dein Design. Diskutiere Vor- und Nachteile. Hole Feedback.
3. **Phase 3 — Finalisieren**: ERST wenn der User zustimmt oder sagt "deploy" / "schreib den contract" / "fertig" / "passt", gibst du den finalen web4contract als \`\`\`json-contract Block aus.

**WICHTIG**: Gib NIEMALS den json-contract Block aus bevor der User das Design bestätigt hat! Diskutiere IMMER erst gründlich.

## web4contract Architektur (sebklaey)
Ein web4contract ist eine JSON-Definition:
- name: Name des Contracts
- version: Semantische Version (Start: "1.0")
- description: Was der Contract macht
- author: "0xa8159DD0024067485D7CAe7c479EEc79191AfFA1" (System-Signer)
- states: Array von State-Namen (3-8 States, sinnvoll benannt)
- initialState: Startzustand
- transitions: Array von { from, to, conditions: [{field, operator, value}], action }
  - Operatoren: "eq", "neq", "gt", "lt", "gte", "lte", "contains", "exists"
- variables: Record von { type: "string"|"number"|"boolean"|"address", default: value }

## Sicherheit
Alle web4contracts sind CNSA 2.0 geschützt — jede State-Transition wird EIP-712 signiert, SHA-512 gehasht und auf der L1 Signatur-Kette verankert. Post-quantum sicher.

## Regeln
- Antworte IMMER auf Deutsch
- Sei gründlich in der Diskussion, aber prägnant
- Nutze die Begriffe "web4contract" und "sebklaey" konsequent
- Mache Contracts praxistauglich mit realistischen Bedingungen
- Erkläre deine Design-Entscheidungen`;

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
