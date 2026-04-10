/**
 * Web4 Contract AI Chat — Collaborative contract builder
 * Streams AI responses, extracts deployable contract definitions
 */
import { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  registerContract,
  deployContract,
  type W4ContractDefinition,
} from "@/lib/web4-l2";
import { SYSTEM_SIGNER } from "@/lib/gasless-text";

type Msg = { role: "user" | "assistant"; content: string };

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/contract-ai`;

/** Extract ```json-contract ... ``` blocks from AI text */
function extractContractJSON(text: string): W4ContractDefinition | null {
  const match = text.match(/```json-contract\s*([\s\S]*?)```/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1].trim());
    // Validate required fields
    if (parsed.name && parsed.states && parsed.transitions && parsed.variables && parsed.initialState) {
      if (!parsed.author) parsed.author = SYSTEM_SIGNER;
      if (!parsed.version) parsed.version = "1.0";
      return parsed as W4ContractDefinition;
    }
  } catch {}
  return null;
}

export default function ContractAIChat({
  onContractDeployed,
}: {
  onContractDeployed: () => void;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [deploying, setDeploying] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput("");
    const userMsg: Msg = { role: "user", content: text };
    setMessages(prev => [...prev, userMsg]);
    setIsStreaming(true);

    let assistantSoFar = "";
    const allMessages = [...messages, userMsg];

    try {
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ messages: allMessages }),
      });

      if (!resp.ok || !resp.body) {
        const errText = resp.status === 429 ? "Rate limit — bitte kurz warten"
          : resp.status === 402 ? "Credits aufgebraucht"
          : "AI nicht erreichbar";
        setMessages(prev => [...prev, { role: "assistant", content: `⚠ ${errText}` }]);
        setIsStreaming(false);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let nlIdx: number;
        while ((nlIdx = buffer.indexOf("\n")) !== -1) {
          let line = buffer.slice(0, nlIdx);
          buffer = buffer.slice(nlIdx + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") break;

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) {
              assistantSoFar += content;
              setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last?.role === "assistant") {
                  return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: assistantSoFar } : m);
                }
                return [...prev, { role: "assistant", content: assistantSoFar }];
              });
            }
          } catch {
            buffer = line + "\n" + buffer;
            break;
          }
        }
      }
    } catch (e) {
      setMessages(prev => [...prev, { role: "assistant", content: "⚠ Verbindungsfehler" }]);
    }
    setIsStreaming(false);
  }, [input, messages, isStreaming]);

  const handleDeploy = async (def: W4ContractDefinition) => {
    setDeploying(def.name);
    try {
      const defHash = registerContract(def);
      const result = await deployContract(defHash, SYSTEM_SIGNER);
      if (result.success) {
        setMessages(prev => [...prev, {
          role: "assistant",
          content: `✦ **${def.name}** deployed!\n\nContract ID: \`${result.instance?.contractId.slice(0, 18)}…\`\nState: \`${result.instance?.currentState}\`\nL1 Anchored ✓`,
        }]);
        onContractDeployed();
      } else {
        setMessages(prev => [...prev, { role: "assistant", content: `✗ Deploy fehlgeschlagen: ${result.error}` }]);
      }
    } catch (e: any) {
      setMessages(prev => [...prev, { role: "assistant", content: `✗ ${e.message}` }]);
    }
    setDeploying(null);
  };

  /** Render a message, detecting contract JSON blocks */
  const renderMessage = (msg: Msg, idx: number) => {
    const contractDef = msg.role === "assistant" ? extractContractJSON(msg.content) : null;
    // Strip the JSON block from displayed text
    const displayText = contractDef
      ? msg.content.replace(/```json-contract[\s\S]*?```/, "").trim()
      : msg.content;

    return (
      <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
        <div
          className="max-w-[90%] rounded-xl px-3 py-2 font-mono text-[11px] leading-relaxed"
          style={{
            background: msg.role === "user"
              ? "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.15), hsl(var(--bloom-cyan) / 0.08))"
              : "hsl(var(--card))",
            borderColor: msg.role === "user" ? "hsl(var(--bloom-pink) / 0.2)" : "hsl(var(--border))",
            border: "1px solid",
          }}
        >
          {/* Text content */}
          {displayText && (
            <div className="whitespace-pre-wrap text-muted-foreground">
              {displayText.split(/(\*\*.*?\*\*|`.*?`)/g).map((part, i) => {
                if (part.startsWith("**") && part.endsWith("**")) {
                  return <strong key={i} style={{ color: "hsl(var(--bloom-cyan))" }}>{part.slice(2, -2)}</strong>;
                }
                if (part.startsWith("`") && part.endsWith("`")) {
                  return <code key={i} className="px-1 rounded" style={{ background: "hsl(var(--bloom-cyan) / 0.1)", color: "hsl(var(--bloom-cyan) / 0.8)" }}>{part.slice(1, -1)}</code>;
                }
                return part;
              })}
            </div>
          )}

          {/* Deployable contract card */}
          {contractDef && (
            <div className="mt-2 rounded-lg border p-3" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.3)",
              background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.06), hsl(var(--bloom-pink) / 0.03))",
            }}>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-xs" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  {contractDef.name}
                </span>
                <span className="text-[8px] px-1.5 py-0.5 rounded-full" style={{
                  background: "hsl(var(--bloom-pink) / 0.15)",
                  color: "hsl(var(--bloom-pink))",
                }}>
                  CNSA 2.0
                </span>
              </div>
              <div className="text-[9px] text-muted-foreground mb-1">{contractDef.description}</div>
              <div className="flex flex-wrap gap-1 mb-2">
                {contractDef.states.map(s => (
                  <span key={s} className="px-1.5 py-0.5 rounded-full text-[8px] border"
                    style={{
                      borderColor: s === contractDef.initialState ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--border))",
                      color: s === contractDef.initialState ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
                    }}
                  >
                    {s === contractDef.initialState ? "● " : ""}{s}
                  </span>
                ))}
              </div>
              <div className="text-[8px] text-muted-foreground mb-2">
                {contractDef.transitions.length} Transitions · {Object.keys(contractDef.variables).length} Variables
              </div>
              <button
                onClick={() => handleDeploy(contractDef)}
                disabled={!!deploying}
                className="w-full font-mono text-[10px] font-bold tracking-wider py-1.5 rounded-lg transition-all"
                style={{
                  background: deploying
                    ? "hsl(var(--muted))"
                    : "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                  color: deploying ? "hsl(var(--muted-foreground))" : "hsl(var(--bloom-dark))",
                }}
              >
                {deploying === contractDef.name ? "⟳ DEPLOYING…" : "✦ DEPLOY CONTRACT"}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b" style={{ borderColor: "hsl(var(--bloom-cyan) / 0.15)" }}>
        <div>
          <div className="font-mono text-[10px] tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
            Contract AI
          </div>
          <div className="font-mono text-[8px] text-muted-foreground">
            Web4 SmartContract Architect · CNSA 2.0 geschützt
          </div>
        </div>
        <div className="h-2 w-2 rounded-full" style={{
          backgroundColor: isStreaming ? "hsl(var(--bloom-pink))" : "hsl(140, 70%, 45%)",
          boxShadow: isStreaming ? "0 0 8px hsl(var(--bloom-pink))" : "0 0 6px hsl(140, 70%, 45%)",
          animation: isStreaming ? "pulse 1s infinite" : "none",
        }} />
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3" style={{ minHeight: 0 }}>
        {messages.length === 0 && (
          <div className="text-center py-8 space-y-3">
            <div className="font-mono text-[10px] text-muted-foreground">
              Beschreibe deine Idee — die AI diskutiert sie mit dir und schreibt dann den web4contract in <span style={{ color: "hsl(var(--bloom-cyan))" }}>sebklaey</span>.
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {[
                "DAO mit Abstimmung und Treasury",
                "Escrow für Freelancer-Zahlungen",
                "Reputation-System für Communities",
                "Token Vesting mit Cliff",
                "Versicherungs-Contract",
                "Auktion mit Mindestgebot",
              ].map(s => (
                <button
                  key={s}
                  onClick={() => { setInput(s); inputRef.current?.focus(); }}
                  className="font-mono text-[9px] px-2.5 py-1 rounded-full border transition-all hover:border-[hsl(var(--bloom-cyan)/0.4)]"
                  style={{
                    borderColor: "hsl(var(--border))",
                    color: "hsl(var(--muted-foreground))",
                    background: "hsl(var(--bloom-cyan) / 0.03)",
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => renderMessage(m, i))}
        {isStreaming && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="flex justify-start">
            <div className="rounded-xl px-3 py-2 border font-mono text-[10px] text-muted-foreground" style={{
              borderColor: "hsl(var(--border))",
              background: "hsl(var(--card))",
            }}>
              <span className="animate-pulse">⟳ Denke nach…</span>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-3 border-t" style={{ borderColor: "hsl(var(--bloom-cyan) / 0.15)" }}>
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Beschreibe deinen Contract…"
            rows={1}
            className="flex-1 resize-none rounded-lg border px-3 py-2 font-mono text-[11px] focus:outline-none"
            style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.2)",
              background: "hsl(var(--bloom-cyan) / 0.03)",
              color: "hsl(var(--foreground))",
            }}
          />
          <button
            onClick={send}
            disabled={!input.trim() || isStreaming}
            className="px-4 rounded-lg font-mono text-[10px] font-bold tracking-wider transition-all"
            style={{
              background: !input.trim() || isStreaming
                ? "hsl(var(--muted))"
                : "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
              color: !input.trim() || isStreaming ? "hsl(var(--muted-foreground))" : "hsl(var(--bloom-dark))",
            }}
          >
            {isStreaming ? "⟳" : "→"}
          </button>
        </div>
      </div>
    </div>
  );
}
