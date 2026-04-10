/* useEdna — Device-bound identity with 3s signing + Waldo guard */
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Phase, IdentityState, Requirements, INITIAL_REQUIREMENTS,
  CORE_KEYS, MIN_TIME_SEC, MIN_EVENTS, MIN_ACTIVE_SIGNALS,
  MIN_CORE_SIGNALS, MIN_MEAN_CONFIDENCE, STABILITY_SNAPSHOTS,
  STABILITY_THRESHOLD, getWeightedVector, getRawVector, cosSim,
  resolveIdentity, loadVault, saveVault, MATCH_THRESHOLD,
  signLearningRefinement,
} from "@/lib/identity";
import { runWaldoRound, computeEnvelope, type WaldoInput } from "@/lib/adversarial-waldo";
import { autoSign } from "@/lib/auto-sign";
import { getStableHardwareDNA } from "@/lib/hardware-dna";
import {
  loadProtocol, recordVisit, applyConfidenceDecay, updateOpenTime,
  type GenesisProtocolState,
} from "@/lib/genesis-protocol";
import { storeHashCnsa } from "@/lib/gasless-text";

export function useEdna() {
  const ednaRef = useRef<EDNAInstance | null>(null);
  const [proof, setProof] = useState<EDNAResult | null>(null);
  const [modes, setModes] = useState<EDNAMode[]>([]);
  const [field, setField] = useState<EDNAForceField | null>(null);
  const [ready, setReady] = useState(false);

  // Crystallization state
  const [phase, setPhase] = useState<Phase>("collecting");
  const [requirements, setRequirements] = useState<Requirements>(INITIAL_REQUIREMENTS);
  const [stableCount, setStableCount] = useState(0);
  const snapshotsRef = useRef<number[][]>([]);
  const identityLockedRef = useRef(false);
  const learningCountRef = useRef(0);
  const visitRecordedRef = useRef(false);
  const autoVisitRef = useRef(false);

  // ── Waldo Guard — pauses chain when different person detected ──
  const [chainPaused, setChainPaused] = useState(false);
  const [waldoCertainty, setWaldoCertainty] = useState(1);
  const baselineVectorRef = useRef<number[] | null>(null);
  const recentVectorsRef = useRef<number[][]>([]);
  const waldoCertaintyRef = useRef(1);
  const timingSamplesRef = useRef<number[]>([]);

  // ── Search Mode — 100ms fast Waldo polling when chain is broken ──
  const [searchMode, setSearchMode] = useState(false);

  // Genesis Protocol v2 state
  const [genesisProtocol, setGenesisProtocol] = useState<GenesisProtocolState>(() => {
    const state = loadProtocol();
    return applyConfidenceDecay(state);
  });

  // Track total time the app is open (every 10s)
  useEffect(() => {
    const iv = setInterval(() => {
      setGenesisProtocol(prev => updateOpenTime(prev));
    }, 10000);
    return () => clearInterval(iv);
  }, []);

  // ── 3-SECOND IDENTITY SIGNING — Device-Bound Identity Formation ──
  // Every 3 seconds: hash behavioral state + device hardware DNA + IP
  // This binds identity to the specific device and network, creating
  // verifiable proof of "one device = one identity".
  const lastSignRef = useRef(0);
  const deviceDnaRef = useRef<string>("");
  const deviceIpRef = useRef<string>("");

  // Fetch device DNA and IP once on mount
  useEffect(() => {
    getStableHardwareDNA().then(dna => { deviceDnaRef.current = dna; });
    // Get IP via public API (fire-and-forget)
    fetch("https://api.ipify.org?format=json")
      .then(r => r.json())
      .then(d => { deviceIpRef.current = d.ip || "unknown"; })
      .catch(() => { deviceIpRef.current = "unknown"; });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const iv = setInterval(() => {
      const e = ednaRef.current;
      if (!e) return;
      const now = Date.now();
      if (now - lastSignRef.current < 2900) return;
      lastSignRef.current = now;

      const p = e.getHumanProof();
      if (p.events < 5) return;
      const weighted = getWeightedVector(p.signals);

      // ── Waldo Guard: continuous re-recognition ──
      // Baseline = exponential moving average of ALL vectors from this user
      // This ensures natural drift is absorbed, only sudden jumps trigger
      if (!baselineVectorRef.current && weighted.some(v => v > 0)) {
        baselineVectorRef.current = [...weighted];
      } else if (baselineVectorRef.current) {
        // Slowly blend current into baseline (α=0.05 → 95% old, 5% new)
        const alpha = 0.05;
        baselineVectorRef.current = baselineVectorRef.current.map(
          (b, i) => b * (1 - alpha) + (weighted[i] || 0) * alpha
        );
      }

      // Track recent vectors for discontinuity detection
      recentVectorsRef.current.push([...weighted]);
      if (recentVectorsRef.current.length > 20) recentVectorsRef.current.shift();

      // Accumulate timing samples for real baseline comparison
      if (!timingSamplesRef.current) timingSamplesRef.current = [];
      timingSamplesRef.current.push(p.elapsed * 1000);
      if (timingSamplesRef.current.length > 30) timingSamplesRef.current.shift();

      // Run adversarial check — need at least 5 vectors for meaningful comparison
      if (baselineVectorRef.current && recentVectorsRef.current.length >= 5) {
        const envelope = computeEnvelope(recentVectorsRef.current);
        const waldoInput: WaldoInput = {
          currentEdnaVector: weighted,
          baselineEdnaVector: baselineVectorRef.current,
          ednaEnvelope: envelope,
          currentModes: weighted.slice(0, 6),
          baselineModes: baselineVectorRef.current.slice(0, 6),
          recentVectors: recentVectorsRef.current,
          currentTimingMs: timingSamplesRef.current.slice(-5),
          baselineTimingMs: timingSamplesRef.current.slice(0, -5),
          ednaSimilarity: cosSim(weighted, baselineVectorRef.current),
          chladniSimilarity: cosSim(weighted.slice(0, 6), baselineVectorRef.current.slice(0, 6)),
          psychoSimilarity: cosSim(weighted.slice(6), baselineVectorRef.current.slice(6)),
        };

        const round = runWaldoRound(waldoInput, 0, waldoCertaintyRef.current);
        waldoCertaintyRef.current = round.identityCertainty;
        setWaldoCertainty(round.identityCertainty);

        // Count how many attacks succeeded
        const successCount = round.attacks.filter(a => a.attackSucceeded).length;

        // ≥3 attacks must succeed to pause (stricter — avoids false positives from natural drift)
        if (successCount >= 3) {
          if (!chainPaused) {
            setChainPaused(true);
            console.warn(`[Waldo-Guard] ⚠ CHAIN PAUSED — ${successCount}/5 attacks succeeded, certainty: ${(round.identityCertainty * 100).toFixed(1)}% — possible user switch`);
            storeHashCnsa("0x0000000000000000000000000000000000000000",
              `waldo-pause|attacks:${successCount}|certainty:${round.identityCertainty.toFixed(4)}|${now}`
            ).catch(() => {});
          }
          return; // Don't sign while paused
        } else if (chainPaused && successCount === 0 && round.identityCertainty > 0.95) {
          setChainPaused(false);
          waldoCertaintyRef.current = 1;
          console.log(`[Waldo-Guard] ✓ CHAIN RESUMED — original user detected, certainty: ${(round.identityCertainty * 100).toFixed(1)}%`);
          storeHashCnsa("0x0000000000000000000000000000000000000000",
            `waldo-resume|certainty:${round.identityCertainty.toFixed(4)}|${now}`
          ).catch(() => {});
        }
      }

      // If chain is paused, don't sign
      if (chainPaused) return;

      const signalSummary = weighted.slice(0, 6).map(v => v.toFixed(3)).join("|");
      
      // Include device hardware DNA + IP in every signature
      const deviceDna = deviceDnaRef.current || "pending";
      const deviceIp = deviceIpRef.current || "unknown";
      const payload = `identity-formation|dev:${deviceDna.slice(0, 16)}|ip:${deviceIp}|ev:${p.events}|t:${p.elapsed.toFixed(1)}|sig:${signalSummary}|waldo:${waldoCertaintyRef.current.toFixed(4)}|${now}`;
      
      // Refine baseline with gentle blend (original user keeps improving baseline)
      if (baselineVectorRef.current) {
        baselineVectorRef.current = baselineVectorRef.current.map((v, i) => v * 0.95 + weighted[i] * 0.05);
      }

      // Fire-and-forget — non-blocking
      storeHashCnsa("0x0000000000000000000000000000000000000000", payload).then(res => {
        if (res.success) {
          console.log(`[Genesis-3s] ✓ Device-bound snapshot: ${res.sigHash?.slice(0, 16)} | dev:${deviceDna.slice(0, 8)}… ip:${deviceIp} | waldo:${(waldoCertaintyRef.current * 100).toFixed(0)}% (0 gas)`);
        }
      }).catch(() => {});
    }, 3000);
    return () => clearInterval(iv);
  }, [ready, chainPaused]);

  // ── AUTO VISIT: Record a Genesis visit automatically after 5s ──
  // No user interaction needed — just having the app open is enough.
  // Uses whatever passive signals EDNA has collected by then.
  useEffect(() => {
    if (!ready || autoVisitRef.current) return;
    const timer = setTimeout(() => {
      if (autoVisitRef.current) return;
      const e = ednaRef.current;
      if (!e) return;
      autoVisitRef.current = true;
      const p = e.getHumanProof();
      const weighted = getWeightedVector(p.signals);
      const raw = getRawVector(p.signals);
      const updated = recordVisit(weighted, raw, p.elapsed);
      setGenesisProtocol(updated);
      visitRecordedRef.current = true;
    }, 5000); // 5s — enough for passive signal collection
    return () => clearTimeout(timer);
  }, [ready]);

  // Identity state
  const [identityState, setIdentityState] = useState<IdentityState>("scanning");
  const [userName, setUserName] = useState("");
  const [matchScore, setMatchScore] = useState(0);
  const [matchType, setMatchType] = useState("");
  const [knownCount, setKnownCount] = useState(0);

  useEffect(() => {
    setKnownCount(loadVault().length);
  }, []);

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "/edna.js";
    script.onload = () => {
      const instance = new (window as any).EDNA();
      instance.observe(document);
      ednaRef.current = instance;
      setReady(true);
    };
    document.head.appendChild(script);
    return () => { ednaRef.current?.destroy(); script.remove(); };
  }, []);

  const evaluateCrystallization = useCallback((sig: EDNASignals, elapsed: number, totalEvents: number) => {
    const sigVals = Object.values(sig).filter((v): v is number => typeof v === "number");
    const activeCount = sigVals.filter(v => v > 0.35).length;
    const coreCount = CORE_KEYS.filter(k => typeof sig[k] === "number" && sig[k]! > 0.45).length;
    const meanConfVal = sigVals.length ? Math.round((sigVals.reduce((a, b) => a + b, 0) / sigVals.length) * 100) : 0;

    const weighted = getWeightedVector(sig);

    // ── Post-crystallization continuous learning ──
    // After identity is locked, keep refining the stored vector every ~10 polls
    // so recognition improves over time
    if (identityLockedRef.current) {
      learningCountRef.current++;
      if (learningCountRef.current % 10 === 0 && activeCount >= MIN_ACTIVE_SIGNALS) {
        const vault = loadVault();
        let bestIdx = -1, bestScore = 0;
        for (let i = 0; i < vault.length; i++) {
          if (!vault[i].weightedVector) continue;
          const sim = cosSim(weighted, vault[i].weightedVector);
          if (sim > bestScore) { bestScore = sim; bestIdx = i; }
        }
        if (bestIdx >= 0 && bestScore >= MATCH_THRESHOLD) {
          // Adaptive blend: 85% existing + 15% new observation (gentle refinement)
          const entry = vault[bestIdx];
          entry.weightedVector = entry.weightedVector.map((v, i) => v * 0.85 + weighted[i] * 0.15);
          entry.rawVector = getRawVector(sig);
          entry.lastSeen = Date.now();
          saveVault(vault);
          // Sign learning refinement via GaslessText (0 gas, Web4)
          signLearningRefinement(entry.name, weighted, bestScore);
          // Update match score to reflect improved confidence
          setMatchScore(bestScore);
        }
      }
      // Update requirements display even after crystallization
      setRequirements(r => ({
        ...r,
        timeSec: Math.floor(elapsed),
        eventCount: totalEvents,
        activeCount,
        coreCount,
        meanConfValue: meanConfVal,
      }));
      return;
    }

    const snaps = snapshotsRef.current;
    snaps.push(weighted);
    if (snaps.length > 30) snaps.shift();

    let consecutive = 0;
    if (snaps.length >= 2) {
      for (let i = snaps.length - 1; i >= 1; i--) {
        if (cosSim(snaps[i], snaps[i - 1]) >= STABILITY_THRESHOLD) consecutive++;
        else break;
      }
    }
    setStableCount(consecutive);

    const elSec = Math.floor(elapsed);
    const reqTime = elSec >= MIN_TIME_SEC;
    const reqEvents = totalEvents >= MIN_EVENTS;
    const reqActive = activeCount >= MIN_ACTIVE_SIGNALS;
    const reqCore = coreCount >= MIN_CORE_SIGNALS;
    const reqMean = meanConfVal >= Math.round(MIN_MEAN_CONFIDENCE * 100);
    const reqStable = consecutive >= STABILITY_SNAPSHOTS;

    setRequirements({
      time: reqTime, timeSec: elSec,
      events: reqEvents, eventCount: totalEvents,
      activeSignals: reqActive, activeCount,
      coreSignals: reqCore, coreCount,
      meanConf: reqMean, meanConfValue: meanConfVal,
      stable: reqStable, stableCount: consecutive,
    });

    if (reqTime && reqEvents && reqActive && reqCore && reqMean && reqStable) {
      setPhase("crystallized");
      identityLockedRef.current = true;
      const result = resolveIdentity(sig, weighted);
      setIdentityState(result.state);
      setUserName(result.name);
      setMatchScore(result.matchScore);
      setMatchType(result.matchType);
      setKnownCount(result.knownCount);

      // Genesis visit already recorded automatically on app open (autoVisitRef)
    } else if (reqTime && reqEvents && reqActive) {
      setPhase("stabilizing");
    } else if (totalEvents >= 50 && Object.keys(sig).length >= 4) {
      setPhase("forming");
    } else {
      setPhase("collecting");
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    const iv = setInterval(() => {
      if (!ednaRef.current) return;
      const p = ednaRef.current.getHumanProof();
      const m = ednaRef.current.getModes();
      const f = ednaRef.current.getForceField();
      setProof(p);
      setModes(m);
      setField(f);
      evaluateCrystallization(p.signals, p.elapsed, p.events);
    }, 500);
    return () => clearInterval(iv);
  }, [ready, evaluateCrystallization]);

  // ── FAST SEARCH MODE: 100ms Waldo checks when chain is broken ──
  // System 1 scans at 10x/sec to re-confirm the device user ASAP
  useEffect(() => {
    if (!ready || !searchMode) return;
    console.log("[EDNA] 🔍 Search mode ACTIVATED — 100ms fast Waldo polling");
    const iv = setInterval(() => {
      const e = ednaRef.current;
      if (!e) return;
      const p = e.getHumanProof();
      if (p.events < 5) return;
      const weighted = getWeightedVector(p.signals);

      if (!baselineVectorRef.current || recentVectorsRef.current.length < 3) return;

      const envelope = computeEnvelope(recentVectorsRef.current);
      const waldoInput: WaldoInput = {
        currentEdnaVector: weighted,
        baselineEdnaVector: baselineVectorRef.current,
        ednaEnvelope: envelope,
        currentModes: weighted.slice(0, 6),
        baselineModes: baselineVectorRef.current.slice(0, 6),
        recentVectors: recentVectorsRef.current,
        currentTimingMs: timingSamplesRef.current.slice(-5),
        baselineTimingMs: timingSamplesRef.current.slice(0, -5),
        ednaSimilarity: cosSim(weighted, baselineVectorRef.current),
        chladniSimilarity: cosSim(weighted.slice(0, 6), baselineVectorRef.current.slice(0, 6)),
        psychoSimilarity: cosSim(weighted.slice(6), baselineVectorRef.current.slice(6)),
      };

      const round = runWaldoRound(waldoInput, 0, waldoCertaintyRef.current);
      waldoCertaintyRef.current = round.identityCertainty;
      setWaldoCertainty(round.identityCertainty);

      const successCount = round.attacks.filter(a => a.attackSucceeded).length;

      // User re-confirmed: 0 attacks succeed + high certainty
      if (successCount === 0 && round.identityCertainty > 0.90) {
        if (chainPaused) {
          setChainPaused(false);
          waldoCertaintyRef.current = 1;
          console.log(`[EDNA] ✓ SEARCH MODE: User RE-CONFIRMED — certainty: ${(round.identityCertainty * 100).toFixed(1)}%`);
          storeHashCnsa("0x0000000000000000000000000000000000000000",
            `waldo-search-confirm|certainty:${round.identityCertainty.toFixed(4)}|${Date.now()}`
          ).catch(() => {});
        }
      }
    }, 100); // 100ms = 10 checks/second
    return () => {
      clearInterval(iv);
      console.log("[EDNA] 🔍 Search mode DEACTIVATED");
    };
  }, [ready, searchMode, chainPaused]);

  const getClassColor = useCallback((classification: string) => {
    switch (classification) {
      case "human": return "hsl(160, 100%, 40%)";
      case "likely_human": return "hsl(160, 70%, 50%)";
      case "uncertain": return "hsl(45, 90%, 55%)";
      case "likely_bot": return "hsl(20, 80%, 50%)";
      case "bot": return "hsl(0, 70%, 50%)";
      default: return "hsl(220, 10%, 40%)";
    }
  }, []);

  return {
    proof, modes, field, ready, getClassColor,
    phase, requirements, stableCount,
    identityState, userName, matchScore, matchType, knownCount,
    ednaInstance: ednaRef.current,
    genesisProtocol,
    chainPaused, waldoCertainty,
    searchMode, setSearchMode,
  };
}
