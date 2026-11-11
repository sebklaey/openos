/**
 * EDNA ID — Chladni Chain: a persistent, privacy-first human continuity layer.
 *
 * Not just another bot detector — a trust layer between human, device, and AI
 * (EDNA-2-SPEC.md). Built on top of the EDNA-1 Sensoric Engine.
 *
 * Three pillars:
 *   1. Human Sensoric over time  — three memory layers (live / session / long-term);
 *      the AI compares the human with their OWN past, not a universal template.
 *   2. Continuous bot detection  — verification expires; segments must grow organically;
 *      replay rejected (counter + prevHash + device-key signature); chain-level
 *      uniformity signature. (Chain makes attacks continuously expensive — the
 *      behavioral scorers and challenges do the actual detection. See spec §0.)
 *   3. EDNA ID — same human       — genesis binds handle + device keypair; identity
 *      confidence is a measured, honest curve; new device = new EDNA ID by design.
 *
 * Architecture invariants (spec §2.4, §3, §4):
 *   - Adaptive bundling: micro-events accumulate in memory; segments batch them;
 *     CHECKPOINTS every N segments commit intervals (O(N/16) verification cost).
 *   - Historical truth is append-only and signed; the memory model is replaceable
 *     and never rewrites history.
 *   - Device binding via ECDSA-P256 keypair (private key non-extractable). The chain
 *     stores only the public-key fingerprint. Revocation = key destruction.
 *   - Resume after pause = stored reference + freshly aggregated behavior vs
 *     threshold — NEVER the last hash alone.
 *   - Wall-clock time never enters the chain (relative session offsets only).
 *   - Nothing leaves the device except consent-gated hash exports (profile-hash.js).
 *
 * Copyright (c) 2026 Sebastian Kläy (@sebklaey) — EPCAL-1.0
 * EDNA ID — main live production; engine evaluation free, product usage paid (EPCAL-1.0).
 */

(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.EDNAIDChain = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var VERIFIED = "human_verified";
  var FULL_CONFIDENCE = 0.999;
  var CHECKPOINT_INTERVAL = 16;
  // EDNA identity enrollment: the chain must accumulate at least 3 minutes of
  // FULL human verification before an identity anchor can be sealed.
  var ENROLL_MIN_MS = 180000;

  var cryptoApi =
    typeof crypto !== "undefined" && crypto.subtle ? crypto : null;
  if (!cryptoApi) {
    throw new Error(
      "EDNAIDChain requires WebCrypto (crypto.subtle). Use a modern browser or Node >= 19."
    );
  }

  function te(s) {
    return new TextEncoder().encode(s);
  }

  async function sha256Hex(text) {
    var d = await cryptoApi.subtle.digest("SHA-256", te(text));
    var b = new Uint8Array(d);
    var h = "";
    for (var i = 0; i < b.length; i++) h += b[i].toString(16).padStart(2, "0");
    return h;
  }

  function bufToHex(buf) {
    var b = new Uint8Array(buf);
    var h = "";
    for (var i = 0; i < b.length; i++) h += b[i].toString(16).padStart(2, "0");
    return h;
  }

  function hexToBytes(hex) {
    var b = new Uint8Array(hex.length / 2);
    for (var i = 0; i < b.length; i++)
      b[i] = parseInt(hex.substr(i * 2, 2), 16);
    return b;
  }

  async function importVerifyKey(publicJwk) {
    return cryptoApi.subtle.importKey(
      "jwk",
      publicJwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );
  }

  async function signHex(privateKey, text) {
    var sig = await cryptoApi.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      privateKey,
      te(text)
    );
    return bufToHex(sig);
  }

  async function verifyHex(publicJwk, text, sigHex) {
    try {
      var key = await importVerifyKey(publicJwk);
      return await cryptoApi.subtle.verify(
        { name: "ECDSA", hash: "SHA-256" },
        key,
        hexToBytes(sigHex),
        te(text)
      );
    } catch (e) {
      return false;
    }
  }

  // RFC 4648 base32hex (lowercase) — display form of the EDNA ID.
  var B32 = "0123456789abcdefghijklmnopqrstuv";
  function base32hex(bytes) {
    var out = "";
    var buf = 0;
    var bits = 0;
    for (var i = 0; i < bytes.length; i++) {
      buf = (buf << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) {
        out += B32[(buf >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) out += B32[(buf << (5 - bits)) & 31];
    return out;
  }

  function quantSignals(signals) {
    var out = {};
    var keys = Object.keys(signals || {}).sort();
    for (var i = 0; i < keys.length; i++) {
      out[keys[i]] = Math.round(signals[keys[i]] * 100) / 100;
    }
    return out;
  }

  function meanSignal(list) {
    var acc = {};
    var n = list.length;
    for (var i = 0; i < n; i++) {
      var keys = Object.keys(list[i]);
      for (var j = 0; j < keys.length; j++) {
        acc[keys[j]] = (acc[keys[j]] || 0) + list[i][keys[j]];
      }
    }
    var out = {};
    var ks = Object.keys(acc).sort();
    for (var k = 0; k < ks.length; k++)
      out[ks[k]] = Math.round((acc[ks[k]] / n) * 100) / 100;
    return out;
  }

  function overlap(a, b, tolerance) {
    var tol = tolerance == null ? 0 : tolerance; // quantized-unit tolerance for resume matching
    var sa = a && a.signals ? a.signals : a || {};
    var sb = b && b.signals ? b.signals : b || {};
    var keys = Object.keys(sa).filter(function (k) { return k in sb; });
    var match = 0;
    for (var i = 0; i < keys.length; i++) {
      if (Math.abs(sa[keys[i]] - sb[keys[i]]) <= tol + 0.0001) match++;
    }
    return {
      matchingChannels: match,
      totalChannels: keys.length,
      match: keys.length ? match / keys.length : 0,
    };
  }

  // Canonical serializer for hashing: objects → sorted "k=v;k=v" (nested
  // recursively), arrays → joined elements. Plain Array.join() would render
  // objects as "[object Object]", silently excluding them from the hash.
  function canon(x) {
    if (x == null) return "-";
    if (Array.isArray(x)) return x.map(canon).join(",");
    if (typeof x === "object") {
      return Object.keys(x)
        .sort()
        .map(function (k) { return k + "=" + canon(x[k]); })
        .join(";");
    }
    return String(x);
  }

  function patternDiff(a, b) {    var keys = Object.keys(b).filter(function (k) { return k in a; });
    var changed = 0;
    var moves = {};
    for (var i = 0; i < keys.length; i++) {
      if (Math.round(a[keys[i]] * 100) !== Math.round(b[keys[i]] * 100)) {
        changed++;
        moves[keys[i]] = Math.round((b[keys[i]] - a[keys[i]]) * 100) / 100;
      }
    }
    return { channelsChanged: changed, totalChannels: keys.length, moves: moves };
  }

  /**
   * Create a Chladni Chain (EDNA ID layer).
   *
   * @param {object} [opts]
   *   segmentCap        micro-block cap per segment (default 256)
   *   windowSize        rolling window segments — Layer 2 AI memory (default 64)
   *   checkpointEvery   segments per cryptographic checkpoint (default 16)
   *   overlapThreshold  resume match threshold vs vault (default 0.85)
   *   pauseMs           interaction gap that closes a segment (default 30000)
   *   now               clock injection for tests (default Date.now)
   */
  function createChain(opts) {
    opts = opts || {};
    var segmentCap = opts.segmentCap || 256;
    var windowSize = opts.windowSize || 64;
    var checkpointEvery = opts.checkpointEvery || CHECKPOINT_INTERVAL;
    var overlapThreshold = opts.overlapThreshold != null ? opts.overlapThreshold : 0.85;
    var pauseMs = opts.pauseMs != null ? opts.pauseMs : 30000;
    var maxSegmentMs = opts.maxSegmentMs != null ? opts.maxSegmentMs : 30000;
    var now = opts.now || function () { return Date.now(); };

    // ── device identity: ECDSA-P256 keypair (spec §4) ──
    var devicePrivateKey = null;  // non-extractable; destroyed on revoke
    var devicePublicJwk = null;   // exportable; fingerprint goes into the chain
    var deviceKeyId = null;       // sha256(pubJwk)[0:16]

    var handleCommit = null;      // device-key signature over handle binding
    var genesisHash = null;
    var ednaId = null;
    var head = "0".repeat(64);
    var counter = 0;
    var sessionStart = null;
    var lastEventAt = null;
    var sessions = 0;

    // Layer 1 — live accumulation
    var openMicro = [];
    var openPatterns = [];
    var openSince = null;
    var openChallengeRef = null;
    var liveConfidencePath = [];

    // Layer 2 — session memory (anchored rolling window)
    var rollingWindow = [];

    // Layer 3 — long-term: append-only historical truth + replaceable model
    var chainLog = [];            // every closed segment (local only)
    var checkpoints = [];         // cryptographic checkpoints (spec §2.4)
    var genesisPattern = null;    // the user's historical anchor (own past)
    var vault = null;             // memory model: { signals } incremental mean
    var vaultCount = 0;

    var lastVerification = "none";
    var pausedFor = 0;

    // ── EDNA identity enrollment state (edna_identity_create / _verify) ──
    var verifiedMs = 0;        // verified dwell accumulated since genesis
    var verifyStreak = 0;      // consecutive 100% pattern matches
    var identityBlock = null;  // device-signed anchor { blockHash, sig, vaultDigest, atSegment, verifiedMs }
    var identityAuth = null;   // granted after 3× 100% verify: { handle, ednaId, at, chainHead }
    var identityLogins = 0;    // successful EDNA ID logins — each one grows the chain
    var lastLoginGrowthAt = 0; // throttle: ≥10 s between login-growth segments

    function isFullVerification(proof) {
      return (
        proof &&
        proof.classification === VERIFIED &&
        // 1e-9 epsilon: the engine's 99.9% cap is stored as 0.99899999… (float
        // artifact of the 0–1 rescale); an exact >= would never match it.
        (proof.confidence == null || proof.confidence >= FULL_CONFIDENCE - 1e-9)
      );
    }

    function segmentMeta(seg) {
      return [
        seg.counter,
        seg.prevHash,
        canon(seg.pattern),
        seg.proofStatus,
        canon(seg.emergence),
        seg.challengeRef || "-",
        seg.deviceKeyId,
        seg.timestamp,
      ].join("|");
    }

    async function maybeCheckpoint() {
      if (counter % checkpointEvery !== 0 || counter === 0) return null;
      var idx = checkpoints.length;
      var since = idx === 0 ? 1 : checkpoints[idx - 1].segmentTo + 1;
      var parts = [];
      for (var i = 0; i < chainLog.length; i++) {
        if (chainLog[i].counter >= since) parts.push(chainLog[i].hash);
      }
      var intervalHash = await sha256Hex("edna2|interval|" + parts.join("|"));
      var cp = {
        index: idx,
        prevCheckpoint: idx === 0 ? "0".repeat(64) : checkpoints[idx - 1].hash,
        intervalHash: intervalHash,
        segmentFrom: since,
        segmentTo: counter,
      };
      cp.hash = await sha256Hex(
        "edna2|checkpoint|" +
          [cp.index, cp.prevCheckpoint, cp.intervalHash, cp.segmentFrom, cp.segmentTo].join("|")
      );
      cp.sig = await signHex(devicePrivateKey, cp.hash);
      cp.deviceKeyId = deviceKeyId;
      checkpoints.push(cp);
      return cp;
    }

    async function closeSegment(reason, challengeRef) {
      if (openMicro.length === 0) return null;
      var pattern = meanSignal(openPatterns);
      var confs = openMicro.map(function (m) { return m.confidence; });
      var firstCross = -1;
      for (var i = 0; i < confs.length; i++) {
        if (confs[i] >= FULL_CONFIDENCE) { firstCross = i; break; }
      }
      var stableRun = 0, run = 0;
      for (var j = 0; j < confs.length; j++) {
        run = confs[j] >= FULL_CONFIDENCE ? run + 1 : 0;
        if (run > stableRun) stableRun = run;
      }
      var seg = {
        counter: counter + 1,
        prevHash: head,
        pattern: pattern,
        proofStatus: challengeRef
          ? "challenge_passed"
          : lastVerification === "resumed"
          ? "resumed"
          : "verified",
        emergence: {
          events: openMicro.length,
          firstCross: firstCross,
          ramp: firstCross > 0
            ? Math.round(((confs[firstCross] - confs[0]) / firstCross) * 10000) / 10000
            : 1,
          stableRun: stableRun,
        },
        challengeRef: challengeRef || openChallengeRef || null,
        deviceKeyId: deviceKeyId,
        timestamp: openSince - sessionStart,
        closedReason: reason,
      };
      seg.hash = await sha256Hex("edna2|segment|" + segmentMeta(seg));
      seg.sig = await signHex(devicePrivateKey, seg.hash);

      counter = seg.counter;
      head = seg.hash;
      chainLog.push(seg);
      rollingWindow.push(seg);
      if (rollingWindow.length > windowSize) rollingWindow.shift();

      if (!genesisPattern) genesisPattern = pattern; // historical anchor: own past

      if (seg.proofStatus !== "stalled") {
        var keys = Object.keys(pattern);
        if (!vault) vault = { signals: {} };
        for (var k = 0; k < keys.length; k++) {
          var prev = vault.signals[keys[k]];
          vault.signals[keys[k]] =
            prev == null
              ? pattern[keys[k]]
              : Math.round((prev + (pattern[keys[k]] - prev) / (vaultCount + 1)) * 100) / 100;
        }
        vaultCount++;
      }

      openMicro = [];
      openPatterns = [];
      openSince = null;
      openChallengeRef = null;
      lastVerification = "verified";

      await maybeCheckpoint();
      return seg;
    }

    var chain = {
      /** Genesis: enroll handle, generate device keypair, anchor first segment. */
      genesis: async function (handle, proof) {
        if (genesisHash) throw new Error("genesis: chain already initialized");
        if (!handle) throw new Error("genesis: handle required");
        var kp = await cryptoApi.subtle.generateKey(
          { name: "ECDSA", namedCurve: "P-256" },
          false, // non-extractable private key
          ["sign", "verify"]
        );
        devicePrivateKey = kp.privateKey;
        devicePublicJwk = await cryptoApi.subtle.exportKey("jwk", kp.publicKey);
        var pubTxt = JSON.stringify(devicePublicJwk);
        deviceKeyId = (await sha256Hex("edna2|keyid|" + pubTxt)).substr(0, 16);
        var norm = String(handle).trim().toLowerCase();
        handleCommit = await signHex(
          devicePrivateKey,
          "edna2|handle|" + norm + "|" + deviceKeyId
        );
        sessionStart = now();
        sessions = 1;
        if (proof && isFullVerification(proof)) {
          openMicro.push({ confidence: proof.confidence });
          openPatterns.push(quantSignals(proof.signals));
          openSince = sessionStart;
          lastEventAt = sessionStart;
          liveConfidencePath.push(proof.confidence);
        }
        var g = await closeSegment("genesis");
        if (!g) {
          // No verified micro-block yet (proof missing / not full verification):
          // anchoring a trust root over zero verified behavior would be an empty
          // anchor — refuse with an actionable error instead of crashing.
          throw new Error(
            "genesis: no human verification standing (needs " + VERIFIED +
            " at confidence ≥ " + FULL_CONFIDENCE + ") — interact organically and retry"
          );
        }
        genesisHash = g.hash;
        var idDigest = await sha256Hex("edna2|id|" + genesisHash + "|" + handleCommit);
        ednaId = "edna1:" + base32hex(hexToBytes(idDigest)).substr(0, 26);
        return { ednaId: ednaId, deviceKeyId: deviceKeyId, genesisHash: genesisHash };
      },

      /** Feed one engine proof { classification, confidence, signals }. */
      feed: async function (proof) {
        if (!genesisHash) throw new Error("feed: call genesis() first");
        if (!devicePrivateKey)
          throw new Error("feed: no device private key — imported chains are verify-only; device change requires a new genesis (new EDNA ID)");
        var t = now();
        if (sessionStart == null) { sessionStart = t; sessions++; }
        if (lastEventAt != null && t - lastEventAt > pauseMs && openMicro.length > 0) {
          await closeSegment("pause");
          pausedFor = t - lastEventAt;
        }
        var prevEventAt = lastEventAt;
        lastEventAt = t;
        // Enrollment clock: verified dwell accumulates ONLY while the engine
        // reports full human verification, and one feed() call adds at most
        // 2 s — a pause or one lucky long gap never builds identity time.
        if (isFullVerification(proof) && prevEventAt != null && t > prevEventAt) {
          verifiedMs += Math.min(t - prevEventAt, 2000);
        }
        liveConfidencePath.push(proof ? proof.confidence : 0);
        if (liveConfidencePath.length > 300) liveConfidencePath.shift();
        if (!isFullVerification(proof)) {
          if (openMicro.length > 0) await closeSegment("verification_lost");
          lastVerification = "stalled";
          return { advanced: false, verification: "stalled" };
        }
        if (openMicro.length === 0) openSince = t;
        openMicro.push({ confidence: proof.confidence });
        openPatterns.push(quantSignals(proof.signals));
        if (openMicro.length >= segmentCap || t - openSince > maxSegmentMs)
          await closeSegment(openMicro.length >= segmentCap ? "cap" : "interval");
        return { advanced: true, verification: "verified", openBlocks: openMicro.length };
      },

      /**
       * Resume gate (spec §5) — NEVER the last hash alone. Compares the stored
       * reference vault against freshly aggregated behavior (pass an aggregated
       * proof/window of the new burst, not a single event).
       */
      verifyResume: async function (liveAggregatedWindow) {
        if (!vault) return { match: 0, threshold: overlapThreshold, resume: "no_vault" };
        // Toleranced overlap: quantized means must be CLOSE, not bit-identical —
        // a human is never their own exact copy twice.
        var o = overlap(liveAggregatedWindow, vault.signals, 0.05);
        if (o.match >= overlapThreshold) {
          lastVerification = "resumed";
          return { match: o.match, threshold: overlapThreshold, resume: "ok" };
        }
        lastVerification = "stalled";
        return { match: o.match, threshold: overlapThreshold, resume: "challenge_required" };
      },

      /** Weave a v1.3 challenge result into the chain. */
      weaveChallenge: async function (challengeId, proof) {
        if (!genesisHash) throw new Error("weaveChallenge: call genesis() first");
        if (!devicePrivateKey)
          throw new Error("weaveChallenge: no device private key (verify-only chain)");
        if (!challengeId) throw new Error("weaveChallenge: challengeId required");
        if (proof) {
          if (!isFullVerification(proof)) {
            lastVerification = "stalled";
            return { woven: false };
          }
          if (openMicro.length === 0) openSince = now();
          openMicro.push({ confidence: proof.confidence });
          openPatterns.push(quantSignals(proof.signals));
        }
        await closeSegment("challenge", String(challengeId).substr(0, 16));
        lastVerification = "verified";
        return { woven: true };
      },

      // ── EDNA identity enrollment (edna_identity_create / edna_identity_verify) ──
      /** Pure status — works on-device AND on verify-only imported chains. */
      enrollStatus: function () {
        return {
          genesis: !!genesisHash,
          ednaId: ednaId,
          deviceKeyId: deviceKeyId,
          verifiedMs: verifiedMs,
          requiredMs: ENROLL_MIN_MS,
          remainingMs: Math.max(0, ENROLL_MIN_MS - verifiedMs),
          ready: !!genesisHash && verifiedMs >= ENROLL_MIN_MS,
          identity: identityBlock
            ? { blockHash: identityBlock.blockHash, atSegment: identityBlock.atSegment, verifiedMs: identityBlock.verifiedMs }
            : null,
          authenticated: !!identityAuth,
          identityLogins: identityLogins,
        };
      },

      /**
       * Seal the on-device identity anchor (edna_identity_create). REQUIRES the
       * device private key — the signed block can only ever be created on the
       * user's own device. The chain must have accumulated ≥ ENROLL_MIN_MS of
       * full human verification since genesis (~3+ minutes of organic
       * Chladni-pattern hash-chain growth, adaptive bundling included).
       */
      enrollIdentity: async function () {
        if (!genesisHash) throw new Error("enrollIdentity: call genesis() first");
        if (!devicePrivateKey)
          throw new Error("enrollIdentity: no device private key — the identity anchor must be sealed on the user's device (imported chains are verify-only)");
        if (verifiedMs < ENROLL_MIN_MS)
          return { status: "building", verifiedMs: verifiedMs, requiredMs: ENROLL_MIN_MS, remainingMs: ENROLL_MIN_MS - verifiedMs, note: "keep interacting — the Chladni chain needs ≥3 minutes of full human verification before an identity can be sealed" };
        if (identityBlock)
          return { status: "created", ednaId: ednaId, deviceKeyId: deviceKeyId, blockHash: identityBlock.blockHash, atSegment: identityBlock.atSegment, verifiedMs: identityBlock.verifiedMs, alreadySealed: true };
        var vaultDigest = await sha256Hex("edna2|vault|" + canon(vault ? vault.signals : {}));
        var blockHash = await sha256Hex(["edna2|identity|", ednaId, handleCommit, head, vaultDigest].join("|"));
        identityBlock = {
          blockHash: blockHash,
          sig: await signHex(devicePrivateKey, blockHash),
          vaultDigest: vaultDigest,
          atSegment: counter,
          verifiedMs: verifiedMs,
        };
        return { status: "created", ednaId: ednaId, deviceKeyId: deviceKeyId, blockHash: blockHash, atSegment: counter, verifiedMs: verifiedMs, requiredMs: ENROLL_MIN_MS };
      },

      /** Verify the sealed identity block against the device public key. */
      verifyIdentityBlock: async function () {
        if (!identityBlock) return { ok: false, reason: "no identity block — call enrollIdentity() on the user's device first" };
        if (!devicePublicJwk) return { ok: false, reason: "no device public key in this chain state" };
        var ok = await verifyHex(devicePublicJwk, identityBlock.blockHash, identityBlock.sig);
        return { ok: ok, blockHash: identityBlock.blockHash, deviceKeyId: deviceKeyId };
      },

      /**
       * Identity verify (edna_identity_verify): matches a presented handle
       * against the device-signed handle commitment AND the current live
       * Chladni pattern against the account vault. Only a 100% channel match
       * counts; THREE consecutive 100% matches authenticate the session into
       * the EDNA ID account (identityAuth = the "login"). Any miss resets the
       * streak — verification is continuous, not one-shot.
       */
      verifyIdentity: async function (handle, liveAggregatedWindow) {
        if (!genesisHash) return { status: "no_chain", hint: "call genesis() first" };
        if (!devicePublicJwk || !handleCommit) return { err: "no identity anchored — run genesis() first" };
        var norm = String(handle || "").trim().toLowerCase();
        if (!norm) return { err: "handle required" };
        var handleMatch = await verifyHex(devicePublicJwk, "edna2|handle|" + norm + "|" + deviceKeyId, handleCommit);
        var o = vault ? overlap(liveAggregatedWindow, vault.signals, 0.05) : { match: 0, matchingChannels: 0, totalChannels: 0 };
        if (handleMatch && o.match === 1 && o.totalChannels > 0) {
          verifyStreak++;
          // ── successful EDNA ID login: the identity chain keeps growing ──
          // Every authenticated 100% match is woven into the vault and sealed
          // as its own segment, so the chain gets stronger with every login
          // for as long as the user stays active on the device. Growth needs
          // the device key — verify-only imports count the login, the sealing
          // itself always happens on the user's device.
          if (verifyStreak >= 3 || identityAuth) {
            identityLogins++;
            // live chain growth: the matched window is woven into the vault
            // and sealed as its own segment — throttled to one segment per
            // 10 s so verify-polling cannot flood the append-only log.
            var tNow = now();
            try {
              if (tNow - lastLoginGrowthAt >= 10000) {
                lastLoginGrowthAt = tNow;
                if (openMicro.length === 0) openSince = tNow;
                openMicro.push({ confidence: FULL_CONFIDENCE, kind: "identity_login" });
                openPatterns.push(quantSignals(typeof liveAggregatedWindow === "object" && liveAggregatedWindow ? liveAggregatedWindow : {}));
                var loginSeg = await closeSegment("identity_login");
                if (loginSeg) lastVerification = "verified";
              }
            } catch (e) { /* verify-only import: count the login, seal on-device */ }
          }
        } else verifyStreak = 0;
        if (verifyStreak >= 3 && !identityAuth) {
          identityAuth = {
            handle: norm,
            ednaId: ednaId,
            at: new Date(now()).toISOString(),
            chainHead: head,
            basis: "3 consecutive 100% Chladni-pattern matches against the account vault + handle commitment verified",
          };
        }
        return {
          handleMatch: handleMatch,
          match: o.match,
          matchingChannels: o.matchingChannels,
          totalChannels: o.totalChannels,
          streak: verifyStreak,
          requiredStreak: 3,
          authenticated: !!identityAuth,
          identityAuth: identityAuth,
          honestLimit: "Authenticates continuity of THIS device-bound behavioral identity — never a real-world identity by itself.",
        };
      },

      /**
       * Integrity: verify device-key signatures + linkage over the FULL local
       * log (historical truth, spec §2.3) and the checkpoint chain (spec §2.4)
       * for efficient sampled verification of long histories.
       */
      verifyIntegrity: async function (useCheckpointsOnly) {
        var log = chainLog;
        var anchor = "0".repeat(64);
        if (useCheckpointsOnly && checkpoints.length > 0) {
          // efficient mode: verify only segments covered by checkpoints' ranges
          // plus the tail after the last checkpoint — O(N/interval) work.
          // Linkage starts at the last checkpoint hash, not at genesis.
          var from = checkpoints[checkpoints.length - 1].segmentTo + 1;
          log = chainLog.filter(function (s) { return s.counter >= from; });
          anchor = checkpoints[checkpoints.length - 1].hash;
        }
        var prev = genesisHash ? anchor : null;
        for (var i = 0; i < log.length; i++) {
          var seg = log[i];
          if (prev !== null && seg.prevHash !== prev)
            return { integrity: "broken", at: seg.counter, reason: "linkage" };
          var recomputed = await sha256Hex("edna2|segment|" + segmentMeta(seg));
          if (recomputed !== seg.hash)
            return { integrity: "broken", at: seg.counter, reason: "content" };
          if (!(await verifyHex(devicePublicJwk, seg.hash, seg.sig)))
            return { integrity: "broken", at: seg.counter, reason: "signature" };
          prev = seg.hash;
        }
        if (prev !== null && head !== prev)
          return { integrity: "broken", at: "head", reason: "head_mismatch" };
        // checkpoint chain
        var cpPrev = "0".repeat(64);
        for (var c = 0; c < checkpoints.length; c++) {
          var cp = checkpoints[c];
          if (cp.prevCheckpoint !== cpPrev)
            return { integrity: "broken", at: "checkpoint" + c, reason: "cp_linkage" };
          var cpRe = await sha256Hex(
            "edna2|checkpoint|" +
              [cp.index, cp.prevCheckpoint, cp.intervalHash, cp.segmentFrom, cp.segmentTo].join("|")
          );
          if (cpRe !== cp.hash || !(await verifyHex(devicePublicJwk, cp.hash, cp.sig)))
            return { integrity: "broken", at: "checkpoint" + c, reason: "cp_signature" };
          cpPrev = cp.hash;
        }
        return { integrity: "intact", checkpoints: checkpoints.length };
      },

      status: function () {
        return {
          segments: counter,
          checkpoints: checkpoints.length,
          windowSegments: rollingWindow.length,
          counter: counter,
          head: head,
          ednaId: ednaId,
          deviceKeyId: deviceKeyId,
          lastVerification: lastVerification,
          pausedFor: pausedFor,
          sessions: sessions,
          verifiedMs: verifiedMs,
          identityReady: !!genesisHash && verifiedMs >= ENROLL_MIN_MS,
          identityBlock: identityBlock ? identityBlock.blockHash : null,
          identityAuthenticated: !!identityAuth,
        };
      },

      /** Measured confidence curve — research target, not a promise (spec §5). */
      identityConfidence: function () {
        if (!vault) return { confidence: 0, basis: { segments: 0, sessions: 0 } };
        var segFactor = Math.min(1, counter / 120);
        var sesFactor = Math.min(1, sessions / 5);
        var challengePasses = 0;
        for (var i = 0; i < chainLog.length; i++) {
          if (chainLog[i].proofStatus === "challenge_passed") challengePasses++;
        }
        var chFactor = Math.min(1, challengePasses / 3);
        var conf = 0.85 + 0.10 * segFactor + 0.03 * sesFactor + 0.02 * chFactor;
        conf = Math.min(0.999, Math.round(conf * 1000) / 1000);
        return {
          confidence: conf,
          basis: {
            segments: counter,
            sessions: sessions,
            challengePasses: challengePasses,
            note: "Measured curve — 99%+ is a research target pending long-term studies (spec §0)",
          },
        };
      },

      // ── Memory layers (spec §2) ──
      memory: {
        /** Layer 1 — live: the emergence of recognition, second by second. */
        live: function () {
          var open = openMicro.length;
          return {
            openMicroBlocks: open,
            confidencePath: liveConfidencePath.slice(-60),
            current: liveConfidencePath.length
              ? liveConfidencePath[liveConfidencePath.length - 1]
              : 0,
            emerging: open > 0 && lastVerification === "verified",
          };
        },
        /** Layer 2 — session: deltas across the anchored rolling window. */
        session: function () {
          var deltas = [];
          for (var i = 1; i < rollingWindow.length; i++) {
            var d = patternDiff(rollingWindow[i - 1].pattern, rollingWindow[i].pattern);
            deltas.push({
              from: rollingWindow[i - 1].counter,
              to: rollingWindow[i].counter,
              channelsChanged: d.channelsChanged,
              totalChannels: d.totalChannels,
              moves: d.moves,
              proofStatus: rollingWindow[i].proofStatus,
              emergence: rollingWindow[i].emergence,
            });
          }
          return { window: deltas.length, segments: counter, deltas: deltas };
        },
        /**
         * Layer 3 — long-term: evolution of the individual pattern against the
         * user's OWN historical anchor (genesis pattern) and the current model.
         */
        longterm: function () {
          if (!genesisPattern || !vault)
            return { ready: false, note: "genesis required" };
          var vsGenesis = patternDiff(genesisPattern, vault.signals);
          return {
            ready: true,
            segments: counter,
            sessions: sessions,
            checkpoints: checkpoints.length,
            evolutionVsOwnPast: vsGenesis,
            driftChannels: vsGenesis.channelsChanged,
            stability: counter > 0 ? 1 - vsGenesis.channelsChanged / Math.max(1, vsGenesis.totalChannels) : 0,
            note: "The human is compared with their own history — not a universal template.",
          };
        },
      },

      /**
       * Local state export (on-device persistence). NO raw signals, NO private
       * key (it lives in the platform keystore), NO plaintext handle.
       */
      exportState: function () {
        if (!genesisHash) throw new Error("exportState: chain not initialized");
        return {
          version: 3,
          head: head,
          counter: counter,
          ednaId: ednaId,
          deviceKeyId: deviceKeyId,
          devicePublicJwk: devicePublicJwk,
          genesisHash: genesisHash,
          handleCommit: handleCommit,
          vault: vault ? { signals: vault.signals } : null,
          vaultCount: vaultCount,
          sessions: sessions,
          genesisPattern: genesisPattern,
          checkpoints: checkpoints,
          chainLog: chainLog,
          rollingWindow: rollingWindow,
          verifiedMs: verifiedMs,
          verifyStreak: verifyStreak,
          identityBlock: identityBlock,
          identityAuth: identityAuth,
          identityLogins: identityLogins,
          lastLoginGrowthAt: lastLoginGrowthAt,
        };
      },

      importState: async function (state) {
        if (!state || state.version !== 3) throw new Error("importState: unsupported state");
        // Continuity without the private key: this device can VERIFY but not
        // EXTEND the chain until a new keypair is bound (device change = new ID).
        devicePublicJwk = state.devicePublicJwk;
        deviceKeyId = state.deviceKeyId;
        head = state.head;
        counter = state.counter;
        ednaId = state.ednaId;
        genesisHash = state.genesisHash;
        handleCommit = state.handleCommit;
        vault = state.vault;
        vaultCount = state.vaultCount || 0;
        sessions = state.sessions || 1;
        genesisPattern = state.genesisPattern;
        checkpoints = state.checkpoints || [];
        chainLog = state.chainLog || [];
        rollingWindow = state.rollingWindow || [];
        verifiedMs = state.verifiedMs || 0;
        verifyStreak = state.verifyStreak || 0;
        identityBlock = state.identityBlock || null;
        identityAuth = state.identityAuth || null;
        identityLogins = state.identityLogins || 0;
        lastLoginGrowthAt = state.lastLoginGrowthAt || 0;
        devicePrivateKey = null; // cannot extend without the original key
        sessionStart = now();
        lastEventAt = null;
        var v = await chain.verifyIntegrity();
        return { imported: v.integrity === "intact", integrity: v, canExtend: false };
      },

      /**
       * Real deletion (spec §4.7): destroy the private key, vault, model, log.
       * Nothing re-derivable afterwards. Historical segments already exported
       * elsewhere cannot be un-transmitted — same semantics as profile-hash.
       */
      revokeAll: function () {
        var n = counter;
        devicePrivateKey = null;
        devicePublicJwk = null;
        deviceKeyId = null;
        handleCommit = null;
        genesisHash = null;
        ednaId = null;
        head = "0".repeat(64);
        counter = 0;
        vault = null;
        vaultCount = 0;
        genesisPattern = null;
        chainLog = [];
        checkpoints = [];
        rollingWindow = [];
        openMicro = [];
        openPatterns = [];
        liveConfidencePath = [];
        lastVerification = "none";
        verifiedMs = 0;
        verifyStreak = 0;
        identityBlock = null;
        identityAuth = null;
        identityLogins = 0;
        lastLoginGrowthAt = 0;
        return { revoked: true, segmentsDestroyed: n };
      },
    };

    return chain;
  }

  return {
    createChain: createChain,
    ENROLL_MIN_MS: ENROLL_MIN_MS,
    VERSION: "2.1.0-draft",
    _internals: { quantSignals: quantSignals, meanSignal: meanSignal, overlap: overlap },
  };
});
