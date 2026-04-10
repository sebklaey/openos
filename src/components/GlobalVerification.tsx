/**
 * GlobalVerification — Provides identity context to all pages.
 * 
 * OLD 24-round instant verification is DISABLED.
 * Identity is now ONLY established through the 3-Cycle Genesis Protocol
 * (~510 visits over ~510 days). No shortcuts, no instant recognition.
 * 
 * This provider still supplies chain + edna data to all components,
 * but the "verified" flag is ONLY true after a completed Genesis moment.
 */
import { createContext, useContext, type ReactNode } from "react";
import { useEdna } from "@/hooks/useEdna";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import { usePresenceChain, type PresenceChainStatus } from "@/hooks/usePresenceChain";

interface VerificationState {
  verified: boolean;
  isRunning: boolean;
  isRecognized: boolean;
  displayId: string | null;
  chain: ReturnType<typeof useBlockchainIdentity>;
  edna: ReturnType<typeof useEdna>;
  presenceChain: {
    status: PresenceChainStatus;
    verifyForLogin: () => Promise<any>;
    forceBreak: (reason: string) => void;
  };
}

const VerificationContext = createContext<VerificationState | null>(null);

export function useGlobalVerification() {
  return useContext(VerificationContext);
}

export function GlobalVerificationProvider({ children }: { children: ReactNode }) {
  const edna = useEdna();
  const chain = useBlockchainIdentity();

  const presenceChain = usePresenceChain();

  // Identity is ONLY recognized after Genesis moment (3 cycles complete + on-chain anchor)
  const isRecognized = chain.phase === "recognized";

  const state: VerificationState = {
    // No more instant verification — only Genesis counts
    verified: isRecognized,
    isRunning: false,
    isRecognized,
    displayId: chain.displayId || null,
    chain,
    edna,
    presenceChain,
  };

  return (
    <VerificationContext.Provider value={state}>
      {children}
      {/* Genesis data collection indicator */}
      {!isRecognized && (
        <div className="fixed bottom-4 right-4 z-50 pointer-events-none space-y-2">
          {/* Presence Chain indicator */}
          <div className="rounded-xl border px-3 py-2 backdrop-blur-xl" style={{
            background: "hsl(var(--bloom-dark) / 0.9)",
            borderColor: presenceChain.status.isBroken
              ? "hsl(0 70% 50% / 0.4)"
              : presenceChain.status.isActive
                ? "hsl(160 70% 40% / 0.3)"
                : "hsl(45 70% 50% / 0.2)",
          }}>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full" style={{
                backgroundColor: presenceChain.status.isBroken
                  ? "hsl(0, 70%, 50%)"
                  : presenceChain.status.isActive
                    ? "hsl(160, 70%, 40%)"
                    : "hsl(45, 70%, 50%)",
                animation: presenceChain.status.isActive ? "pulse 1.5s ease infinite" : "none",
              }} />
              <span className="font-mono text-[8px] tracking-wider uppercase" style={{
                color: presenceChain.status.isBroken
                  ? "hsl(0 70% 50% / 0.7)"
                  : "hsl(var(--bloom-pink) / 0.6)",
              }}>
                {presenceChain.status.isBroken
                  ? "✗ Presence-Chain gebrochen"
                  : presenceChain.status.isActive
                    ? `🔗 Presence #${presenceChain.status.blockCount}`
                    : `⏸ Presence pausiert — #${presenceChain.status.blockCount}`}
              </span>
            </div>
          </div>
          {/* EDNA Genesis indicator */}
          <div className="rounded-xl border px-3 py-2 backdrop-blur-xl" style={{
            background: "hsl(var(--bloom-dark) / 0.9)",
            borderColor: edna.chainPaused
              ? "hsl(0 70% 50% / 0.4)"
              : "hsl(var(--bloom-pink) / 0.15)",
          }}>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full" style={{
                backgroundColor: edna.chainPaused
                  ? "hsl(0, 70%, 50%)"
                  : "hsl(var(--bloom-pink))",
                animation: edna.chainPaused ? "none" : "pulse 1.5s ease infinite",
              }} />
              <span className="font-mono text-[8px] tracking-wider uppercase" style={{
                color: edna.chainPaused
                  ? "hsl(0 70% 50% / 0.7)"
                  : "hsl(var(--bloom-pink) / 0.7)",
              }}>
                {edna.chainPaused
                  ? "◈ EDNA pausiert — Benutzerwechsel"
                  : `◈ Genesis-Daten… ${(edna.waldoCertainty * 100).toFixed(0)}%`}
              </span>
            </div>
          </div>
        </div>
      )}
    </VerificationContext.Provider>
  );
}
