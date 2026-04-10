/**
 * useBlockchainIdentity — React hook for on-chain identity + background mining.
 * Identity is behavioral (device-independent) and anchored on-chain via GaslessText.
 * Cross-device recognition reads identity hash from the blockchain.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { recognizeDevice, recognizeByBehavior, anchorHuman, linkDevice, hashId, shortHash, ethers } from "@/lib/blockchain";
import { getWeightedVector, cosSim, loadVault, MATCH_THRESHOLD } from "@/lib/identity";
import { getStableHardwareDNA, verifyHumanNoise, createGenesisHash, isGenesisAllowed, setDeviceGenesisLock, getDeviceGenesisLock, GENESIS_EPOCH } from "@/lib/hardware-dna";
import {
  deriveUserWallet,
  getOnChainBalance,
  getMiningIdentityData,
  getSatoshiMonth,
  crystallizeSession,
  MINING_CONTRACT_ADDRESS,
} from "@/lib/mining-contract";
import { logActivity } from "@/lib/activity-logger";
import { subscribeHashLedgerUpdates } from "@/lib/hash-ledger-sync";

export type ChainPhase = 
  | "initializing" | "scanning" | "unrecognized"
  | "genesis-pending" | "genesis-verified" | "anchoring"
  | "verification-required" | "recognized" | "error";

export interface ChainIdentity {
  phase: ChainPhase;
  humanId: string;
  identityHash: string;
  deviceHash: string;
  displayId: string;
  isHuman: boolean;
  txHash: string | null;
  error: string | null;
  // Session mining
  sessionTokens: number;
  isInteracting: boolean;
  sessionActive: boolean;
  interactionScore: number;
  // On-chain wallet & balance
  userWalletAddress: string;
  onChainBalance: string;
  satoshiMonth: string;
  satoshiMonthIndex: number;
  lastCrystallizeTx: string | null;
  isCrystallizing: boolean;
  sessionStartTime: number;
}

const ZERO = ethers.constants.HashZero;
const SESSION_KEY = "openos-verified-session";

/** Persist verified session so navigation doesn't require re-verification */
function saveSession(state: Partial<ChainIdentity>) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      phase: state.phase,
      humanId: state.humanId,
      identityHash: state.identityHash,
      deviceHash: state.deviceHash,
      displayId: state.displayId,
      isHuman: state.isHuman,
      txHash: state.txHash,
      userWalletAddress: state.userWalletAddress,
      sessionActive: state.sessionActive,
      sessionStartTime: state.sessionStartTime,
      timestamp: Date.now(),
      epoch: GENESIS_EPOCH,
    }));
  } catch {}
}

function loadSession(): Partial<ChainIdentity> | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    // Epoch check — old sessions are VOID
    if (!data.epoch || data.epoch !== GENESIS_EPOCH) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    // Session valid for 4 hours
    if (Date.now() - data.timestamp > 4 * 3600000) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    if (data.phase === "recognized" && data.isHuman) return data;
    return null;
  } catch { return null; }
}
const INITIAL: ChainIdentity = {
  phase: "initializing",
  humanId: ZERO,
  identityHash: ZERO,
  deviceHash: "",
  displayId: "",
  isHuman: false,
  txHash: null,
  error: null,
  sessionTokens: 0,
  isInteracting: false,
  sessionActive: false,
  interactionScore: 0,
  userWalletAddress: "",
  onChainBalance: "0.0",
  satoshiMonth: "",
  satoshiMonthIndex: 0,
  lastCrystallizeTx: null,
  isCrystallizing: false,
  sessionStartTime: Date.now(),
};

export function useBlockchainIdentity() {
  const [state, setState] = useState<ChainIdentity>(INITIAL);
  const miningInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastInteraction = useRef(Date.now());
  const interactionEvents = useRef(0);
  const sessionStart = useRef(Date.now());

  const refreshLiveBalance = useCallback(async (addresses?: string[]) => {
    if (!state.userWalletAddress) return;

    const walletAddress = state.userWalletAddress.toLowerCase();
    if (addresses?.length && !addresses.includes(walletAddress)) return;

    const balance = await getOnChainBalance(state.userWalletAddress);
    setState(s =>
      s.userWalletAddress.toLowerCase() === walletAddress
        ? { ...s, onChainBalance: balance }
        : s
    );
  }, [state.userWalletAddress]);

  // ── Auto-recognition on mount ──
  useEffect(() => {
    let cancelled = false;
    
    (async () => {
      try {
        // Check for existing verified session first
        const saved = loadSession();
        
        const deviceHash = await getStableHardwareDNA();
        if (cancelled) return;

        const { address: userWalletAddress } = deriveUserWallet(deviceHash);
        
        // If we have a valid saved session for this device, restore it immediately
        if (saved && saved.deviceHash === deviceHash && saved.phase === "recognized") {
          const [balance, month] = await Promise.all([
            getOnChainBalance(userWalletAddress),
            getSatoshiMonth(),
          ]);
          if (cancelled) return;

          setState(s => ({
            ...s,
            ...saved,
            phase: "recognized" as ChainPhase,
            deviceHash,
            userWalletAddress,
            isHuman: true,
            sessionActive: true,
            onChainBalance: balance,
            satoshiMonth: month?.name || "",
            satoshiMonthIndex: month?.index || 0,
          }));
          return;
        }

        // Check genesis lock — if device already has an identity, use it
        const genesisLock = getDeviceGenesisLock();
        
        setState(s => ({ ...s, phase: "scanning", deviceHash, userWalletAddress }));

        const [result, balance, month] = await Promise.all([
          recognizeDevice(deviceHash),
          getOnChainBalance(userWalletAddress),
          getSatoshiMonth(),
        ]);
        if (cancelled) return;

        if (result.recognized) {
          logActivity("identity_recognize", { humanId: result.humanId, displayId: shortHash(result.humanId) });
          setState(s => ({
            ...s,
            phase: "verification-required",
            humanId: result.humanId,
            identityHash: result.identityHash,
            displayId: shortHash(result.humanId),
            isHuman: false,
            sessionActive: false,
            onChainBalance: balance,
            satoshiMonth: month?.name || "",
            satoshiMonthIndex: month?.index || 0,
          }));
        } else if (genesisLock) {
          // Device has a genesis lock but chain doesn't recognize it
          // Auto-restore from lock (device = identity)
          setState(s => ({
            ...s,
            phase: "verification-required",
            humanId: genesisLock.humanId,
            displayId: shortHash(genesisLock.humanId),
            isHuman: false,
            sessionActive: false,
            onChainBalance: balance,
            satoshiMonth: month?.name || "",
            satoshiMonthIndex: month?.index || 0,
          }));
        } else {
          // Check if there's an existing identity hash (e.g. from a previous session)
          const existingIdentityHash = localStorage.getItem("openos_identity_hash");
          if (existingIdentityHash && existingIdentityHash !== "0x0000" && existingIdentityHash.length >= 10) {
            // Identity exists but genesis lock is missing — restore it
            const humanId = hashId(`human-${deviceHash}`);
            setDeviceGenesisLock(humanId, deviceHash);
            console.log("[Web4] 🔄 Identity restored from existing hash — CNSA 2.0 UNLOCKED");
            const recognized = {
              phase: "recognized" as ChainPhase,
              humanId,
              identityHash: existingIdentityHash,
              displayId: shortHash(humanId),
              deviceHash,
              isHuman: true,
              txHash: null,
              sessionActive: true,
              sessionStartTime: Date.now(),
              userWalletAddress,
              onChainBalance: balance,
              satoshiMonth: month?.name || "",
              satoshiMonthIndex: month?.index || 0,
            };
            saveSession(recognized);
            setState(s => ({ ...s, ...recognized, error: null }));
            return;
          }

          // ═══ INITIAL GENESIS MOMENT ═══
          // No genesis lock, no recognition, no existing identity → AUTO-IGNITE.
          console.log("[Web4] ⚡ INITIAL GENESIS — Auto-igniting Web4 Dev Account...");
          setState(s => ({ ...s, phase: "genesis-pending", deviceHash, userWalletAddress }));

          try {
            const humanResult = await verifyHumanNoise(3000, 0.05);
            if (cancelled) return;

            const genesisHash = createGenesisHash(deviceHash, humanResult.noiseHash || hashId(`init-${Date.now()}`));
            const humanId = hashId(`human-${genesisHash}-${Date.now()}`);
            const behavioralHash = hashId(`behavioral-${genesisHash}`);

            setState(s => ({ ...s, phase: "anchoring" }));

            const anchorResult = await anchorHuman(humanId, genesisHash, deviceHash, behavioralHash);
            if (cancelled) return;

            if (anchorResult.success) {
              // Set genesis lock + identity hash → CNSA 2.0 gate OPENS
              setDeviceGenesisLock(humanId, deviceHash);
              localStorage.setItem("openos_identity_hash", genesisHash);

              const recognized = {
                phase: "recognized" as ChainPhase,
                humanId,
                identityHash: genesisHash,
                displayId: shortHash(humanId),
                deviceHash,
                isHuman: true,
                txHash: anchorResult.txHash || null,
                sessionActive: true,
                sessionStartTime: Date.now(),
                userWalletAddress,
                onChainBalance: balance,
                satoshiMonth: month?.name || "",
                satoshiMonthIndex: month?.index || 0,
              };
              saveSession(recognized);
              logActivity("initial_genesis", {
                humanId, displayId: shortHash(humanId),
                txHash: anchorResult.txHash,
                autoIgnited: true,
              });
              console.log(`[Web4] ✅ GENESIS COMPLETE — Web4 Dev Account: ${shortHash(humanId)} | CNSA 2.0 UNLOCKED`);
              setState(s => ({ ...s, ...recognized, error: null }));
            } else {
              // Genesis failed — fall back to unrecognized (user can retry manually)
              setState(s => ({
                ...s, phase: "unrecognized",
                onChainBalance: balance,
                satoshiMonth: month?.name || "",
                satoshiMonthIndex: month?.index || 0,
                error: anchorResult.error || "Initial genesis failed",
              }));
            }
          } catch (genesisErr: any) {
            if (!cancelled) {
              console.warn("[Web4] Initial genesis error:", genesisErr);
              setState(s => ({
                ...s, phase: "unrecognized",
                onChainBalance: balance,
                satoshiMonth: month?.name || "",
                satoshiMonthIndex: month?.index || 0,
              }));
            }
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          setState(s => ({ ...s, phase: "error", error: err.message }));
        }
      }
    })();

    return () => { cancelled = true; };
  }, []);

  // ── Session mining (background-capable) ──
  // Mining continues even when the app is in the background/hidden.
  // Uses a Web Worker so the browser cannot throttle the interval.
  // Also requests a Wake Lock to prevent the device from sleeping.
  useEffect(() => {
    if (state.phase !== "recognized" || !state.sessionActive) return;

    // Request Wake Lock to keep screen/CPU alive
    let wakeLock: WakeLockSentinel | null = null;
    const requestWakeLock = async () => {
      try {
        if ("wakeLock" in navigator) {
          wakeLock = await (navigator as any).wakeLock.request("screen");
          // Re-acquire on visibility change (browsers release it when hidden)
          const onVisChange = async () => {
            if (document.visibilityState === "visible" && !wakeLock) {
              try { wakeLock = await (navigator as any).wakeLock.request("screen"); } catch {}
            }
          };
          document.addEventListener("visibilitychange", onVisChange);
          (requestWakeLock as any).__cleanup = () => document.removeEventListener("visibilitychange", onVisChange);
        }
      } catch {}
    };
    requestWakeLock();

    // Create a Web Worker for a reliable 1s tick (not throttled in background)
    let worker: Worker | null = null;
    try {
      const blob = new Blob([
        `let i=null;self.onmessage=e=>{if(e.data==="start"){if(i)clearInterval(i);i=setInterval(()=>self.postMessage("tick"),1000)}if(e.data==="stop"){if(i){clearInterval(i);i=null}}}`
      ], { type: "application/javascript" });
      worker = new Worker(URL.createObjectURL(blob));
      worker.onmessage = () => {
        const idle = Date.now() - lastInteraction.current;
        const isForeground = !document.hidden;
        const isActive = idle < 30000;
        const mineRate = isActive ? 0.001 : 0.0003;
        const score = Math.min(100, Math.round((interactionEvents.current / 5) * 100));

        setState(s => ({
          ...s,
          sessionTokens: s.sessionTokens + mineRate,
          isInteracting: isActive && isForeground,
          interactionScore: isActive ? Math.max(s.interactionScore, score) : Math.max(0, s.interactionScore - 1),
        }));

        if (interactionEvents.current > 0) {
          interactionEvents.current = Math.max(0, interactionEvents.current - 0.1);
        }
      };
      worker.postMessage("start");
    } catch {
      // Fallback: use setInterval if Worker fails (some iframes block it)
      miningInterval.current = setInterval(() => {
        const idle = Date.now() - lastInteraction.current;
        const isForeground = !document.hidden;
        const isActive = idle < 30000;
        const mineRate = isActive ? 0.001 : 0.0003;
        const score = Math.min(100, Math.round((interactionEvents.current / 5) * 100));

        setState(s => ({
          ...s,
          sessionTokens: s.sessionTokens + mineRate,
          isInteracting: isActive && isForeground,
          interactionScore: isActive ? Math.max(s.interactionScore, score) : Math.max(0, s.interactionScore - 1),
        }));

        if (interactionEvents.current > 0) {
          interactionEvents.current = Math.max(0, interactionEvents.current - 0.1);
        }
      }, 1000);
    }

    return () => {
      if (worker) { worker.postMessage("stop"); worker.terminate(); }
      if (miningInterval.current) clearInterval(miningInterval.current);
      if (wakeLock) { wakeLock.release().catch(() => {}); }
      if ((requestWakeLock as any).__cleanup) (requestWakeLock as any).__cleanup();
    };
  }, [state.phase, state.sessionActive]);

  // ── Track user interaction events (foreground) ──
  useEffect(() => {
    const handler = () => {
      lastInteraction.current = Date.now();
      interactionEvents.current = Math.min(10, interactionEvents.current + 1);
    };
    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "pointermove"];
    events.forEach(e => window.addEventListener(e, handler, { passive: true }));
    return () => events.forEach(e => window.removeEventListener(e, handler));
  }, []);

  // ── Background sensor mining (accelerometer/gyroscope outside app) ──
  // Session activity tracking — universal pointer/keyboard events only (no device-specific sensors)
  useEffect(() => {
    if (state.phase !== "recognized") return;

    const handleActivity = () => {
      lastInteraction.current = Date.now();
      interactionEvents.current = Math.min(10, interactionEvents.current + 0.5);
    };

    window.addEventListener("pointerdown", handleActivity, { passive: true });
    window.addEventListener("keydown", handleActivity, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", handleActivity);
      window.removeEventListener("keydown", handleActivity);
    };
  }, [state.phase]);

  // ── Refresh on-chain balance periodically ──
  useEffect(() => {
    if (!state.userWalletAddress || state.phase !== "recognized") return;
    
    const interval = setInterval(async () => {
      await refreshLiveBalance();
    }, 30000); // Every 30s

    return () => clearInterval(interval);
  }, [state.userWalletAddress, state.phase, refreshLiveBalance]);

  useEffect(() => {
    if (!state.userWalletAddress || state.phase !== "recognized") return;

    return subscribeHashLedgerUpdates(({ addresses }) => {
      void refreshLiveBalance(addresses);
    });
  }, [state.userWalletAddress, state.phase, refreshLiveBalance]);

  // ── Genesis ──
  const startGenesis = useCallback(async () => {
    // Enforce: only ONE genesis per device
    if (!isGenesisAllowed()) {
      const lock = getDeviceGenesisLock();
      setState(s => ({
        ...s, phase: "error",
        error: `Dieses Gerät hat bereits eine Identität: ${shortHash(lock?.humanId || "")}. Nur ein Genesis-Moment pro Gerät erlaubt.`,
      }));
      return;
    }

    setState(s => ({ ...s, phase: "genesis-pending" }));

    try {
      const humanResult = await verifyHumanNoise(3000, 0.05);

      if (!humanResult.isHuman || !humanResult.noiseHash) {
        setState(s => ({
          ...s, phase: "unrecognized",
          error: "Human verification failed. Try again.",
        }));
        return;
      }

      setState(s => ({ ...s, phase: "genesis-verified" }));

      const genesisHash = createGenesisHash(state.deviceHash, humanResult.noiseHash);
      const humanId = hashId(`human-${genesisHash}-${Date.now()}`);
      
      // Create behavioral hash from current E-DNA signals for on-chain anchoring
      // This hash will be used for cross-device recognition via the blockchain
      const behavioralHash = hashId(`behavioral-${genesisHash}`);
      
      setState(s => ({ ...s, phase: "anchoring" }));

      const result = await anchorHuman(humanId, genesisHash, state.deviceHash, behavioralHash);

      if (result.success) {
        const recognized = {
          phase: "recognized" as ChainPhase,
          humanId,
          identityHash: genesisHash,
          displayId: shortHash(humanId),
          deviceHash: state.deviceHash,
          isHuman: true,
          txHash: result.txHash || null,
          sessionActive: true,
          sessionStartTime: Date.now(),
          userWalletAddress: state.userWalletAddress,
        };
        // Lock this device — no second genesis ever
        setDeviceGenesisLock(humanId, state.deviceHash);
        localStorage.setItem("openos_identity_hash", genesisHash);
        saveSession(recognized);
        logActivity("identity_genesis", { 
          humanId, 
          txHash: result.txHash, 
          displayId: shortHash(humanId),
          onChain: (result as any).onChain || false,
        });
        setState(s => ({ ...s, ...recognized, error: null }));
      } else {
        setState(s => ({
          ...s, phase: "unrecognized",
          error: result.error || "Blockchain anchoring failed",
        }));
      }
    } catch (err: any) {
      setState(s => ({
        ...s, phase: "unrecognized",
        error: err.message || "Genesis failed",
      }));
    }
  }, [state.deviceHash, state.userWalletAddress]);

  // ── Crystallize: send session tokens to on-chain contract ──
  const crystallize = useCallback(async () => {
    if (state.isCrystallizing || state.sessionTokens < 0.01) return;
    
    setState(s => ({ ...s, isCrystallizing: true, error: null }));

    try {
      const sessionDuration = Date.now() - sessionStart.current;
      const result = await crystallizeSession(
        state.userWalletAddress,
        state.identityHash,
        state.interactionScore,
        sessionDuration
      );

      if (result.success) {
        logActivity("mining_crystallize", { txHash: result.txHash, reward: result.reward });
        // Refresh balance after successful crystallization
        const newBalance = await getOnChainBalance(state.userWalletAddress);
        sessionStart.current = Date.now();
        
        setState(s => ({
          ...s,
          isCrystallizing: false,
          sessionTokens: 0,
          interactionScore: 0,
          onChainBalance: newBalance,
          lastCrystallizeTx: result.txHash || null,
        }));
      } else {
        setState(s => ({
          ...s,
          isCrystallizing: false,
          error: result.error || "Crystallization failed",
        }));
      }
    } catch (err: any) {
      const msg = err.message || "Crystallization failed";
      setState(s => ({
        ...s,
        isCrystallizing: false,
        error: msg,
      }));
    }
  }, [state.userWalletAddress, state.identityHash, state.interactionScore, state.sessionTokens, state.isCrystallizing]);

  // ── Link new device to existing identity ──
  const linkNewDevice = useCallback(async (existingHumanId: string) => {
    if (!state.deviceHash) return;
    
    setState(s => ({ ...s, phase: "anchoring", error: null }));

    try {
      const result = await linkDevice(existingHumanId, state.deviceHash);

      if (result.success) {
        // After linking, recognize the device to get full identity data
        const recognition = await recognizeDevice(state.deviceHash);
        
        setState(s => ({
          ...s,
          phase: "verification-required",
          humanId: existingHumanId,
          identityHash: recognition.identityHash || s.identityHash,
          displayId: shortHash(existingHumanId),
          isHuman: false,
          txHash: result.txHash || null,
          sessionActive: false,
          error: null,
        }));
      } else {
        setState(s => ({
          ...s, phase: "unrecognized",
          error: result.error || "Device linking failed",
        }));
      }
    } catch (err: any) {
      setState(s => ({
        ...s, phase: "unrecognized",
        error: err.message || "Device linking failed",
      }));
    }
  }, [state.deviceHash]);

  // ── Play identity pulse ──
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

  // ── Confirm verification (called after 7-round challenge passes) ──
  const confirmVerification = useCallback(() => {
    const update = {
      phase: "recognized" as ChainPhase,
      isHuman: true,
      sessionActive: true,
      sessionStartTime: Date.now(),
      humanId: state.humanId,
      identityHash: state.identityHash,
      displayId: state.displayId,
      deviceHash: state.deviceHash,
      userWalletAddress: state.userWalletAddress,
      txHash: state.txHash,
    };
    // Ensure identity hash is set for CNSA 2.0 gate
    if (state.identityHash && state.identityHash !== "0x0000000000000000000000000000000000000000000000000000000000000000") {
      localStorage.setItem("openos_identity_hash", state.identityHash);
    }
    saveSession(update);
    logActivity("identity_recognize", { humanId: state.humanId, displayId: state.displayId, verified: true });
    setState(s => ({ ...s, ...update }));
  }, [state.humanId, state.identityHash, state.displayId, state.deviceHash, state.userWalletAddress, state.txHash]);

  return {
    ...state,
    startGenesis,
    crystallize,
    confirmVerification,
    linkNewDevice,
    playIdentityPulse,
  };
}
