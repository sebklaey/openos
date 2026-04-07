/**
 * useBlockchainIdentity — React hook for on-chain identity recognition.
 * Handles hardware DNA extraction, blockchain lookup, genesis anchoring,
 * and session-based mining state.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { recognizeDevice, anchorHuman, hashId, shortHash, ethers } from "@/lib/blockchain";
import { getStableHardwareDNA, verifyHumanNoise, createGenesisHash } from "@/lib/hardware-dna";

export type ChainPhase = 
  | "initializing"     // Loading hardware DNA
  | "scanning"         // Querying blockchain
  | "unrecognized"     // New device, needs genesis
  | "genesis-pending"  // Genesis button held, verifying human
  | "genesis-verified" // Human verified, anchoring on-chain
  | "anchoring"        // Transaction in progress
  | "recognized"       // Known human, welcome back
  | "error";           // Something failed

export interface ChainIdentity {
  phase: ChainPhase;
  humanId: string;
  identityHash: string;
  deviceHash: string;
  displayId: string;       // Short 0xABCDEF12 format
  isHuman: boolean;
  txHash: string | null;
  error: string | null;
  // Session mining
  sessionTokens: number;
  isInteracting: boolean;
  sessionActive: boolean;
}

const INITIAL: ChainIdentity = {
  phase: "initializing",
  humanId: ethers.constants.HashZero,
  identityHash: ethers.constants.HashZero,
  deviceHash: "",
  displayId: "",
  isHuman: false,
  txHash: null,
  error: null,
  sessionTokens: 0,
  isInteracting: false,
  sessionActive: false,
};

export function useBlockchainIdentity() {
  const [state, setState] = useState<ChainIdentity>(INITIAL);
  const interactionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const miningInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastInteraction = useRef(Date.now());

  // ── Auto-recognition on mount ──
  useEffect(() => {
    let cancelled = false;
    
    (async () => {
      try {
        // 1. Get hardware DNA
        const deviceHash = await getStableHardwareDNA();
        if (cancelled) return;
        
        setState(s => ({ ...s, phase: "scanning", deviceHash }));

        // 2. Query blockchain
        const result = await recognizeDevice(deviceHash);
        if (cancelled) return;

        if (result.recognized) {
          setState(s => ({
            ...s,
            phase: "recognized",
            humanId: result.humanId,
            identityHash: result.identityHash,
            displayId: shortHash(result.humanId),
            isHuman: true,
            sessionActive: true,
          }));
        } else {
          setState(s => ({ ...s, phase: "unrecognized" }));
        }
      } catch (err: any) {
        if (!cancelled) {
          setState(s => ({ ...s, phase: "error", error: err.message }));
        }
      }
    })();

    return () => { cancelled = true; };
  }, []);

  // ── Session mining (tokens accumulate only during interaction) ──
  useEffect(() => {
    if (state.phase !== "recognized" || !state.sessionActive) return;

    miningInterval.current = setInterval(() => {
      const idle = Date.now() - lastInteraction.current;
      if (idle < 10000) {
        setState(s => ({
          ...s,
          sessionTokens: s.sessionTokens + 0.001,
          isInteracting: true,
        }));
      } else {
        setState(s => ({ ...s, isInteracting: false }));
      }
    }, 1000);

    return () => {
      if (miningInterval.current) clearInterval(miningInterval.current);
    };
  }, [state.phase, state.sessionActive]);

  // ── Track user interaction ──
  useEffect(() => {
    const handler = () => {
      lastInteraction.current = Date.now();
    };
    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "pointermove"];
    events.forEach(e => window.addEventListener(e, handler, { passive: true }));
    return () => events.forEach(e => window.removeEventListener(e, handler));
  }, []);

  // ── Genesis: Start the 3-second human verification ──
  const startGenesis = useCallback(async () => {
    setState(s => ({ ...s, phase: "genesis-pending" }));

    try {
      // Verify human via vibration/mouse noise
      const humanResult = await verifyHumanNoise(3000, 0.05);

      if (!humanResult.isHuman || !humanResult.noiseHash) {
        setState(s => ({
          ...s,
          phase: "unrecognized",
          error: "Human verification failed. Hold the device steady in your hand and try again.",
        }));
        return;
      }

      setState(s => ({ ...s, phase: "genesis-verified" }));

      // Create genesis hash from hardware + human noise
      const genesisHash = createGenesisHash(state.deviceHash, humanResult.noiseHash);
      const humanId = hashId(`human-${genesisHash}-${Date.now()}`);
      
      setState(s => ({ ...s, phase: "anchoring" }));

      // Anchor on blockchain
      const result = await anchorHuman(humanId, genesisHash, state.deviceHash);

      if (result.success) {
        setState(s => ({
          ...s,
          phase: "recognized",
          humanId,
          identityHash: genesisHash,
          displayId: shortHash(humanId),
          isHuman: true,
          txHash: result.txHash || null,
          sessionActive: true,
          error: null,
        }));
      } else {
        setState(s => ({
          ...s,
          phase: "unrecognized",
          error: result.error || "Blockchain anchoring failed",
        }));
      }
    } catch (err: any) {
      setState(s => ({
        ...s,
        phase: "unrecognized",
        error: err.message || "Genesis failed",
      }));
    }
  }, [state.deviceHash]);

  // ── Play identity pulse (60Hz sine wave) ──
  const playIdentityPulse = useCallback(() => {
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 60;
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.5);
    } catch {}
  }, []);

  return {
    ...state,
    startGenesis,
    playIdentityPulse,
  };
}
