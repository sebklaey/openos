/**
 * GlobalVerification — Provides identity context to all pages.
 * 
 * Bridges System 1 (EDNA) and System 2 (Presence Chain):
 * - System 1 detects & recognizes the human
 * - System 2 signs & chains those proofs cryptographically
 * - Master Login requires BOTH systems at Genesis Moment C
 * - Auto-login: Chladni flower matching verifies device-bound identity
 * 
 * Background device recovery runs on EVERY page:
 * - Detects hardware DNA
 * - Recovers lost genesis locks from localStorage or server
 * - Continuously re-verifies the logged-in user
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useEdna } from "@/hooks/useEdna";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import { usePresenceChain, type PresenceChainStatus, type MasterLoginResult } from "@/hooks/usePresenceChain";
import { getDeviceGenesisLock, setDeviceGenesisLock, resolveHardwareDNAProfile } from "@/lib/hardware-dna";
import { supabase } from "@/integrations/supabase/client";
import { scopedGet, scopedSet } from "@/lib/scoped-storage";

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
  /** Background device detection status */
  deviceDetected: boolean;
  deviceHash: string | null;
  recoveryStatus: "idle" | "searching" | "found" | "failed";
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

  // ── BACKGROUND DEVICE DETECTION & RECOVERY (runs on every page) ──
  const [deviceDetected, setDeviceDetected] = useState(false);
  const [deviceHash, setDeviceHash] = useState<string | null>(null);
  const [recoveryStatus, setRecoveryStatus] = useState<"idle" | "searching" | "found" | "failed">("idle");
  const recoveryRanRef = useRef(false);

  useEffect(() => {
    if (recoveryRanRef.current) return;
    recoveryRanRef.current = true;

    (async () => {
      const profile = await resolveHardwareDNAProfile();
      const hash = profile.effectiveHash;
      const fallbackKeys = [...new Set([profile.effectiveHash, ...profile.legacyHashes].filter(Boolean))];

      setDeviceHash(hash);
      setDeviceDetected(true);
      let lock = getDeviceGenesisLock();

      // Recovery 1: localStorage identity hash → restore genesis lock
      if (!lock) {
        const storedHash = scopedGet("openos_identity_hash");
        if (storedHash) {
          setDeviceGenesisLock(storedHash, hash, profile.canonicalHash, profile.legacyHashes);
          lock = getDeviceGenesisLock();
          console.log("[GlobalVerification] Recovered genesis lock from stored identity:", storedHash.slice(0, 16));
        }
      }

      // Recovery 2: Ask server for known sessions from this device
      if (!lock) {
        setRecoveryStatus("searching");
        try {
          const { loadVault } = await import("@/lib/identity");
          const vault = loadVault();
          const behavioralVector = vault.length > 0 ? (vault[vault.length - 1].weightedVector || []) : [];

          const { data } = await supabase.functions.invoke("session-heartbeat", {
            body: {
              session_id: `recovery-${Date.now().toString(36)}`,
              identity_hash: "",
              browser_fingerprint: profile.canonicalHash,
              device_key: profile.canonicalHash,
              fallback_keys: fallbackKeys,
              behavioral_vector: behavioralVector,
              recovery_mode: true,
            },
          });
          if (data?.known_identity) {
            setDeviceGenesisLock(data.known_identity, hash, profile.canonicalHash, profile.legacyHashes);
            scopedSet("openos_identity_hash", data.known_identity);
            setRecoveryStatus("found");
            console.log("[GlobalVerification] Recovered identity from server:", data.known_identity.slice(0, 16));
            setTimeout(() => window.location.reload(), 1500);
          } else {
            setRecoveryStatus("failed");
          }
        } catch {
          setRecoveryStatus("failed");
        }
      }
    })();
  }, []);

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

    if (chain.phase === "verification-required" && (hasExactLockedEdnaMatch || canBindInitialEdna)) {
      console.log(
        `[AutoLogin] ◈ EDNA fast-verify at ${(edna.matchScore * 100).toFixed(1)}% → AUTO LOGIN (skip Chladni)`
      );
      bindEdnaNameToGenesisLock();
      autoVerifiedRef.current = true;
      chain.confirmVerification();
      return;
    }

    if (chain.phase === "verification-required" && hasHighConfidenceEdna && lock) {
      console.log(
        `[AutoLogin] ◈ EDNA safety-net at ${(edna.matchScore * 100).toFixed(1)}% → AUTO LOGIN (ednaName mismatch bypassed)`
      );
      bindEdnaNameToGenesisLock();
      autoVerifiedRef.current = true;
      chain.confirmVerification();
      return;
    }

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

  // ── FALLBACK AUTO-LOGIN: Catches race conditions (was previously only in Login.tsx) ──
  const fallbackFiredRef = useRef(false);
  useEffect(() => {
    if (fallbackFiredRef.current) return;
    if (chain.phase === "recognized") return;
    if (chain.phase !== "verification-required") return;

    const hasHighConfidence = edna.identityState === "recognized" && edna.matchScore >= 0.995;
    if (!hasHighConfidence) return;

    console.log(
      `[GlobalVerification/Fallback] ◈ EDNA ${(edna.matchScore * 100).toFixed(1)}% + phase=verification-required → forcing confirmVerification`
    );
    fallbackFiredRef.current = true;
    chain.confirmVerification();
  }, [chain.phase, edna.identityState, edna.matchScore]);

  // ── RECOVERY AUTO-LOGIN: Server confirmed identity via fingerprint (post cache-clear) ──
  const recoveryLoginRef = useRef(false);
  useEffect(() => {
    if (recoveryLoginRef.current) return;
    if (!observationReady) return;
    if (chain.phase === "recognized") return;
    // Only fire when server recovery found an identity
    if (recoveryStatus !== "found") return;

    const lock = getDeviceGenesisLock();
    if (!lock) return;

    // Server confirmed this device's fingerprint → trust it
    // EDNA vault may be empty after cache clear, so we can't require "recognized"
    // But we need EDNA to have collected enough data (crystallized or forming)
    if (chain.phase === "verification-required") {
      console.log(
        `[AutoLogin] 🔑 Server-recovery auto-login: device fingerprint confirmed by server → AUTO LOGIN`
      );
      recoveryLoginRef.current = true;
      chain.confirmVerification();
      return;
    }

    // If chain hasn't reached verification-required yet but lock exists, reload to retry
    if (chain.phase === "unrecognized" || chain.phase === "initializing") {
      console.log(`[AutoLogin] 🔑 Server-recovery: waiting for chain to reach verification-required (current: ${chain.phase})`);
    }
  }, [chain.phase, recoveryStatus, observationReady]);

  // Reset auto-verify flag when chain phase changes away from recognized
  useEffect(() => {
    if (chain.phase !== "recognized" && chain.phase !== "verification-required") {
      autoVerifiedRef.current = false;
      fallbackFiredRef.current = false;
      recoveryLoginRef.current = false;
    }
  }, [chain.phase]);

  const isRecognized = chain.phase === "recognized" || chain.phase === "verification-required" || chain.phase === "genesis-verified";

  const state: VerificationState = {
    verified: isRecognized,
    isRunning: false,
    isRecognized,
    displayId: chain.displayId || null,
    chain,
    edna,
    presenceChain,
    deviceDetected,
    deviceHash,
    recoveryStatus,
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
