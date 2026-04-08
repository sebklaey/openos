/**
 * useBlockchainIdentity — React hook for on-chain identity + background mining.
 * Supports accelerometer/gyroscope sensors for mining outside the app.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { recognizeDevice, anchorHuman, linkDevice, hashId, shortHash, ethers } from "@/lib/blockchain";
import { getStableHardwareDNA, verifyHumanNoise, createGenesisHash } from "@/lib/hardware-dna";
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
    }));
  } catch {}
}

function loadSession(): Partial<ChainIdentity> | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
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
        } else {
          setState(s => ({
            ...s,
            phase: "unrecognized",
            onChainBalance: balance,
            satoshiMonth: month?.name || "",
            satoshiMonthIndex: month?.index || 0,
          }));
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
  useEffect(() => {
    if (state.phase !== "recognized") return;

    let sensorCleanups: (() => void)[] = [];

    // Use Generic Sensor API for background-capable motion detection
    try {
      if ("Accelerometer" in window) {
        const accel = new (window as any).Accelerometer({ frequency: 2 });
        accel.addEventListener("reading", () => {
          lastInteraction.current = Date.now();
          interactionEvents.current = Math.min(10, interactionEvents.current + 0.5);
        });
        accel.start();
        sensorCleanups.push(() => accel.stop());
      }
    } catch {}

    try {
      if ("Gyroscope" in window) {
        const gyro = new (window as any).Gyroscope({ frequency: 2 });
        gyro.addEventListener("reading", () => {
          lastInteraction.current = Date.now();
          interactionEvents.current = Math.min(10, interactionEvents.current + 0.3);
        });
        gyro.start();
        sensorCleanups.push(() => gyro.stop());
      }
    } catch {}

    // Fallback: DeviceMotion (works on most mobile browsers)
    const motionHandler = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
      // Only count if there's actual movement (not just gravity ~9.8)
      if (Math.abs(mag - 9.8) > 0.3) {
        lastInteraction.current = Date.now();
        interactionEvents.current = Math.min(10, interactionEvents.current + 0.3);
      }
    };
    window.addEventListener("devicemotion", motionHandler, { passive: true } as any);

    return () => {
      sensorCleanups.forEach(fn => fn());
      window.removeEventListener("devicemotion", motionHandler);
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
    setState(s => ({ ...s, phase: "genesis-pending" }));

    try {
      const humanResult = await verifyHumanNoise(3000, 0.05);

      if (!humanResult.isHuman || !humanResult.noiseHash) {
        setState(s => ({
          ...s, phase: "unrecognized",
          error: "Human verification failed. Hold the device steady in your hand and try again.",
        }));
        return;
      }

      setState(s => ({ ...s, phase: "genesis-verified" }));

      const genesisHash = createGenesisHash(state.deviceHash, humanResult.noiseHash);
      const humanId = hashId(`human-${genesisHash}-${Date.now()}`);
      
      setState(s => ({ ...s, phase: "anchoring" }));

      const result = await anchorHuman(humanId, genesisHash, state.deviceHash);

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
        saveSession(recognized);
        logActivity("identity_genesis", { humanId, txHash: result.txHash, displayId: shortHash(humanId) });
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
  }, [state.deviceHash]);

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
