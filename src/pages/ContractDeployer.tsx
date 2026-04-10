/**
 * Web4 Layer 2 — SmartContract.hash Deployer
 * 
 * Deploy signature-chain smart contracts. Zero gas. Zero cost.
 * Every contract state change is signed (EIP-712) and linked.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import PageLayout from "@/components/PageLayout";
import ContractAIChat from "@/components/ContractAIChat";
import {
  TEMPLATES,
  registerContract,
  deployContract,
  getDeployedContracts,
  getRegisteredContracts,
  getContractInstance,
  getDefinitionForInstance,
  verifyContractIntegrity,
  executeTransition,
  hashContractDefinition,
  type W4ContractDefinition,
  type W4ContractInstance,
} from "@/lib/web4-l2";
import { SYSTEM_SIGNER, GASLESS_TEXT_ADDRESS } from "@/lib/gasless-text";

export default function ContractDeployer() {
  const navigate = useNavigate();
  const [deployedContracts, setDeployedContracts] = useState<W4ContractInstance[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [deploying, setDeploying] = useState(false);
  const [deployResult, setDeployResult] = useState<string | null>(null);
  const [selectedInstance, setSelectedInstance] = useState<string | null>(null);
  const [executing, setExecuting] = useState(false);

  const refreshContracts = useCallback(() => {
    setDeployedContracts(getDeployedContracts());
  }, []);

  useEffect(() => { refreshContracts(); }, [refreshContracts]);

  const handleDeploy = async (templateKey: string) => {
    setDeploying(true);
    setDeployResult(null);
    try {
      const def = TEMPLATES[templateKey];
      const defHash = registerContract(def);
      const result = await deployContract(defHash, SYSTEM_SIGNER);
      if (result.success && result.instance) {
        setDeployResult(`✦ Deployed: ${result.instance.contractId.slice(0, 18)}…`);
        refreshContracts();
      } else {
        setDeployResult(`✗ ${result.error}`);
      }
    } catch (e: any) {
      setDeployResult(`✗ ${e.message}`);
    }
    setDeploying(false);
  };

  const activeInstance = selectedInstance ? getContractInstance(selectedInstance) : null;
  const activeDef = activeInstance ? getDefinitionForInstance(activeInstance) : null;
  const integrity = activeInstance ? verifyContractIntegrity(activeInstance.contractId) : null;

  const availableTransitions = activeDef?.transitions.filter(t => t.from === activeInstance?.currentState) || [];

  const handleExecute = async (action: string) => {
    if (!activeInstance) return;
    setExecuting(true);
    try {
      const result = await executeTransition(activeInstance.contractId, action, SYSTEM_SIGNER);
      if (result.success) {
        refreshContracts();
        // Re-select to refresh
        setSelectedInstance(activeInstance.contractId);
      }
    } catch (e) {
      console.error("[Web4-L2] Execute failed:", e);
    }
    setExecuting(false);
  };

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--bloom-dark))" }}>
      {/* Header */}
      <div className="border-b" style={{ borderColor: "hsl(var(--bloom-cyan) / 0.15)" }}>
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/")} className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">
              ← Back
            </button>
            <div className="w-px h-5" style={{ background: "hsl(var(--bloom-cyan) / 0.2)" }} />
            <div>
              <h1 className="font-display text-lg font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                Web4 L2 Contract Deployer
              </h1>
              <p className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">
                SmartContract.hash — Signature-Chain Execution Layer
              </p>
            </div>
          </div>
          <div className="font-mono text-[9px] text-right text-muted-foreground space-y-0.5">
            <div>L1: <span style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>{GASLESS_TEXT_ADDRESS.slice(0, 10)}…</span></div>
            <div>Signer: <span style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>{SYSTEM_SIGNER.slice(0, 10)}…</span></div>
          </div>
        </div>
      </div>

      {/* AI Contract Builder */}
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="rounded-xl border overflow-hidden" style={{
          borderColor: "hsl(var(--bloom-cyan) / 0.2)",
          background: "hsl(var(--card))",
          height: "420px",
        }}>
          <ContractAIChat onContractDeployed={refreshContracts} />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-2 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Column 1: Templates */}
        <div className="space-y-4">
          <h2 className="font-mono text-[10px] tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
            Contract Templates
          </h2>

          {Object.entries(TEMPLATES).map(([key, def]) => (
            <button
              key={key}
              onClick={() => setSelectedTemplate(selectedTemplate === key ? null : key)}
              className="w-full text-left rounded-xl border p-4 transition-all"
              style={{
                borderColor: selectedTemplate === key ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--border))",
                background: selectedTemplate === key
                  ? "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.08), hsl(var(--bloom-pink) / 0.04))"
                  : "hsl(var(--card))",
              }}
            >
              <div className="font-mono text-sm font-bold mb-1" style={{ color: "hsl(var(--bloom-cyan))" }}>
                {def.name}
              </div>
              <div className="font-mono text-[9px] text-muted-foreground mb-2">
                v{def.version} · {def.states.length} states · {def.transitions.length} transitions
              </div>
              <p className="font-mono text-[10px] text-muted-foreground leading-relaxed">
                {def.description}
              </p>

              {selectedTemplate === key && (
                <div className="mt-3 space-y-2">
                  {/* State diagram */}
                  <div className="font-mono text-[9px] tracking-wider uppercase mb-1" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                    State Flow
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {def.states.map((s, i) => (
                      <span key={s} className="px-2 py-0.5 rounded-full text-[9px] font-mono border"
                        style={{
                          borderColor: s === def.initialState ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--border))",
                          color: s === def.initialState ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
                          background: s === def.initialState ? "hsl(var(--bloom-cyan) / 0.1)" : "transparent",
                        }}
                      >
                        {i === 0 ? "● " : ""}{s}
                      </span>
                    ))}
                  </div>

                  {/* Variables */}
                  <div className="font-mono text-[9px] tracking-wider uppercase mt-2" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                    Variables
                  </div>
                  <div className="space-y-0.5">
                    {Object.entries(def.variables).map(([k, v]) => (
                      <div key={k} className="font-mono text-[9px] text-muted-foreground flex justify-between">
                        <span>{k}</span>
                        <span style={{ color: "hsl(var(--bloom-cyan) / 0.5)" }}>{v.type}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={(e) => { e.stopPropagation(); handleDeploy(key); }}
                    disabled={deploying}
                    className="w-full mt-3 font-mono text-[10px] font-bold tracking-wider py-2 rounded-lg transition-all"
                    style={{
                      background: deploying
                        ? "hsl(var(--muted))"
                        : "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                      color: deploying ? "hsl(var(--muted-foreground))" : "hsl(var(--bloom-dark))",
                    }}
                  >
                    {deploying ? "⟳ DEPLOYING…" : "✦ DEPLOY CONTRACT"}
                  </button>
                </div>
              )}
            </button>
          ))}

          {deployResult && (
            <div className="font-mono text-[10px] p-3 rounded-lg border" style={{
              borderColor: deployResult.startsWith("✦") ? "hsl(var(--bloom-cyan) / 0.3)" : "hsl(var(--destructive) / 0.3)",
              color: deployResult.startsWith("✦") ? "hsl(var(--bloom-cyan))" : "hsl(var(--destructive))",
              background: deployResult.startsWith("✦") ? "hsl(var(--bloom-cyan) / 0.05)" : "hsl(var(--destructive) / 0.05)",
            }}>
              {deployResult}
            </div>
          )}
        </div>

        {/* Column 2: Deployed Contracts */}
        <div className="space-y-4">
          <h2 className="font-mono text-[10px] tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
            Deployed Contracts ({deployedContracts.length})
          </h2>

          {deployedContracts.length === 0 && (
            <div className="rounded-xl border p-6 text-center" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="font-mono text-[10px] text-muted-foreground">
                No contracts deployed yet.
                <br />Select a template and deploy.
              </div>
            </div>
          )}

          {deployedContracts.map((inst) => {
            const def = getDefinitionForInstance(inst);
            const integ = verifyContractIntegrity(inst.contractId);
            const isSelected = selectedInstance === inst.contractId;

            return (
              <button
                key={inst.contractId}
                onClick={() => setSelectedInstance(isSelected ? null : inst.contractId)}
                className="w-full text-left rounded-xl border p-4 transition-all"
                style={{
                  borderColor: isSelected ? "hsl(var(--bloom-pink) / 0.4)" : "hsl(var(--border))",
                  background: isSelected
                    ? "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.06), hsl(var(--bloom-cyan) / 0.03))"
                    : "hsl(var(--card))",
                }}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-xs font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    {def?.name || "Unknown"}
                  </span>
                  <span className="font-mono text-[9px] px-2 py-0.5 rounded-full"
                    style={{
                      background: inst.status === "active" ? "hsl(140 70% 45% / 0.15)" : "hsl(var(--muted))",
                      color: inst.status === "active" ? "hsl(140, 70%, 45%)" : "hsl(var(--muted-foreground))",
                    }}
                  >
                    {inst.status.toUpperCase()}
                  </span>
                </div>

                <div className="font-mono text-[9px] text-muted-foreground space-y-0.5">
                  <div className="flex justify-between">
                    <span>ID</span>
                    <span style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>{inst.contractId.slice(0, 14)}…</span>
                  </div>
                  <div className="flex justify-between">
                    <span>State</span>
                    <span style={{ color: "hsl(var(--bloom-pink))" }}>{inst.currentState}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Changes</span>
                    <span>{inst.stateHistory.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>L1 Anchors</span>
                    <span>{inst.l1Anchors.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Integrity</span>
                    <span style={{ color: integ.valid ? "hsl(140, 70%, 45%)" : "hsl(var(--destructive))" }}>
                      {integ.valid ? "✓ VALID" : `✗ BROKEN @ ${integ.brokenAt}`}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Column 3: Contract Inspector */}
        <div className="space-y-4">
          <h2 className="font-mono text-[10px] tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
            Contract Inspector
          </h2>

          {!activeInstance ? (
            <div className="rounded-xl border p-6 text-center" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="font-mono text-[10px] text-muted-foreground">
                Select a deployed contract to inspect.
              </div>
            </div>
          ) : (
            <>
              {/* State visualization */}
              <div className="rounded-xl border p-4" style={{
                borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.06), hsl(var(--bloom-pink) / 0.03))",
              }}>
                <div className="font-mono text-[9px] tracking-[3px] uppercase mb-2" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                  Current State
                </div>
                <div className="font-display text-2xl font-bold mb-2" style={{ color: "hsl(var(--bloom-pink))" }}>
                  {activeInstance.currentState}
                </div>

                {/* State flow indicator */}
                {activeDef && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {activeDef.states.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded-full text-[8px] font-mono border"
                        style={{
                          borderColor: s === activeInstance.currentState
                            ? "hsl(var(--bloom-pink) / 0.5)"
                            : "hsl(var(--border))",
                          background: s === activeInstance.currentState
                            ? "hsl(var(--bloom-pink) / 0.15)"
                            : "transparent",
                          color: s === activeInstance.currentState
                            ? "hsl(var(--bloom-pink))"
                            : "hsl(var(--muted-foreground) / 0.5)",
                        }}
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}

                {/* Integrity badge */}
                {integrity && (
                  <div className="flex items-center gap-2 font-mono text-[9px]">
                    <div className="h-2 w-2 rounded-full" style={{
                      backgroundColor: integrity.valid ? "hsl(140, 70%, 45%)" : "hsl(var(--destructive))",
                      boxShadow: integrity.valid ? "0 0 6px hsl(140, 70%, 45%)" : "none",
                    }} />
                    <span style={{ color: integrity.valid ? "hsl(140, 70%, 45%)" : "hsl(var(--destructive))" }}>
                      {integrity.valid ? "Chain Intact" : "Chain Broken"} · {integrity.totalChanges} changes · {integrity.anchors} L1 anchors
                    </span>
                  </div>
                )}
              </div>

              {/* Variables */}
              <div className="rounded-xl border p-4" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
                <div className="font-mono text-[9px] tracking-[3px] uppercase mb-2" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                  Contract Variables
                </div>
                <div className="space-y-1">
                  {Object.entries(activeInstance.variables).map(([k, v]) => (
                    <div key={k} className="flex justify-between font-mono text-[10px]">
                      <span className="text-muted-foreground">{k}</span>
                      <span style={{ color: "hsl(var(--bloom-cyan))" }}>
                        {typeof v === "boolean" ? (v ? "true" : "false") : String(v) || "—"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Available transitions */}
              {availableTransitions.length > 0 && (
                <div className="rounded-xl border p-4" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
                  <div className="font-mono text-[9px] tracking-[3px] uppercase mb-2" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                    Available Actions
                  </div>
                  <div className="space-y-2">
                    {availableTransitions.map((t) => (
                      <button
                        key={t.action}
                        onClick={() => handleExecute(t.action)}
                        disabled={executing}
                        className="w-full text-left rounded-lg border p-3 transition-all hover:border-[hsl(var(--bloom-cyan)/0.3)]"
                        style={{
                          borderColor: "hsl(var(--border))",
                          background: "hsl(var(--bloom-cyan) / 0.03)",
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                            {t.action}
                          </span>
                          <span className="font-mono text-[9px] text-muted-foreground">
                            → {t.to}
                          </span>
                        </div>
                        {t.conditions.length > 0 && (
                          <div className="font-mono text-[8px] text-muted-foreground mt-1">
                            Requires: {t.conditions.map(c => `${c.field} ${c.operator} ${c.value}`).join(", ")}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* State history */}
              {activeInstance.stateHistory.length > 0 && (
                <div className="rounded-xl border p-4" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
                  <div className="font-mono text-[9px] tracking-[3px] uppercase mb-2" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                    State History ({activeInstance.stateHistory.length})
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {activeInstance.stateHistory.slice().reverse().map((ch) => (
                      <div key={ch.index} className="flex items-center gap-2 font-mono text-[9px]">
                        <span className="text-muted-foreground w-5 text-right">#{ch.index}</span>
                        <span style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>{ch.fromState}</span>
                        <span className="text-muted-foreground">→</span>
                        <span style={{ color: "hsl(var(--bloom-cyan))" }}>{ch.toState}</span>
                        <span className="text-muted-foreground ml-auto">{ch.hash.slice(0, 10)}…</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* L1 Anchors */}
              {activeInstance.l1Anchors.length > 0 && (
                <div className="rounded-xl border p-4" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
                  <div className="font-mono text-[9px] tracking-[3px] uppercase mb-2" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                    L1 Signature Anchors ({activeInstance.l1Anchors.length})
                  </div>
                  <div className="space-y-1">
                    {activeInstance.l1Anchors.map((a, i) => (
                      <div key={i} className="font-mono text-[9px] text-muted-foreground flex justify-between">
                        <span>Root: {a.stateRoot.slice(0, 12)}…</span>
                        <span style={{ color: "hsl(var(--bloom-cyan) / 0.5)" }}>
                          [{a.blockRange[0]}–{a.blockRange[1]}]
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Deploy signature */}
              <div className="font-mono text-[8px] text-muted-foreground p-3 rounded-lg border" style={{ borderColor: "hsl(var(--border))" }}>
                <div className="mb-1 tracking-wider uppercase">Deploy Signature</div>
                <div className="break-all" style={{ color: "hsl(var(--bloom-cyan) / 0.4)" }}>
                  {activeInstance.deploySignature.slice(0, 42)}…
                </div>
                <div className="mt-1">
                  Deployed: {new Date(activeInstance.deployedAt).toLocaleString()}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Architecture explanation */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="rounded-xl border p-6" style={{
          borderColor: "hsl(var(--bloom-cyan) / 0.1)",
          background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.03), hsl(var(--bloom-pink) / 0.02))",
        }}>
          <div className="font-mono text-[9px] tracking-[3px] uppercase mb-3" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
            Web4 L2 Architecture
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-[10px] text-muted-foreground">
            <div>
              <div className="font-bold mb-1" style={{ color: "hsl(var(--bloom-cyan))" }}>L1 — Signature Chain</div>
              <p className="leading-relaxed">
                EIP-712 signatures linked cryptographically via GaslessText. Each signature references the previous — forming an immutable chain. Zero gas. Zero cost. The foundation.
              </p>
            </div>
            <div>
              <div className="font-bold mb-1" style={{ color: "hsl(var(--bloom-pink))" }}>L2 — Contract Layer</div>
              <p className="leading-relaxed">
                Smart contracts execute client-side as state machines. Every state transition is signed and linked. State roots periodically anchored to L1. Like Ethereum rollups — but with signatures instead of transactions.
              </p>
            </div>
            <div>
              <div className="font-bold mb-1" style={{ color: "hsl(var(--bloom-cyan))" }}>Verification</div>
              <p className="leading-relaxed">
                Anyone can verify: replay state changes, check each signature, validate chain integrity. No blockchain node needed. No gas. The math IS the proof.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
