/**
 * GlobalVerification — Provides identity context to all pages.
 * 
 * Bridges System 1 (EDNA) and System 2 (Presence Chain):
 * - System 1 detects & recognizes the human
 * - System 2 signs & chains those proofs cryptographically
 * - Master Login requires BOTH systems at Genesis Moment C
 * - Auto-login: Chladni flower matching verifies device-bound identity
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useEdna } from "@/hooks/useEdna";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import { usePresenceChain, type PresenceChainStatus, type MasterLoginResult } from "@/hooks/usePresenceChain";
import { getDeviceGenesisLock, setDeviceGenesisLock } from "@/lib/hardware-dna";

/** Tiered observation seconds based on trust level */
const OBSERVATION_TIER = {
  RETURNING_USER: 5,    // Known device + stored EDNA name + match ≥99.5%
  KNOWN_DEVICE: 15,     // Known device (genesis lock) but no EDNA name yet
  NEW_DEVICE: 45,       // No genesis lock — full observation required
} as const;

function getObservationTier(): { seconds: number; tier: string } {
  const lock = getDeviceGenesisLock();
  if (!lock) return { seconds: OBSERVATION_TIER.NEW_DEVICE, tier: "new-device" };
  if (lock.ednaName) return { seconds: OBSERVATION_TIER.RETURNING_USER, tier: "returning-user" };
  return { seconds: OBSERVATION_TIER.KNOWN_DEVICE, tier: "known-device" };
}


interface VerificationState {
  verified: boolean;
  isRunning: boolean;
  isRecognized: boolean;
  displayId: string | null;
  chain: ReturnType<typeof useBlockchainIdentity>;
  edna: ReturnType<typeof useEdna>;
  presenceChain: {
    status: PresenceChainStatus;
    masterLogin: () => Promise<MasterLoginResult>;
    verifyForLogin: () => Promise<MasterLoginResult>;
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
  const autoVerifiedRef = useRef(false);
  const mountTimeRef = useRef(Date.now());
  const [observationReady, setObservationReady] = useState(false);

  const bindEdnaNameToGenesisLock = () => {
    const lock = getDeviceGenesisLock();
    if (!lock || lock.ednaName || edna.identityState !== "recognized" || !edna.userName || edna.matchScore < 0.995) {
      return;
    }

    setDeviceGenesisLock(
      lock.humanId,
      lock.deviceHash,
      lock.canonicalHash,
      lock.legacyHashes || [],
      edna.userName,
    );
  };

  // ── OBSERVATION TIMER: Tiered based on trust level ──
  useEffect(() => {
    const { seconds, tier } = getObservationTier();
    console.log(`[AutoLogin] ⏱ Observation tier: ${tier} → ${seconds}s required`);
    const timer = setTimeout(() => {
      setObservationReady(true);
      console.log(`[AutoLogin] ⏱ ${seconds}s observation complete (${tier}) — auto-login now eligible`);
    }, seconds * 1000);
    return () => clearTimeout(timer);
  }, []);

  // ── BRIDGE: System 1 (EDNA) → System 2 (Presence Chain) ──
  useEffect(() => {
    if (!edna.ready || !edna.proof) return;
    presenceChain.feedFromSystem1({
      signals: (edna.proof.signals as unknown as Record<string, number>) || {},
      events: edna.proof.events || 0,
      elapsed: edna.proof.elapsed || 0,
      waldoCertainty: edna.waldoCertainty,
      waldoPaused: edna.chainPaused,
      matchScore: edna.matchScore,
    });
  }, [edna.proof, edna.waldoCertainty, edna.chainPaused, edna.matchScore]);

  // ── SEARCH MODE: Activate fast 100ms polling when chain is broken ──
  useEffect(() => {
    if (presenceChain.status.isBroken && !edna.searchMode) {
      edna.setSearchMode(true);
    } else if (!presenceChain.status.isBroken && edna.searchMode) {
      edna.setSearchMode(false);
    }
  }, [presenceChain.status.isBroken, edna.searchMode]);

  // ── AUTO-LOGIN via Chladni Flower Matching ──
  // When device has identity (verification-required) and Chladni flowers match,
  // auto-confirm verification → user is logged in without manual action.
  useEffect(() => {
    if (autoVerifiedRef.current) return;
    if (chain.phase !== "verification-required") return;

    const match = edna.chladniMatch;
    const lock = getDeviceGenesisLock();
    const hasHighConfidenceEdna = edna.identityState === "recognized" && edna.matchScore >= 0.995;
    const hasExactLockedEdnaMatch = !!lock?.ednaName && hasHighConfidenceEdna && edna.userName === lock.ednaName;
    const canBindInitialEdna = !!lock && !lock.ednaName && hasHighConfidenceEdna;

    if (!match) return;
    if (!chain.identityHash || match.identityHash !== chain.identityHash) return;
    if (!hasExactLockedEdnaMatch && !canBindInitialEdna) return;

    // Need ≥5 matched flowers with ≥92% confidence AND observation time passed
    if (!observationReady) return;
    if (match.matched && match.matchedFlowers >= 5 && match.confidence >= 0.92) {
      console.log(
        `[AutoLogin] 🌸 Chladni auto-verify: ${match.matchedFlowers} flowers matched, ` +
        `${(match.confidence * 100).toFixed(1)}% confidence → AUTO LOGIN`
      );
      bindEdnaNameToGenesisLock();
      autoVerifiedRef.current = true;
      chain.confirmVerification();
    }
  }, [chain.phase, chain.identityHash, edna.chladniMatch, observationReady, edna.identityState, edna.userName, edna.matchScore]);

  // ── FAST AUTO-LOGIN: If EDNA recognizes the user (behavioral match ≥99.5%) ──
  useEffect(() => {
    if (autoVerifiedRef.current) return;
    if (!observationReady) return;

    const lock = getDeviceGenesisLock();
    const hasHighConfidenceEdna = edna.identityState === "recognized" && edna.matchScore >= 0.995;
    const hasExactLockedEdnaMatch = !!lock?.ednaName && hasHighConfidenceEdna && edna.userName === lock.ednaName;
    const canBindInitialEdna = !!lock && !lock.ednaName && hasHighConfidenceEdna;

    // Case 1: verification-required + EDNA recognized → confirm directly (no Chladni needed)
    if (chain.phase === "verification-required" && (hasExactLockedEdnaMatch || canBindInitialEdna)) {
      console.log(
        `[AutoLogin] ◈ EDNA fast-verify at ${(edna.matchScore * 100).toFixed(1)}% → AUTO LOGIN (skip Chladni)`
      );
      bindEdnaNameToGenesisLock();
      autoVerifiedRef.current = true;
      chain.confirmVerification();
      return;
    }

    // Case 1b: SAFETY NET — verification-required + EDNA recognized at ≥99.5% 
    // but ednaName doesn't match (e.g. name changed or mismatch) → still login
    // The behavioral match IS the identity proof, ednaName is just a label.
    if (chain.phase === "verification-required" && hasHighConfidenceEdna && lock) {
      console.log(
        `[AutoLogin] ◈ EDNA safety-net at ${(edna.matchScore * 100).toFixed(1)}% → AUTO LOGIN (ednaName mismatch bypassed)`
      );
      bindEdnaNameToGenesisLock();
      autoVerifiedRef.current = true;
      chain.confirmVerification();
      return;
    }

    // Case 2: unrecognized + exact EDNA match → restore from genesis lock
    if (chain.phase === "unrecognized" && hasExactLockedEdnaMatch) {
      if (lock) {
        console.log(
          `[AutoLogin] ◈ EDNA recognized at ${(edna.matchScore * 100).toFixed(1)}% — restoring from genesis lock`
        );
        autoVerifiedRef.current = true;
        window.location.reload();
      }
    }
  }, [chain.phase, edna.identityState, edna.matchScore, edna.userName, observationReady]);

  // Reset auto-verify flag when chain phase changes away from recognized
  useEffect(() => {
    if (chain.phase !== "recognized" && chain.phase !== "verification-required") {
      autoVerifiedRef.current = false;
    }
  }, [chain.phase]);

  const isRecognized = chain.phase === "recognized";

  const state: VerificationState = {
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
      {!isRecognized && (
        <div className="fixed bottom-4 right-4 z-50 pointer-events-none space-y-2">
          {/* System 2: Presence Chain */}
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
                    ? "hsl(140, 70%, 45%)"
                    : "hsl(45, 70%, 50%)",
                animation: presenceChain.status.isActive ? "pulse 1.5s ease infinite" : "none",
              }} />
              <span className="font-mono text-[8px] tracking-wider uppercase" style={{
                color: presenceChain.status.isBroken
                  ? "hsl(0 70% 50% / 0.7)"
                  : presenceChain.status.isActive
                    ? "hsl(140 70% 45% / 0.7)"
                    : "hsl(var(--bloom-pink) / 0.6)",
              }}>
                {presenceChain.status.isBroken
                  ? "✗ Sys2 gebrochen — warte auf Sys1"
                  : presenceChain.status.isActive
                    ? `🔗 Sys2 Presence #${presenceChain.status.blockCount}`
                    : `⏸ Sys2 pausiert — #${presenceChain.status.blockCount}`}
              </span>
            </div>
          </div>
          {/* System 1: EDNA */}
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
                  : "hsl(140, 70%, 45%)",
                animation: edna.chainPaused ? "none" : "pulse 1.5s ease infinite",
              }} />
              <span className="font-mono text-[8px] tracking-wider uppercase" style={{
                color: edna.chainPaused
                  ? "hsl(0 70% 50% / 0.7)"
                  : "hsl(140 70% 45% / 0.7)",
              }}>
                {edna.chainPaused
                  ? "◈ Sys1 pausiert — Benutzerwechsel"
                  : `◈ Sys1 EDNA… ${(edna.waldoCertainty * 100).toFixed(0)}%`}
              </span>
            </div>
          </div>
        </div>
      )}
    </VerificationContext.Provider>
  );
}
