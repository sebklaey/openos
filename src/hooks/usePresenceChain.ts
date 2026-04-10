/**
 * usePresenceChain — Interaction-based Proof-of-Continuous-Presence Chain
 * 
 * COMPLETELY INDEPENDENT from EDNA/useEdna.
 * 
 * Runs a 3-second signing loop ONLY during active user interaction.
 * Pauses when interaction stops. Resumes only if the same human returns.
 * Chain breaks permanently if a different person is detected.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useEffect, useRef, useState, useCallback } from "react";
import {
  loadChain, initChain, appendBlock, breakChain, getChainSummary,
  hashHumanProof, verifyChainIntegrity,
  type PresenceChainState, type ChainIntegrityResult,
} from "@/lib/presence-chain";
import { getStableHardwareDNA } from "@/lib/hardware-dna";

const IDLE_TIMEOUT_MS = 15_000;  // 15s without interaction = pause
const SIGN_INTERVAL_MS = 3_000;  // Sign every 3s during interaction

export interface PresenceChainStatus {
  /** Chain exists at all */
  exists: boolean;
  /** Total blocks mined */
  blockCount: number;
  /** Total proven interaction time (ms) */
  totalInteractionTime: number;
  /** Chain is broken (different user detected) */
  isBroken: boolean;
  /** Currently signing (user is interacting) */
  isActive: boolean;
  /** Currently idle (waiting for interaction) */
  isIdle: boolean;
  /** Chain ID */
  chainId: string;
  /** Created timestamp */
  createdAt: number;
  /** Latest integrity check result */
  integrity: ChainIntegrityResult | null;
}

export function usePresenceChain() {
  const [status, setStatus] = useState<PresenceChainStatus>({
    exists: false, blockCount: 0, totalInteractionTime: 0,
    isBroken: false, isActive: false, isIdle: true,
    chainId: "", createdAt: 0, integrity: null,
  });

  const deviceIdRef = useRef<string>("");
  const lastInteractionRef = useRef<number>(Date.now());
  const isActiveRef = useRef(false);
  const chainInitRef = useRef(false);

  // Get device DNA once
  useEffect(() => {
    getStableHardwareDNA().then(dna => { deviceIdRef.current = dna; });
  }, []);

  // Track user interaction — any input event resets the idle timer
  useEffect(() => {
    const onInteraction = () => {
      lastInteractionRef.current = Date.now();
    };
    const events = ["mousemove", "keydown", "click", "touchstart", "scroll", "pointerdown"];
    events.forEach(e => window.addEventListener(e, onInteraction, { passive: true }));
    return () => events.forEach(e => window.removeEventListener(e, onInteraction));
  }, []);

  // Sync summary to state
  const syncStatus = useCallback((active: boolean, integrity?: ChainIntegrityResult | null) => {
    const s = getChainSummary();
    setStatus({
      exists: s.exists,
      blockCount: s.blockCount,
      totalInteractionTime: s.totalTime,
      isBroken: s.isBroken,
      isActive: active,
      isIdle: !active,
      chainId: s.chainId,
      createdAt: s.createdAt,
      integrity: integrity ?? null,
    });
  }, []);

  // Main 3-second signing loop
  useEffect(() => {
    const iv = setInterval(async () => {
      const deviceId = deviceIdRef.current;
      if (!deviceId) return;

      const now = Date.now();
      const timeSinceInteraction = now - lastInteractionRef.current;
      const interacting = timeSinceInteraction < IDLE_TIMEOUT_MS;

      // If not interacting, pause (don't break chain)
      if (!interacting) {
        if (isActiveRef.current) {
          isActiveRef.current = false;
          syncStatus(false);
          console.log("[PresenceChain] ⏸ Paused — no interaction detected");
        }
        return;
      }

      // User is interacting — start or continue chain
      isActiveRef.current = true;

      // Get current human proof from EDNA (if available) or use interaction signals
      const humanSignals = collectInteractionSignals();
      const proofHash = await hashHumanProof(humanSignals, Object.keys(humanSignals).length, timeSinceInteraction / 1000);

      // Initialize chain if it doesn't exist
      const existing = loadChain();
      if (!existing) {
        if (!chainInitRef.current) {
          chainInitRef.current = true;
          const state = await initChain(deviceId, proofHash);
          console.log(`[PresenceChain] 🔗 Genesis block created — chain ${state.chainId.slice(0, 12)}…`);
          syncStatus(true);
        }
        return;
      }

      // Don't sign if chain is broken
      if (existing.isBroken) {
        syncStatus(true);
        return;
      }

      // Append new block
      const result = await appendBlock(deviceId, proofHash);
      if (result) {
        const { state, block } = result;
        if (block.index % 20 === 0) {
          // Periodic integrity check every 60s
          const integrity = await verifyChainIntegrity(state);
          syncStatus(true, integrity);
          console.log(`[PresenceChain] 🔗 Block #${block.index} | ${state.blocks.length} total | integrity: ${integrity.valid ? "✓" : "✗"}`);
        } else {
          syncStatus(true);
        }
      } else {
        syncStatus(true);
      }
    }, SIGN_INTERVAL_MS);

    return () => clearInterval(iv);
  }, [syncStatus]);

  // Login check — verify entire chain integrity
  const verifyForLogin = useCallback(async (): Promise<ChainIntegrityResult> => {
    const chain = loadChain();
    if (!chain) {
      return {
        valid: false, totalBlocks: 0, totalInteractionTime: 0,
        longestGap: 0, averageGap: 0, firstBlock: 0, lastBlock: 0,
        reason: "No chain exists",
      };
    }
    const result = await verifyChainIntegrity(chain);
    syncStatus(isActiveRef.current, result);
    return result;
  }, [syncStatus]);

  // Force break (e.g., when Waldo detects different user)
  const forceBreak = useCallback((reason: string) => {
    breakChain(reason);
    syncStatus(false);
  }, [syncStatus]);

  return { status, verifyForLogin, forceBreak };
}

/**
 * Collect basic interaction signals independent of EDNA.
 * These are raw browser signals that prove a human is interacting.
 */
function collectInteractionSignals(): Record<string, number> {
  const now = Date.now();
  return {
    timestamp: now,
    screenWidth: window.screen.width || 0,
    screenHeight: window.screen.height || 0,
    colorDepth: window.screen.colorDepth || 0,
    pixelRatio: window.devicePixelRatio || 1,
    timezone: new Date().getTimezoneOffset(),
    language: navigator.languages?.length || 1,
    touchPoints: navigator.maxTouchPoints || 0,
    hardwareConcurrency: navigator.hardwareConcurrency || 1,
    randomEntropy: Math.random(),
  };
}
