/**
 * EDNA-1: Enhanced Detection & Neural Analysis
 * Behavioral Biometric Human Sensoric Engine for AI
 *
 * Copyright (c) 2026 SEBKLAEY© Agency — Sebastian Kläy (@sebklaey)
 * Licensed under EPCAL-1.0 (EDNA-1 Proprietary Commercial & Acquisition License)
 * https://openos.space
 *
 * IMPORTANT: Any product using this library must display the
 * Human Proof Seal visibly to end users. See LICENSE for details.
 */

(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.EDNA = factory();
  }
})(typeof self !== "undefined" ? self : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // ═══════════════════════════════════════════
  // CORE ENGINE
  // ═══════════════════════════════════════════

  function EDNAEngine() {
    this._sealInterval = null;
    this.intervals = [];
    this.eventTimes = [];
    this.scrollIntervals = [];
    this.moveAngles = [];
    this.moveSpeeds = [];
    this.touchAreas = [];
    this.gyroMagnitudes = [];
    this.scrollVelocities = [];
    this.scrollDirectionChanges = 0;
    this.lastScrollDir = null;
    this.deletionCount = 0;
    this.totalKeyCount = 0;
    this.burstLengths = [];
    this.currentBurst = 0;
    this.burstTimeout = null;
    this.lastEventTime = null;
    this.lastScrollTime = null;
    this.lastMoveTime = null;
    this.lastMoveX = null;
    this.lastMoveY = null;
    this.sessionStart = Date.now();
    this.hasGyro = false;
    this.moveCount = 0;
    this.scrollCount = 0;
    this.smoothedConfidence = 0;
    this.touchDurations = [];
    this.touchStartTime = null;
    this.swipeVelocities = [];
    this.tapPositionsX = [];
    this.tapPositionsY = [];
    this.lastTapTime = 0;
    this.scrollPauses = [];
    this.lastScrollEnd = null;
    this.scrollActive = false;
    this.scrollTimeout = null;
    // Typed event timestamps per channel — the basis for per-channel
    // temporal trends (typing, movement, scrolling, corrections over time).
    this.keyEventTimes = [];
    this.moveEventTimes = [];
    this.scrollEventTimes = [];
    this.correctionEventTimes = [];
    // AI response markers for response pairing (v1.2) — set by the host app
    // whenever the AI answers, so the engine can sense the human's reaction.
    this.aiResponseMarkers = [];
    // Challenge-response state (v1.3) — an independent trust channel that
    // mimics cannot satisfy by copying statistics. Never touches scoring.
    this.challenges = [];
    this._activeChallenge = null;
    this._challengeHandlers = null;
    // Raw provenance samples (v1.5): touch geometry/pressure and wheel-delta
    // shape — the channels that distinguish a finger/trackpad from a mouse
    // or a scripted event stream.
    this.touchRadii = [];
    this.wheelSamples = [];
    // Optional hardware attestation hook (v1.3) — metadata only, set by the
    // host app after a real attestation; the engine never fakes verification.
    this.attestation = null;
    this._handlers = {};
    this._observed = false;
    // Consent layer: nothing may be exported until the user explicitly opted
    // in. A visible Human Proof Seal is attribution, NOT consent.
    this._consent = { granted: false, scope: {}, at: null };
    // WebAuthn hardware gate (v1.5.1): the fifth verification gate. The
    // host app registers the device's passkey credential and calls
    // unlockWebAuthnGate() (user touches Touch ID / Face ID / fingerprint).
    // The engine verifies the assertion locally with WebCrypto; a scripted
    // pipeline cannot produce a valid platform signature.
    this._webauthn = { credential: null, assertion: null };
  }

  // ── Event Recorders ──

  EDNAEngine.prototype.recordTouchStart = function (e) {
    var now = Date.now();
    this.eventTimes.push(now);
    var t = (e.touches && e.touches[0]) || e;
    this.touchStartTime = now;
    if (this.lastEventTime) this.intervals.push(now - this.lastEventTime);
    this.lastEventTime = now;
    if (t.radiusX) {
      this.touchAreas.push(t.radiusX * (t.radiusY || t.radiusX));
      this.touchRadii.push({
        rx: t.radiusX,
        ry: t.radiusY || t.radiusX,
        f: typeof t.force === "number" ? t.force : null,
        t: now,
      });
    } else if (typeof t.force === "number") {
      this.touchRadii.push({ rx: 0, ry: 0, f: t.force, t: now });
    }
    if (t.clientX != null) {
      this.tapPositionsX.push(t.clientX / window.innerWidth);
      this.tapPositionsY.push(t.clientY / window.innerHeight);
    }
    this.lastTapTime = now;
  };

  EDNAEngine.prototype.recordTouchEnd = function () {
    if (this.touchStartTime) {
      this.touchDurations.push(Date.now() - this.touchStartTime);
      this.touchStartTime = null;
    }
  };

  EDNAEngine.prototype.recordScroll = function (e) {
    var now = Date.now();
    this.eventTimes.push(now);
    this.scrollEventTimes.push(now);
    var dir = e.deltaY > 0 ? 1 : -1;
    if (this.lastScrollDir !== null && dir !== this.lastScrollDir)
      this.scrollDirectionChanges++;
    this.lastScrollDir = dir;
    this.scrollVelocities.push(Math.abs(e.deltaY));
    this.wheelSamples.push({
      d: Math.abs(e.deltaY),
      mode: e.deltaMode,
      t: now,
    });
    if (this.lastScrollTime)
      this.scrollIntervals.push(now - this.lastScrollTime);
    this.lastScrollTime = now;
    this.scrollCount++;
    if (this.lastEventTime) this.intervals.push(now - this.lastEventTime);
    this.lastEventTime = now;
    if (!this.scrollActive && this.lastScrollEnd)
      this.scrollPauses.push(now - this.lastScrollEnd);
    this.scrollActive = true;
    var self = this;
    clearTimeout(this.scrollTimeout);
    this.scrollTimeout = setTimeout(function () {
      self.scrollActive = false;
      self.lastScrollEnd = Date.now();
    }, 150);
  };

  EDNAEngine.prototype.recordMove = function (e) {
    var now = Date.now();
    this.eventTimes.push(now);
    this.moveEventTimes.push(now);
    var x =
      e.clientX != null
        ? e.clientX
        : e.touches && e.touches[0]
        ? e.touches[0].clientX
        : 0;
    var y =
      e.clientY != null
        ? e.clientY
        : e.touches && e.touches[0]
        ? e.touches[0].clientY
        : 0;
    if (this.lastMoveX !== null && this.lastMoveTime !== null) {
      var dx = x - this.lastMoveX;
      var dy = y - this.lastMoveY;
      var dt = now - this.lastMoveTime;
      if (dt > 0 && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        var speed = Math.sqrt(dx * dx + dy * dy) / dt;
        this.moveSpeeds.push(speed);
        this.moveAngles.push(Math.atan2(dy, dx));
        this.moveCount++;
        if (speed > 0.5) this.swipeVelocities.push(speed);
      }
    }
    this.lastMoveX = x;
    this.lastMoveY = y;
    this.lastMoveTime = now;
  };

  EDNAEngine.prototype.recordKey = function (e) {
    var now = Date.now();
    this.eventTimes.push(now);
    this.keyEventTimes.push(now);
    if (this.lastEventTime) this.intervals.push(now - this.lastEventTime);
    this.lastEventTime = now;
    this.totalKeyCount++;
    if (e.key === "Backspace" || e.key === "Delete") {
      this.deletionCount++;
      this.correctionEventTimes.push(now);
    }
    this.currentBurst++;
    var self = this;
    clearTimeout(this.burstTimeout);
    this.burstTimeout = setTimeout(function () {
      if (self.currentBurst > 0) {
        self.burstLengths.push(self.currentBurst);
        self.currentBurst = 0;
      }
    }, 500);
  };

  EDNAEngine.prototype.recordGyro = function (e) {
    var a = e.accelerationIncludingGravity;
    if (a && a.x != null && a.y != null && a.z != null) {
      this.hasGyro = true;
      this.gyroMagnitudes.push(Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z));
    }
  };

  // ── Statistics ──

  EDNAEngine.prototype._mean = function (a) {
    if (!a.length) return 0;
    var s = 0;
    for (var i = 0; i < a.length; i++) s += a[i];
    return s / a.length;
  };

  EDNAEngine.prototype._std = function (a) {
    if (a.length < 2) return 0;
    var m = this._mean(a);
    var s = 0;
    for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m);
    return Math.sqrt(s / (a.length - 1));
  };

  EDNAEngine.prototype._cv = function (a) {
    var m = this._mean(a);
    return m ? this._std(a) / m : 0;
  };

  EDNAEngine.prototype._entropy = function (arr, bins) {
    bins = bins || 10;
    if (arr.length < 8) return 0.5;
    var sorted = [];
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] > 0) sorted.push(arr[i]);
    }
    sorted.sort(function (a, b) {
      return a - b;
    });
    if (sorted.length < 8) return 0.5;
    var boundaries = [];
    for (var i = 1; i < bins; i++) {
      boundaries.push(sorted[Math.floor((i * sorted.length) / bins)]);
    }
    var counts = [];
    for (var i = 0; i < bins; i++) counts.push(0);
    for (var i = 0; i < sorted.length; i++) {
      var b = 0;
      for (var j = 0; j < boundaries.length; j++) {
        if (sorted[i] > boundaries[j]) b = j + 1;
      }
      counts[Math.min(b, bins - 1)]++;
    }
    var H = 0;
    for (var i = 0; i < counts.length; i++) {
      if (counts[i] > 0) {
        var p = counts[i] / sorted.length;
        H -= p * Math.log(p) / Math.LN2;
      }
    }
    return H / (Math.log(bins) / Math.LN2);
  };

  EDNAEngine.prototype._autocorrelation = function (arr) {
    if (arr.length < 8) return 0;
    var m = this._mean(arr);
    var num = 0,
      den = 0;
    for (var i = 0; i < arr.length - 1; i++) {
      num += (arr[i] - m) * (arr[i + 1] - m);
      den += (arr[i] - m) * (arr[i] - m);
    }
    den +=
      (arr[arr.length - 1] - m) * (arr[arr.length - 1] - m);
    return den === 0 ? 0 : num / den;
  };

  // Gaps between ALL consecutive interaction events (moves, keys, scrolls,
  // touches) — the true interaction cadence. Key/scroll-only intervals are
  // kept in this.intervals for backwards compatibility of derived scorers.
  EDNAEngine.prototype._allGaps = function () {
    var g = [];
    for (var i = 1; i < this.eventTimes.length; i++) {
      var d = this.eventTimes[i] - this.eventTimes[i - 1];
      if (d > 0) g.push(d);
    }
    return g;
  };

  // ── Signal Scorers (0-1, higher = more human) ──

  EDNAEngine.prototype._scoreTimingDistribution = function () {
    var gaps = this._allGaps();
    if (gaps.length < 12) return null;
    var p = [];
    for (var i = 0; i < gaps.length; i++) {
      if (gaps[i] > 0) p.push(gaps[i]);
    }
    if (p.length < 8) return null;
    var rawCv = this._cv(p);
    var logP = [];
    for (var i = 0; i < p.length; i++) logP.push(Math.log(p[i]));
    var logCv = this._cv(logP);
    // Human timing is heavy-tailed: the longest interval is several times the
    // mean (reading pauses, hesitations). Truncated-cadence generators fail
    // this gate even when their variance looks organic.
    var tail = Math.max.apply(null, p) / this._mean(p);
    if (rawCv > 0.3 && logCv < rawCv * 0.9 && tail > 3)
      return Math.min(1, 0.65 + rawCv * 0.35);
    if (rawCv < 0.06) return 0.1;
    return Math.min(1, 0.45 + rawCv * 0.3);
  };

  EDNAEngine.prototype._scoreEntropy = function () {
    var gaps = this._allGaps();
    if (gaps.length < 12) return null;
    var e = this._entropy(gaps);
    if (e >= 0.6) return Math.min(1, 0.6 + e * 0.4);
    if (e >= 0.4) return 0.5 + (e - 0.4) * 1.5;
    if (e < 0.3) return 0.15;
    return 0.4;
  };

  EDNAEngine.prototype._scoreAutocorrelation = function () {
    var gaps = this._allGaps();
    if (gaps.length < 12) return null;
    var ac = this._autocorrelation(gaps);
    if (ac > 0.02 && ac < 0.7) return 0.6 + ac * 0.55;
    if (Math.abs(ac) < 0.01) return 0.35;
    return 0.4;
  };

  EDNAEngine.prototype._scoreDrift = function () {
    var gaps0 = this._allGaps();
    if (gaps0.length < 20) return null;
    var recent = gaps0.slice(-200);
    var t = Math.floor(recent.length / 3);
    var m1 = this._mean(recent.slice(0, t));
    var m2 = this._mean(recent.slice(-t));
    var o = this._mean(recent);
    if (!o) return 0.5;
    var d = Math.abs(m2 - m1) / o;
    if (d > 0.015 && d < 0.7) return Math.min(1, 0.6 + d * 0.7);
    return 0.35;
  };

  EDNAEngine.prototype._scorePathCurvature = function () {
    if (this.moveAngles.length < 12) return null;
    var diffs = [];
    for (var i = 1; i < this.moveAngles.length; i++) {
      diffs.push(Math.abs(this.moveAngles[i] - this.moveAngles[i - 1]));
    }
    var c = this._cv(diffs);
    if (c > 0.2 && c < 3.5) return Math.min(1, 0.55 + c * 0.22);
    if (c < 0.06) return 0.1;
    return 0.3;
  };

  EDNAEngine.prototype._scoreSpeedVariation = function () {
    if (this.moveSpeeds.length < 12) return null;
    var c = this._cv(this.moveSpeeds);
    var s = 0.5;
    if (c > 0.35) s += 0.3;
    if (c > 0.7) s += 0.15;
    if (c < 0.1) s -= 0.35;
    return Math.max(0.05, Math.min(1, s));
  };

  EDNAEngine.prototype._scoreScroll = function () {
    if (this.scrollIntervals.length < 5) return null;
    var c = this._cv(this.scrollIntervals);
    var vc = this._cv(this.scrollVelocities);
    var s = 0.5;
    if (c > 0.2) s += 0.2;
    if (vc > 0.2) s += 0.2;
    if (this.scrollDirectionChanges > 0) s += 0.1;
    if (c < 0.06) s -= 0.35;
    return Math.max(0.05, Math.min(1, s));
  };

  EDNAEngine.prototype._scoreGyro = function () {
    if (!this.hasGyro || this.gyroMagnitudes.length < 10) return null;
    var c = this._cv(this.gyroMagnitudes);
    if (c > 0.004 && c < 3) return 0.95;
    if (c <= 0.004) return 0.08;
    return 0.4;
  };

  EDNAEngine.prototype._scoreTouchArea = function () {
    if (this.touchAreas.length < 6) return null;
    var c = this._cv(this.touchAreas);
    return c > 0.06 ? Math.min(1, 0.6 + c * 0.8) : 0.15;
  };

  EDNAEngine.prototype._scoreCorrections = function () {
    if (this.totalKeyCount < 25) return null;
    var r = this.deletionCount / this.totalKeyCount;
    if (r > 0.01 && r < 0.5) return Math.min(1, 0.7 + r * 0.6);
    return 0.4;
  };

  EDNAEngine.prototype._scoreBursts = function () {
    if (this.burstLengths.length < 3) return null;
    var c = this._cv(this.burstLengths);
    return c > 0.12 ? Math.min(1, 0.55 + c * 0.5) : 0.35;
  };

  EDNAEngine.prototype._scoreEventRate = function () {
    var elapsed = (Date.now() - this.sessionStart) / 1000;
    var total =
      this.intervals.length + this.scrollCount + this.moveCount;
    if (elapsed < 2 || total < 15) return null;
    var r = total / elapsed;
    if (r > 0.2 && r < 60) return 0.8;
    if (r >= 60) return 0.08;
    return 0.4;
  };

  EDNAEngine.prototype._scoreTouchDuration = function () {
    if (this.touchDurations.length < 6) return null;
    var c = this._cv(this.touchDurations);
    if (c > 0.3) return Math.min(1, 0.6 + c * 0.3);
    if (c < 0.08) return 0.15;
    return 0.45;
  };

  EDNAEngine.prototype._scoreScrollPauses = function () {
    if (this.scrollPauses.length < 4) return null;
    var c = this._cv(this.scrollPauses);
    if (c > 0.25) return Math.min(1, 0.6 + c * 0.35);
    if (c < 0.08) return 0.15;
    return 0.45;
  };

  EDNAEngine.prototype._scoreTouchZones = function () {
    if (this.tapPositionsX.length < 8) return null;
    var xCv = this._cv(this.tapPositionsX);
    var yCv = this._cv(this.tapPositionsY);
    var spread = (xCv + yCv) / 2;
    if (spread > 0.15) return Math.min(1, 0.55 + spread * 0.8);
    if (spread < 0.05) return 0.15;
    return 0.4;
  };

  EDNAEngine.prototype._scoreSwipeCharacter = function () {
    if (this.swipeVelocities.length < 8) return null;
    var c = this._cv(this.swipeVelocities);
    var s = 0.5;
    if (c > 0.3) s += 0.25;
    if (c < 0.1) s -= 0.3;
    return Math.max(0.05, Math.min(1, s));
  };

  // ── Sensoric reading & temporal perception ──
  //
  // Two output layers, deliberately separated:
  //   1. getSensoricReading() — WHAT was observed (descriptive measurements,
  //      no humanness scoring, no confidence).
  //   2. getHumanProof() — statistical humanness confidence (the trust label
  //      of the channel, 0–0.999).
  // Plus getTemporalProfile()/getHumanContext(): how behavior DEVELOPS over
  // time, with cautious, explicitly-uncertain context indicators for AI.

  // Chain coherence (v1.5): the session compared against itself, forward
  // and backward. A human carries ONE motor signature through the whole
  // session — timing entropy, curvature and drift stay statistically
  // self-similar, channels interleave, and the cadence has no trend. A
  // script either repeats exactly (cyclostationary), drifts inconsistently
  // when re-randomized, or drives one channel at a time.
  EDNAEngine.prototype._scoreChainCoherence = function () {
    var gaps = this._allGaps();
    var n = gaps.length;
    if (n < 60 || this.eventTimes.length < 3) return null;

    // (a) forward/backward self-similarity of the cadence
    var half = Math.floor(n / 2);
    var g1 = gaps.slice(0, half);
    var g2 = gaps.slice(half);
    var feat = function (g) {
      if (g.length < 10) return null;
      return [
        this._mean(g) / 1000,
        this._cv(g),
        this._entropy(g, 24),
        Math.abs(this._autocorrelation(g)),
      ];
    };
    var f1 = feat.call(this, g1);
    var f2 = feat.call(this, g2);
    var sim = 0;
    if (f1 && f2) {
      var d = 0, base = 0;
      for (var i = 0; i < f1.length; i++) {
        d += Math.abs(f1[i] - f2[i]);
        base += Math.abs(f1[i]) + Math.abs(f2[i]) + 1e-6;
      }
      sim = Math.max(0, Math.min(1, 1 - d / base));
    }

    // (b) trend stationarity: windowed cadence mean must not ramp. Humans
    // oscillate; accelerando/decelerando scripts produce a slope.
    var W = 20, means = [];
    for (var w = 0; w + W <= n; w += W) {
      means.push(this._mean(gaps.slice(w, w + W)));
    }
    var stat = 1;
    if (means.length >= 4) {
      var mMean = this._mean(means);
      var num = 0, den = 0;
      for (var k = 0; k < means.length; k++) { num += (k - means.length / 2) * (means[k] - mMean); den += (k - means.length / 2) * (k - means.length / 2); }
      var slope = den ? num / den : 0;
      var rel = mMean ? Math.abs(slope) * means.length / mMean : 0;
      stat = rel < 0.35 ? 1 : rel < 0.7 ? 0.5 : 0;
    }

    // (c) cross-channel coupling: humans interleave typing, moving and
    // scrolling in overlapping work rhythms; generators run one channel.
    var coupling = null;
    if (this.keyEventTimes.length >= 6 && this.moveEventTimes.length >= 6) {
      var start = this.eventTimes[0], end = this.eventTimes[this.eventTimes.length - 1];
      var span = Math.max(1, end - start);
      var bins = 24, keyBins = {}, moveBins = {}, scrollBins = {};
      var mark = function (arr, into) {
        for (var j = 0; j < arr.length; j++) {
          var b = Math.min(bins - 1, Math.floor(((arr[j] - start) / span) * bins));
          into[b] = 1;
        }
      };
      mark(this.keyEventTimes, keyBins);
      mark(this.moveEventTimes, moveBins);
      mark(this.scrollEventTimes, scrollBins);
      var multi = 0, active = 0;
      for (var b2 = 0; b2 < bins; b2++) {
        var c = (keyBins[b2] ? 1 : 0) + (moveBins[b2] ? 1 : 0) + (scrollBins[b2] ? 1 : 0);
        if (c > 0) active++;
        if (c >= 2) multi++;
      }
      if (active >= 6) coupling = multi / active;
    }

    var score = sim * 0.45 + stat * 0.25 + (coupling === null ? 0.5 : coupling) * 0.3;
    return Math.max(0, Math.min(1, score));
  };

  // Pointer provenance (v1.5): WHERE the input comes from. Two classes
  // qualify: a real touchscreen finger (contact geometry varies: radius,
  // pressure — a bot's emulated touch reports constant defaults) or a
  // trackpad-class wheel (continuous sub-notch deltas with inertia; a mouse
  // wheel emits coarse 100px steps). A plain mouse alone can never satisfy
  // the human_verified gate — per product decision.
  EDNAEngine.prototype._scorePointerProvenance = function () {
    var best = 0, source = "mouse";
    var i;

    // (a) touchscreen authenticity
    var tr = this.touchRadii;
    if (tr.length >= 3) {
      var radii = [], forces = [];
      for (i = 0; i < tr.length; i++) {
        if (tr[i].rx > 0) radii.push(tr[i].rx);
        if (tr[i].f != null) forces.push(tr[i].f);
      }
      if (radii.length >= 3) {
        var rStd = this._std(radii);
        var rMean = this._mean(radii);
        var inBand = rMean >= 2 && rMean <= 60;
        var varies = rStd > 0.15 || (forces.length >= 3 && this._std(forces) > 0.02);
        if (inBand && varies) { best = 1; source = "touchscreen"; }
        else if (inBand && radii.length >= 10) { best = Math.max(best, 0.55); source = "touchscreen-weak"; }
      }
    }

    // (b) trackpad-class wheel signature
    var ws = this.wheelSamples;
    if (ws.length >= 12 && best < 1) {
      var fine = 0, deltas = [], lastT = null, cluster = 1, maxCluster = 1;
      for (i = 0; i < ws.length; i++) {
        if (ws[i].mode === 0 && ws[i].d <= 80) fine++;
        deltas.push(ws[i].d);
        if (lastT !== null) {
          if (ws[i].t - lastT < 180) { cluster++; if (cluster > maxCluster) maxCluster = cluster; }
          else cluster = 1;
        }
        lastT = ws[i].t;
      }
      var fineRatio = fine / ws.length;
      var sorted = deltas.slice().sort(function (a, b) { return a - b; });
      var median = sorted[Math.floor(sorted.length / 2)];
      // trackpad: mostly fine deltas, small median, gestures in clusters
      var tp = 0;
      if (fineRatio > 0.9 && median <= 45 && maxCluster >= 8) tp = 1;
      else if (fineRatio > 0.7 && median <= 90 && maxCluster >= 5) tp = 0.6;
      if (tp > best) { best = tp; source = tp >= 1 ? "trackpad" : "trackpad-weak"; }
    }

    this._provenanceSource = source;
    return best;
  };

  EDNAEngine.prototype._median = function (a) {
    if (!a.length) return 0;
    var s = [];
    for (var i = 0; i < a.length; i++) s.push(a[i]);
    s.sort(function (x, y) { return x - y; });
    var m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };

  // Pauses derived from the raw event stream: gaps between consecutive
  // interaction events. Purely descriptive — states THAT the user paused,
  // never WHY.
  EDNAEngine.prototype._derivePauses = function (thresholdMs) {
    thresholdMs = thresholdMs || 2000;
    var ev = this.eventTimes;
    var out = [];
    for (var i = 1; i < ev.length; i++) {
      var d = ev[i] - ev[i - 1];
      if (d >= thresholdMs) {
        out.push({
          atSec: Math.round(((ev[i - 1] - this.sessionStart) / 1000) * 10) / 10,
          durationMs: d,
        });
      }
    }
    return out;
  };

  /**
   * Descriptive sensoric reading: observed interaction measurements.
   * These are NOT humanness scores — they state what was observed,
   * not what it means. Always available, consent-free (computed on-device).
   */
  EDNAEngine.prototype.getSensoricReading = function () {
    var gaps = this._allGaps();
    var elapsed = (Date.now() - this.sessionStart) / 1000;
    var total = this.intervals.length + this.scrollCount + this.moveCount;
    var pauses = this._derivePauses();
    var totalPauseMs = 0, longestPauseMs = 0;
    for (var i = 0; i < pauses.length; i++) {
      totalPauseMs += pauses[i].durationMs;
      if (pauses[i].durationMs > longestPauseMs) longestPauseMs = pauses[i].durationMs;
    }
    var longestGapMs = 0;
    for (var j = 0; j < gaps.length; j++) {
      if (gaps[j] > longestGapMs) longestGapMs = gaps[j];
    }
    var round1 = function (v) { return Math.round(v * 10) / 10; };
    return {
      kind: "sensoric_reading",
      elapsed: round1(elapsed),
      eventCount: total,
      measurements: {
        meanGapMs: round1(this._mean(gaps)),
        medianGapMs: round1(this._median(gaps)),
        longestGapMs: Math.round(longestGapMs),
        pausesOver2s: pauses.length,
        totalPauseMs: Math.round(totalPauseMs),
        longestPauseMs: Math.round(longestPauseMs),
        keysTyped: this.totalKeyCount,
        corrections: this.deletionCount,
        moveEvents: this.moveCount,
        scrollEvents: this.scrollCount,
        touchEvents: this.touchDurations.length,
        meanBurstLength: round1(this._mean(this.burstLengths)),
        hasGyro: this.hasGyro,
      },
      samples: {
        gaps: gaps.length,
        keys: this.keyEventTimes.length,
        moves: this.moveEventTimes.length,
        scrolls: this.scrollEventTimes.length,
        corrections: this.correctionEventTimes.length,
        bursts: this.burstLengths.length,
        pauses: pauses.length,
        touches: this.touchDurations.length,
        gyroSamples: this.gyroMagnitudes.length,
        scrollIntervals: this.scrollIntervals.length,
      },
      note: "Descriptive observations of interaction behavior. NOT humanness scores, no confidence attached — what was observed, not what it means.",
    };
  };

  /**
   * Temporal profile: how the interaction develops over the session —
   * event-rate windows, tempo trend (accelerating/decelerating/stable)
   * and observed pauses. A single score is a snapshot; this is the curve.
   */
  EDNAEngine.prototype.getTemporalProfile = function () {
    var elapsed = (Date.now() - this.sessionStart) / 1000;
    var total = this.intervals.length + this.scrollCount + this.moveCount;
    var gaps = this._allGaps();
    var round1 = function (v) { return Math.round(v * 10) / 10; };

    // Tempo trend: mean gap of the first third vs the last third of the
    // session. Smaller gaps = faster tempo.
    var trend = { direction: "insufficient_data", ratio: null };
    if (gaps.length >= 24) {
      var t = Math.floor(gaps.length / 3);
      var m1 = this._mean(gaps.slice(0, t));
      var m2 = this._mean(gaps.slice(-t));
      if (m1 > 0 && m2 > 0) {
        var ratio = m1 / m2; // >1 = accelerating
        trend.ratio = Math.round(ratio * 100) / 100;
        trend.direction = ratio > 1.3 ? "accelerating" : ratio < 0.77 ? "decelerating" : "stable";
      }
    }

    // Event-rate windows: up to 6 equal slices of elapsed time.
    var windows = [];
    if (elapsed >= 6 && this.eventTimes.length) {
      var W = Math.min(6, Math.floor(elapsed / 5));
      var slice = elapsed / W;
      var counts = [];
      for (var i = 0; i < W; i++) counts.push(0);
      for (var k = 0; k < this.eventTimes.length; k++) {
        var sec = (this.eventTimes[k] - this.sessionStart) / 1000;
        var idx = Math.min(W - 1, Math.floor(sec / slice));
        counts[idx]++;
      }
      for (var w = 0; w < W; w++) {
        windows.push({
          fromSec: round1(w * slice),
          toSec: round1((w + 1) * slice),
          events: counts[w],
          eventsPerMinute: Math.round(counts[w] / (slice / 60)),
        });
      }
    }

    // Per-channel trends: how typing, movement, scrolling and corrections
    // develop across the session (first half vs second half). Descriptive
    // only — states THAT a channel changed, never WHY.
    var channelTrends = [];
    if (elapsed >= 10) {
      var series = [
        ["typing", this.keyEventTimes],
        ["movement", this.moveEventTimes],
        ["scrolling", this.scrollEventTimes],
        ["corrections", this.correctionEventTimes],
      ];
      var halfElapsed = elapsed / 2;
      for (var c = 0; c < series.length; c++) {
        var ts = series[c][1];
        var firstHalf = 0, secondHalf = 0;
        for (var ti = 0; ti < ts.length; ti++) {
          var tsec = (ts[ti] - this.sessionStart) / 1000;
          if (tsec < halfElapsed) firstHalf++;
          else secondHalf++;
        }
        if (firstHalf + secondHalf < 6) continue;
        var cr = firstHalf > 0 ? secondHalf / firstHalf : null;
        var cdir = cr === null ? "increasing" : cr > 1.4 ? "increasing" : cr < 0.71 ? "decreasing" : "stable";
        channelTrends.push({
          channel: series[c][0],
          firstHalf: firstHalf,
          secondHalf: secondHalf,
          direction: cdir,
        });
      }
    }

    var pauses = this._derivePauses();
    var totalPauseMs = 0, longestPauseMs = 0;
    for (var p = 0; p < pauses.length; p++) {
      totalPauseMs += pauses[p].durationMs;
      if (pauses[p].durationMs > longestPauseMs) longestPauseMs = pauses[p].durationMs;
    }

    return {
      kind: "temporal_profile",
      elapsed: round1(elapsed),
      eventCount: total,
      windows: windows,
      tempoTrend: trend,
      channelTrends: channelTrends,
      pauses: {
        count: pauses.length,
        longestMs: Math.round(longestPauseMs),
        totalMs: Math.round(totalPauseMs),
        recent: pauses.slice(-3),
      },
    };
  };

  /**
   * Mark an AI response (v1.2 — response pairing). Call whenever the AI
   * answers, so the engine can compare the human's interaction in the
   * window before vs after each response. Purely on-device, descriptive.
   * @param {string} [label] - optional response identifier (message id, turn)
   * @returns {number} number of markers recorded
   */
  EDNAEngine.prototype.markAIResponse = function (label) {
    this.aiResponseMarkers.push({ at: Date.now(), label: label || null });
    return this.aiResponseMarkers.length;
  };

  // Event stats inside a wall-clock window [from, to] (ms, session epoch).
  EDNAEngine.prototype._windowStats = function (from, to) {
    var gaps = [];
    var prev = null;
    var count = 0;
    for (var i = 0; i < this.eventTimes.length; i++) {
      var t = this.eventTimes[i];
      if (t < from || t > to) continue;
      count++;
      if (prev !== null && t - prev > 0) gaps.push(t - prev);
      prev = t;
    }
    // per-channel counts in the same window
    var countIn = function (arr) {
      var n = 0;
      for (var j = 0; j < arr.length; j++) if (arr[j] >= from && arr[j] <= to) n++;
      return n;
    };
    return {
      count: count,
      meanGap: gaps.length ? this._mean(gaps) : 0,
      channels: {
        typing: countIn(this.keyEventTimes),
        movement: countIn(this.moveEventTimes),
        scrolling: countIn(this.scrollEventTimes),
        corrections: countIn(this.correctionEventTimes),
      },
    };
  };

  /**
   * Response impact (v1.2): for every AI response marker, compare the human's
   * interaction in the window before vs after the response — events and
   * tempo. Descriptive: states THAT the interaction changed after a response,
   * never the cause or the user's feelings.
   * @param {number} [windowSec] - comparison window in seconds (default 15)
   */
  EDNAEngine.prototype.getResponseImpact = function (windowSec) {
    windowSec = windowSec || 15;
    var now = Date.now();
    var out = [];
    for (var m = 0; m < this.aiResponseMarkers.length; m++) {
      var at = this.aiResponseMarkers[m].at;
      // Skip pairs whose comparison windows are incomplete: the after-window
      // must have run for at least 80% of windowSec, and the before-window
      // must not reach back before the session start (it would be truncated
      // and skew the tempo comparison).
      if (now - at < windowSec * 1000 * 0.8) continue;
      if (at - this.sessionStart < windowSec * 1000 * 0.8) continue;
      var before = this._windowStats(at - windowSec * 1000, at);
      var after = this._windowStats(at, Math.min(now, at + windowSec * 1000));
      if (before.count + after.count < 4) continue;
      var dir = "stable";
      if (before.meanGap > 0 && after.meanGap > 0) {
        var r = before.meanGap / after.meanGap; // >1 = faster after response
        dir = r > 1.3 ? "accelerated" : r < 0.77 ? "decelerated" : "stable";
      } else if (after.count > before.count * 2 && before.count > 0) dir = "accelerated";
      out.push({
        atSec: Math.round(((at - this.sessionStart) / 1000) * 10) / 10,
        windowSec: windowSec,
        label: this.aiResponseMarkers[m].label,
        before: { events: before.count, meanGapMs: Math.round(before.meanGap) },
        after: { events: after.count, meanGapMs: Math.round(after.meanGap) },
        direction: dir,
      });
    }
    return out;
  };

  /**
   * Session segmentation (v1.2): classify each time window into an
   * interaction mode — typing, scanning, idle or mixed — and merge
   * consecutive equal modes into segments.
   * @param {number} [windowSec] - window length in seconds (default 10)
   */
  EDNAEngine.prototype.getSessionSegments = function (windowSec) {
    windowSec = windowSec || 10;
    var elapsed = (Date.now() - this.sessionStart) / 1000;
    if (elapsed < windowSec || !this.eventTimes.length) return [];
    var W = Math.floor(elapsed / windowSec);
    var segs = [];
    for (var w = 0; w < W; w++) {
      var from = this.sessionStart + w * windowSec * 1000;
      var to = from + windowSec * 1000;
      var st = this._windowStats(from, Math.min(to, Date.now()));
      var mode = "idle";
      if (st.count >= 3) {
        var k = st.channels.typing;
        var nav = st.channels.movement + st.channels.scrolling;
        if (k >= nav && k > st.count * 0.4) mode = "typing";
        else if (nav > k * 2 && k <= st.count * 0.2) mode = "scanning";
        else mode = "mixed";
      }
      var last = segs[segs.length - 1];
      if (last && last.mode === mode) {
        last.toSec = Math.round(((to - this.sessionStart) / 1000) * 10) / 10;
        last.events += st.count;
      } else {
        segs.push({
          fromSec: Math.round(((from - this.sessionStart) / 1000) * 10) / 10,
          toSec: Math.round(((to - this.sessionStart) / 1000) * 10) / 10,
          mode: mode,
          events: st.count,
        });
      }
    }
    return segs;
  };

  /**
   * Delta context (v1.2): what CHANGED since a point in time. Compares the
   * window [sinceSec → now] against the equally long window before it —
   * the cheapest high-value signal for a conversational AI.
   * @param {number} sinceSec - seconds since session start
   */
  EDNAEngine.prototype._getContextDelta = function (sinceSec) {
    var now = Date.now();
    var elapsed = (now - this.sessionStart) / 1000;
    // Reject out-of-range anchors: negative values, non-finite input, or a
    // point so close to now that no meaningful 5s comparison window remains
    // (an empty current window vs a full previous window is a false delta).
    if (!isFinite(sinceSec) || sinceSec < 0 || sinceSec >= elapsed - 5) {
      return {
        kind: "human_context_delta",
        error: "invalid_since",
        sinceSec: sinceSec,
        validRange: { min: 0, max: Math.max(0, Math.round((elapsed - 5) * 10) / 10) },
        limits: ["since must be within the session and leave at least a 5s comparison window"],
      };
    }
    var windowSec = Math.max(5, elapsed - sinceSec);
    var curFrom = this.sessionStart + sinceSec * 1000;
    var prevFrom = curFrom - windowSec * 1000;
    var prev = this._windowStats(prevFrom, curFrom);
    var cur = this._windowStats(curFrom, now);
    var round1 = function (v) { return Math.round(v * 10) / 10; };

    var dir = "insufficient_data";
    var ratio = null;
    if (prev.meanGap > 0 && cur.meanGap > 0) {
      ratio = Math.round((prev.meanGap / cur.meanGap) * 100) / 100;
      dir = ratio > 1.3 ? "accelerating" : ratio < 0.77 ? "decelerating" : "stable";
    } else if (prev.count === 0 && cur.count > 0) dir = "accelerating";

    var channels = [];
    var names = ["typing", "movement", "scrolling", "corrections"];
    for (var i = 0; i < names.length; i++) {
      var n = names[i];
      if (prev.channels[n] + cur.channels[n] < 3) continue;
      var cr = prev.channels[n] > 0 ? cur.channels[n] / prev.channels[n] : null;
      var cd = cr === null ? "increasing" : cr > 1.4 ? "increasing" : cr < 0.71 ? "decreasing" : "stable";
      channels.push({ channel: n, before: prev.channels[n], after: cur.channels[n], direction: cd });
    }

    return {
      kind: "human_context_delta",
      sinceSec: round1(sinceSec),
      windowSec: round1(windowSec),
      changes: {
        eventsBefore: prev.count,
        eventsAfter: cur.count,
        tempoDirection: dir,
        tempoRatio: ratio,
        channels: channels,
      },
      indicators: [
        { id: "delta_tempo", value: dir, confidence: "low",
          note: "tempo change inside the delta window vs the equally long window before it; says nothing about mood or intent" },
      ].concat(channels.filter(function (c) { return c.direction !== "stable"; }).map(function (c) {
        return { id: "delta_channel", value: c.channel + " " + c.direction, confidence: "descriptive",
          note: "channel activity changed within the delta window; states WHAT changed, never WHY" };
      })),
      limits: [
        "Delta values describe observable interaction behavior in the window only.",
        "No emotional state, mood, identity, health, age or intent can be inferred.",
      ],
    };
  };

  /**
   * Human context for AI: a structured, time-aware description of the
   * interaction context. Every indicator is cautiously worded and carries
   * explicit uncertainty — statistical description, never diagnosis.
   * @param {object} [opts] - { since: secondsSinceSessionStart } returns a
   *   delta context (what changed since that point) instead of the full one.
   */
  EDNAEngine.prototype.getHumanContext = function (opts) {
    opts = opts || {};
    if (opts.since != null) return this._getContextDelta(Number(opts.since));
    var proof = this.analyze();
    var temporal = this.getTemporalProfile();
    var elapsed = temporal.elapsed;
    var gapsCount = this._allGaps().length;

    var indicators = [];
    if (temporal.tempoTrend.direction === "accelerating") {
      indicators.push({ id: "interaction_tempo", value: "accelerating", confidence: "low",
        note: "gaps between interactions shortened over the session; says nothing about mood or intent" });
    } else if (temporal.tempoTrend.direction === "decelerating") {
      indicators.push({ id: "interaction_tempo", value: "decelerating", confidence: "low",
        note: "gaps between interactions lengthened over the session; says nothing about mood or intent" });
    } else if (temporal.tempoTrend.direction === "stable") {
      indicators.push({ id: "interaction_tempo", value: "stable", confidence: "low",
        note: "interaction cadence changed little over the session" });
    } else {
      indicators.push({ id: "interaction_tempo", value: "insufficient_data", confidence: "none",
        note: "not enough interaction history for a trend" });
    }
    if (temporal.pauses.count > 0) {
      indicators.push({ id: "pauses", value: temporal.pauses.count + " pause(s) over 2s observed", confidence: "descriptive",
        note: "consistent with reading, hesitation or distraction; the cause cannot be determined" });
    } else if (elapsed >= 30) {
      indicators.push({ id: "pauses", value: "no long pauses observed", confidence: "descriptive",
        note: "interaction was continuous for most of the session" });
    }
    var shiftedChannels = [];
    for (var sc = 0; sc < temporal.channelTrends.length; sc++) {
      if (temporal.channelTrends[sc].direction !== "stable")
        shiftedChannels.push(temporal.channelTrends[sc].channel + " " + temporal.channelTrends[sc].direction);
    }
    if (shiftedChannels.length) {
      indicators.push({ id: "channel_shifts", value: shiftedChannels.join(", "), confidence: "descriptive",
        note: "the activity mix changed between session halves; states WHAT changed, never WHY" });
    }
    indicators.push({ id: "presence", value: proof.classification, confidence: "statistical",
      note: "trust label of the channel — confirms a human behavioral pattern, not an emotional state" });

    return {
      kind: "human_context",
      generatedAt: new Date().toISOString(),
      dataQuality: {
        elapsedSec: elapsed,
        eventCount: temporal.eventCount,
        activeChannels: Object.keys(proof.signals).length,
        sufficientForTrend: gapsCount >= 24 && elapsed >= 20,
        challengeTrust: this.getChallengeTrust(),
        attestation: this.attestation,
      },
      sensoric: {
        measurements: this.getSensoricReading().measurements,
        note: "Observed interaction measurements — descriptive, not humanness scores.",
      },
      interactionDynamics: {
        eventsPerMinute: elapsed > 0 ? Math.round((temporal.eventCount / (elapsed / 60)) * 10) / 10 : 0,
        tempoTrend: temporal.tempoTrend,
        windows: temporal.windows,
      },
      changes: {
        tempoDirection: temporal.tempoTrend.direction,
        tempoRatio: temporal.tempoTrend.ratio,
        channels: temporal.channelTrends,
      },
      pauses: temporal.pauses,
      responses: this.getResponseImpact(),
      segments: this.getSessionSegments(),
      contextIndicators: indicators,
      limits: [
        "All values describe observable interaction behavior only.",
        "No emotional state, mood, identity, health, age or intent can be inferred.",
        "Indicators are statistical descriptions with explicit uncertainty — treat as context, never as facts about the person.",
      ],
    };
  };

  // ── Consent & data-release layer ──
  //
  // Sensing on-device is consent-free; RELEASING data is not. Nothing leaves
  // the device through the export path until the user has explicitly opted
  // in via setConsent(). The visible Human Proof Seal is attribution required
  // by the license — it is not an opt-in and never doubles as one.

  /**
   * Record the user's explicit consent decision.
   * @param {boolean} granted - the user's decision
   * @param {object} [scope] - what is permitted, e.g. { export: true, mcp: true }
   */
  EDNAEngine.prototype.setConsent = function (granted, scope) {
    this._consent = {
      granted: !!granted,
      scope: scope || {},
      at: granted ? Date.now() : null,
    };
    return this._consent;
  };

  EDNAEngine.prototype.getConsent = function () {
    return this._consent;
  };

  // ── Challenge-response (v1.3) — independent trust channel ──
  //
  // Adaptive bots that mirror human generator statistics one-to-one pass the
  // classical scoring (documented mimicry boundary). Challenges close that
  // boundary with micro-tasks whose MOTOR EXECUTION is hard to synthesize:
  // human timing is approximate-but-jittered, human hands micro-move while
  // holding, human paths are curved. Challenges are rare, gentle, never
  // blocking — and completely separate from getHumanProof scoring.

  /**
   * Start a challenge. The host app presents the prompt; the engine captures
   * pointer events for the challenge window and scores the execution.
   * @param {object} [opts] - { type: 'rhythm'|'hold'|'move', targetMs,
   *   targetX, targetY, radius, windowMs }
   * @param {function} [onComplete] - called with the result on finalize
   * @returns {string} challenge id
   */
  EDNAEngine.prototype.startChallenge = function (opts, onComplete) {
    opts = opts || {};
    var type = opts.type || "rhythm";
    var ch = {
      id: "ch_" + (this.challenges.length + 1),
      type: type,
      status: "pending",
      startedAt: Date.now(),
      windowMs: opts.windowMs || 5000,
      targetMs: opts.targetMs || 1000,
      targetX: opts.targetX != null ? opts.targetX : null,
      targetY: opts.targetY != null ? opts.targetY : null,
      radius: opts.radius || 60,
      events: [],
      score: 0,
      reasons: [],
    };
    this.challenges.push(ch);
    this._activeChallenge = ch;
    ch._onComplete = onComplete || null;
    var self = this;
    this._bindChallengeCapture();
    ch._timer = setTimeout(function () {
      self._finalizeChallenge(ch);
    }, ch.windowMs);
    return ch.id;
  };

  // Bind temporary DOM capture for the active challenge. Tests and non-DOM
  // hosts feed events via feedChallengeEvent() directly.
  EDNAEngine.prototype._bindChallengeCapture = function () {
    if (this._challengeHandlers || typeof document === "undefined") return;
    var self = this;
    // Only browser-trusted input counts: JS-dispatched events (isTrusted=false,
    // e.g. injected via evaluate/XSS) must never feed the challenge response.
    this._challengeHandlers = {
      down: function (e) { if (e.isTrusted === false) return; self.feedChallengeEvent("down", e); },
      up: function (e) { if (e.isTrusted === false) return; self.feedChallengeEvent("up", e); },
      move: function (e) { if (e.isTrusted === false) return; self.feedChallengeEvent("move", e); },
    };
    document.addEventListener("pointerdown", this._challengeHandlers.down, true);
    document.addEventListener("pointerup", this._challengeHandlers.up, true);
    document.addEventListener("pointermove", this._challengeHandlers.move, true);
  };

  EDNAEngine.prototype._unbindChallengeCapture = function () {
    if (!this._challengeHandlers || typeof document === "undefined") return;
    document.removeEventListener("pointerdown", this._challengeHandlers.down, true);
    document.removeEventListener("pointerup", this._challengeHandlers.up, true);
    document.removeEventListener("pointermove", this._challengeHandlers.move, true);
    this._challengeHandlers = null;
  };

  /**
   * Feed a challenge event (also called by the internal DOM listeners).
   * @param {string} kind - 'down' | 'up' | 'move'
   * @param {object} e - { clientX, clientY }
   */
  EDNAEngine.prototype.feedChallengeEvent = function (kind, e) {
    var ch = this._activeChallenge;
    if (!ch || ch.status !== "pending") return;
    ch.events.push({
      kind: kind,
      t: Date.now(),
      x: e && e.clientX != null ? e.clientX : null,
      y: e && e.clientY != null ? e.clientY : null,
    });
  };

  EDNAEngine.prototype._finalizeChallenge = function (ch) {
    if (ch.status !== "pending") return;
    if (ch._timer) { clearTimeout(ch._timer); ch._timer = null; }
    ch.status = "completed";
    if (this._activeChallenge === ch) {
      this._activeChallenge = null;
      this._unbindChallengeCapture();
    }
    var score = 0;
    var reasons = [];
    var ev = ch.events;

    if (ch.type === "rhythm") {
      // Two taps, approximately targetMs apart. Humans land in a wide,
      // jittered band; bots land exactly or uniformly.
      var taps = ev.filter(function (e) { return e.kind === "down"; });
      if (taps.length < 2) {
        reasons.push("missing_taps");
      } else {
        var interval = taps[1].t - taps[0].t;
        var deviation = Math.abs(interval - ch.targetMs);
        if (deviation <= ch.targetMs * 0.45) {
          score = 1;
          if (deviation < 8) { score = 0; reasons.push("quantized_interval"); }
        } else {
          reasons.push("interval_out_of_human_band");
        }
      }
    } else if (ch.type === "hold") {
      // Press and hold ~targetMs. Humans: duration in a loose band AND
      // micro-jitter while holding (hands are never perfectly still).
      var down = null, up = null;
      for (var i = 0; i < ev.length; i++) {
        if (ev[i].kind === "down" && !down) down = ev[i];
        if (ev[i].kind === "up") up = ev[i];
      }
      if (!down || !up) {
        reasons.push("missing_hold");
      } else {
        var dur = up.t - down.t;
        var dev2 = Math.abs(dur - ch.targetMs);
        if (dur < ch.targetMs * 0.45 || dur > ch.targetMs * 1.7) {
          reasons.push("hold_duration_out_of_band");
        } else if (dev2 < 10) {
          reasons.push("quantized_duration"); // suspiciously exact
        } else {
          // micro-motion during hold
          var jitters = [];
          var lastM = null;
          for (var j = 0; j < ev.length; j++) {
            var m = ev[j];
            if (m.kind !== "move" || m.t < down.t || m.t > up.t || m.x == null) continue;
            if (lastM && (m.x !== lastM.x || m.y !== lastM.y)) {
              jitters.push(Math.sqrt((m.x - lastM.x) * (m.x - lastM.x) + (m.y - lastM.y) * (m.y - lastM.y)));
            }
            lastM = m;
          }
          if (!jitters.length) {
            score = 0.3;
            reasons.push("no_micro_motion");
          } else {
            var jm = this._mean(jitters);
            if (jm > 0.05 && jm < 15) score = 1;
            else { score = 0.2; reasons.push(jm <= 0.05 ? "no_micro_motion" : "excessive_motion"); }
          }
        }
      }
    } else if (ch.type === "move") {
      // Move to a target zone. Humans: curved path, bounded speed, arrival.
      // Bots: straight teleports or instant jumps.
      var moves = ev.filter(function (e) { return e.kind === "move" && e.x != null; });
      var arrived = moves.some(function (e) {
        return ch.targetX != null &&
          Math.sqrt((e.x - ch.targetX) * (e.x - ch.targetX) + (e.y - ch.targetY) * (e.y - ch.targetY)) <= ch.radius;
      });
      if (!arrived) {
        reasons.push("target_not_reached");
      } else {
        var steps = [];
        var maxStep = 0;
        for (var k2 = 1; k2 < moves.length; k2++) {
          var dx = moves[k2].x - moves[k2 - 1].x;
          var dy = moves[k2].y - moves[k2 - 1].y;
          var step = Math.sqrt(dx * dx + dy * dy);
          steps.push(step);
          if (step > maxStep) maxStep = step;
        }
        // teleport first: a single huge jump is the clearest bot signature
        if (maxStep > 400) { score = 0; reasons.push("teleport_detected"); }
        else if (moves.length < 6) {
          score = 0.3;
          reasons.push("path_too_sparse");
        } else {
          var angles = [];
          for (var a2 = 2; a2 < moves.length; a2++) {
            var a1x = moves[a2].x - moves[a2 - 1].x;
            var a1y = moves[a2].y - moves[a2 - 1].y;
            var a0x = moves[a2 - 1].x - moves[a2 - 2].x;
            var a0y = moves[a2 - 1].y - moves[a2 - 2].y;
            if ((a1x || a1y) && (a0x || a0y)) {
              angles.push(Math.abs(Math.atan2(a1y, a1x) - Math.atan2(a0y, a0x)));
            }
          }
          var curv = angles.length > 2 ? this._cv(angles) : 0;
          if (curv < 0.08 && steps.length > 4) { score = 0.2; reasons.push("perfectly_straight_path"); }
          else score = 1;
        }
      }
    } else {
      reasons.push("unknown_challenge_type");
    }

    ch.score = score;
    ch.reasons = reasons;
    // Fire the completion callback exactly once, whether finalized by the
    // window timer or early via finalizeChallenge() (e.g. target reached).
    if (ch._onComplete) {
      var cb = ch._onComplete;
      ch._onComplete = null;
      cb(this.challengeResult(ch.id));
    }
  };

  /**
   * Result of a challenge.
   * @returns {{id, type, status, score, reasons}}
   */
  EDNAEngine.prototype.challengeResult = function (id) {
    for (var i = 0; i < this.challenges.length; i++) {
      if (this.challenges[i].id === id) {
        var ch = this.challenges[i];
        return { id: ch.id, type: ch.type, status: ch.status, score: ch.score, reasons: ch.reasons.slice() };
      }
    }
    return null;
  };

  /**
   * Aggregated challenge trust — the independent channel a mimicry bot
   * cannot fake. trust = passed/completed in [0,1]; null when no completed
   * challenges yet.
   */
  EDNAEngine.prototype.getChallengeTrust = function () {
    var completed = 0, passed = 0, last = null;
    for (var i = 0; i < this.challenges.length; i++) {
      var ch = this.challenges[i];
      if (ch.status !== "completed") continue;
      completed++;
      if (ch.score >= 1) passed++;
      last = { id: ch.id, type: ch.type, score: ch.score, reasons: ch.reasons.slice() };
    }
    return {
      challenges: this.challenges.length,
      completed: completed,
      passed: passed,
      trust: completed ? Math.round((passed / completed) * 100) / 100 : null,
      last: last,
    };
  };

  /**
   * Hardware attestation hook (v1.3). The host app calls this AFTER a real
   * attestation (e.g. WebAuthn ceremony, device-integrity API) succeeded.
   * The engine stores metadata only and never performs or fakes attestation.
   * @param {object|null} a - { origin, method, at? } or null to clear
   */
  EDNAEngine.prototype.setAttestation = function (a) {
    this.attestation = a
      ? { origin: a.origin || null, method: a.method || null, at: a.at || Date.now() }
      : null;
    return this.attestation;
  };

  /**
   * Export path for host apps: packages the sensoric payload that may be
   * transmitted (to the MCP server or an API). Throws unless the user has
   * explicitly consented to export. This is the ONLY supported way to move
   * EDNA data off the device.
   * @returns {{proof: object, context: object, consent: object}}
   */
  EDNAEngine.prototype.exportReading = function () {
    if (!this._consent.granted || !this._consent.scope.export) {
      throw new Error(
        "exportReading: explicit user consent required — call edna.setConsent(true, { export: true }) after the user opted in. A visible Human Proof Seal is not consent."
      );
    }
    return {
      proof: this.analyze(),
      reading: this.getSensoricReading(),
      context: this.getHumanContext(),
      consent: { granted: true, scope: this._consent.scope, at: this._consent.at },
    };
  };

  // ── Main Analysis ──

  EDNAEngine.prototype.analyze = function () {
    var total =
      this.intervals.length + this.scrollCount + this.moveCount;
    var elapsed = (Date.now() - this.sessionStart) / 1000;

    if (total < 8) {
      return {
        confidence: 0,
        classification: "gathering_data",
        eventCount: total,
        elapsed: elapsed,
        signals: {},
        hasGyro: this.hasGyro,
        consentGranted: this._consent.granted,
        gates: {
          minElapsed: { ok: elapsed >= 120, requiredSec: 120, actualSec: Math.round(elapsed * 10) / 10 },
          cadence: { ok: true, anomalies: [] },
          challenges: { ok: false, completed: 0, passed: 0, trust: 0 },
          provenance: { ok: false, source: this._provenanceSource || "mouse" },
          webauthn: { ok: false, hardware: true, at: null, required: "platform assertion with user verification" },
        },
      };
    }

    var scorers = [
      ["timingDistribution", this._scoreTimingDistribution()],
      ["timingEntropy", this._scoreEntropy()],
      ["autocorrelation", this._scoreAutocorrelation()],
      ["naturalDrift", this._scoreDrift()],
      ["pathCurvature", this._scorePathCurvature()],
      ["speedVariation", this._scoreSpeedVariation()],
      ["scrollBehavior", this._scoreScroll()],
      ["deviceMotion", this._scoreGyro()],
      ["contactArea", this._scoreTouchArea()],
      ["clickDuration", this._scoreTouchDuration()],
      ["readingPauses", this._scoreScrollPauses()],
      ["interactionMap", this._scoreTouchZones()],
      ["motionCharacter", this._scoreSwipeCharacter()],
      ["corrections", this._scoreCorrections()],
      ["typingBursts", this._scoreBursts()],
      ["eventRate", this._scoreEventRate()],
      ["chainCoherence", this._scoreChainCoherence()],
    ];

    var weights = {
      timingDistribution: 2.5,
      timingEntropy: 1.5,
      autocorrelation: 2,
      naturalDrift: 1.5,
      pathCurvature: 2,
      speedVariation: 2,
      scrollBehavior: 2.5,
      deviceMotion: 3,
      contactArea: 2,
      clickDuration: 2,
      readingPauses: 2.5,
      interactionMap: 2,
      motionCharacter: 2,
      corrections: 1.5,
      typingBursts: 1,
      eventRate: 1.5,
      chainCoherence: 2,
    };

    var signals = {};
    var wSum = 0,
      wTotal = 0;

    for (var i = 0; i < scorers.length; i++) {
      var key = scorers[i][0];
      var val = scorers[i][1];
      if (val === null) continue;
      // v1.5.1 — sensor sharpening: every channel score is squared before
      // aggregation, so "plausibly human" mid-range scores (0.7–0.9, the
      // band scripted generators reach) collapse toward 0.5–0.8 while
      // genuinely strong channels (0.95+) stay in the top band.
      signals[key] = val;
      var w = weights[key] || 1;
      wSum += Math.max(0.3, val * val) * w;
      wTotal += w;
    }

    var signalKeys = Object.keys(signals);
    var sigCount = signalKeys.length;

    if (sigCount === 0) {
      var ct0 = this.getChallengeTrust();
      return {
        confidence: 0,
        classification: "gathering_data",
        eventCount: total,
        elapsed: elapsed,
        signals: signals,
        hasGyro: this.hasGyro,
        gates: {
          minElapsed: { ok: elapsed >= 120, requiredSec: 120, actualSec: Math.round(elapsed * 10) / 10 },
          cadence: { ok: true, anomalies: [] },
          challenges: { ok: false, completed: ct0.completed, passed: ct0.passed, trust: ct0.trust },
          provenance: { ok: false, source: this._provenanceSource || "mouse" },
          webauthn: { ok: false, hardware: true, at: null, required: "platform assertion with user verification" },
        },
      };
    }

    var raw = wSum / wTotal;

    // Synthetic-cadence anomalies: statistical texture that scripted
    // generators fail to reproduce even with randomized timing — the
    // heavy pause tail of real human interaction.
    var anomalies = [];
    var cadence = this._allGaps();
    if (cadence.length >= 30) {
      var cmean = this._mean(cadence);
      var ctail = cmean ? Math.max.apply(null, cadence) / cmean : 0;
      var longPauses = 0;
      var roundish = 0;
      for (var pi = 0; pi < cadence.length; pi++) {
        if (cadence[pi] > 500) longPauses++;
        if (cadence[pi] % 50 === 0 || cadence[pi] % 100 === 0) roundish++;
      }
      // Truncated cadence: no long interval anywhere in the session AND a
      // compressed tail. Humans pause (reading, hesitation); uniform or
      // narrow-range generators never do.
      if (ctail < 2.2 && longPauses === 0) anomalies.push("synthetic_cadence");
      // Interval quantization: scripted loops often emit suspiciously round
      // millisecond values (multiples of 50/100). Real sub-second timing is
      // continuous.
      if (roundish / cadence.length > 0.6) anomalies.push("quantized_timing");
    }

    // Bot penalty
    var botCount = 0;
    var strongCount = 0;
    for (var i = 0; i < signalKeys.length; i++) {
      if (signals[signalKeys[i]] < 0.15) botCount++;
      // v1.5.1: scores are squared before aggregation, so the "strong"
      // bar sits at 0.5 (≈0.71 raw channel score) and the bot bar at
      // 0.15 (≈0.39 raw).
      if (signals[signalKeys[i]] > 0.5) strongCount++;
    }
    if (botCount >= 3) raw *= 0.4;
    else if (botCount >= 2) raw *= 0.6;

    // v1.5.1 — sensor coverage (×10 relevance), three tiers:
    //   14+/17 channels: full-sensor device, no penalty — the verify band.
    //   12–13 channels: standard desktop (mouse + keyboard + scroll),
    //     human-plausible, mild handicap — lands in uncertain, never
    //     human_verified (that requires the full band + all gates).
    //   ≤11 channels: sensor-starved scripted streams collapse quartically
    //     into the single-digit band no matter how organic the synthesised
    //     channels look.
    var TOTAL_CHANNELS = scorers.length; // 17 sensor channels
    var FULL_COVERAGE = 14 / TOTAL_CHANNELS; // verify-band starts at 14 of 17 channels
    var coverage = sigCount / TOTAL_CHANNELS;
    if (coverage < FULL_COVERAGE) {
      if (sigCount >= 12) raw *= 0.82;
      else raw *= Math.pow(coverage, 4);
    }

    // Human consensus — v1.5.1: the old pin to 0.999 is gone, and so are the
    // "floor lift" branches: below the full-coverage band nothing raises the
    // score, so a scripted stream can never be lifted out of its collapse.
    // The top of the scale (a true 1.0) is reachable only with verify-band
    // sensor coverage AND a strong consensus across every channel — and the
    // human_verified trust label is gated independently below, so even a
    // true 1.0 without hardware proof stays uncertain.
    var strongRatio = strongCount / sigCount;
    if (botCount === 0 && sigCount >= 6) {
      if (strongRatio >= 0.75 && coverage >= FULL_COVERAGE) raw = 1;
    }

    // Signal & time & volume scaling
    var sigBoost = Math.min(1, (sigCount - 0.5) / 5);
    raw *= sigBoost;
    var tf = Math.min(1, elapsed / 40);
    raw = raw * 0.55 + raw * tf * 0.45;
    var vb = Math.min(1, total / 100);
    raw = raw * 0.75 + raw * vb * 0.25;

    // Synthetic-cadence anomalies cap the final score: no session with a
    // truncated, pause-free cadence can verify as human, regardless of how
    // organic the individual channel scores look.
    if (anomalies.length) raw *= 0.45;

    raw = Math.max(0, Math.min(1, raw));

    // ── Hard gates for the human_verified trust label (v1.5) ──
    // Statistical confidence alone never grants the top label. Verified
    // additionally requires: sustained presence over a real observation
    // window (burst sessions cannot verify), clean cadence (no synthetic
    // anomalies), passed interactive challenges, genuine pointer
    // provenance — and, since v1.5.1, a hardware-bound WebAuthn assertion
    // (platform authenticator with user verification) that no scripted
    // input pipeline can produce.
    var ct = this.getChallengeTrust();
    this._scorePointerProvenance(); // sets this._provenanceSource for the gate
    var gates = {
      minElapsed: {
        ok: elapsed >= 120,
        requiredSec: 120,
        actualSec: Math.round(elapsed * 10) / 10,
      },
      cadence: { ok: anomalies.length === 0, anomalies: anomalies.slice() },
      challenges: {
        ok: ct.completed >= 2 && ct.trust !== null && ct.trust >= 0.6,
        completed: ct.completed,
        passed: ct.passed,
        trust: ct.trust,
      },
      provenance: {
        ok: this._provenanceSource === "touchscreen" || this._provenanceSource === "trackpad",
        source: this._provenanceSource || "mouse",
      },
      webauthn: {
        ok: !!(this._webauthn && this._webauthn.assertion && this._webauthn.assertion.ok),
        hardware: true,
        at: this._webauthn && this._webauthn.assertion ? this._webauthn.assertion.at : null,
        required: "platform assertion with user verification (Touch ID / Face ID / Android biometrics / hardware security key)",
      },
    };
    var verifiedGatesOk =
      gates.minElapsed.ok && gates.cadence.ok && gates.challenges.ok && gates.provenance.ok && gates.webauthn.ok;

    // v1.5.1 — the statistical scale runs to a true 1.0 and snaps there
    // only for full-consensus sessions; the trust label itself is still
    // gated independently below, so a perfect score without hardware
    // proof stays uncertain.
    if (raw >= 1) {
      this.smoothedConfidence = Math.max(this.smoothedConfidence, 0.99995);
    }
    var smoothRate = raw > 0.95 ? 0.18 : 0.12;
    this.smoothedConfidence +=
      (raw - this.smoothedConfidence) * smoothRate;
    var confidence = Math.max(
      0,
      Math.min(1, this.smoothedConfidence)
    );

    // v1.5.1 — three-state verdict only: bot / uncertain / human_verified.
    // "likely_human" is gone: anything below 99.99% stays uncertain, and
    // the verified label requires the full 100% band plus every hard gate.
    var classification = "bot";
    if (confidence >= 0.9999 && verifiedGatesOk) classification = "human_verified";
    else if (confidence >= 0.5) classification = "uncertain";
    else if (confidence >= 0.3) classification = "likely_bot";

    return {
      confidence: confidence,
      classification: classification,
      eventCount: total,
      elapsed: elapsed,
      signals: signals,
      anomalies: anomalies,
      signalCount: sigCount,
      hasGyro: this.hasGyro,
      consentGranted: this._consent.granted,
      gates: gates,
    };
  };

  // ── WebAuthn hardware gate (v1.5.1) ──
  // Fifth verification gate: a platform-authenticator assertion with user
  // verification (Touch ID / Face ID / Android biometrics / hardware key).
  // The assertion is verified locally with WebCrypto against the public key
  // registered at passkey creation — no server round-trip, and no scripted
  // input pipeline can forge a platform signature.

  function _b64uToBytes(s) {
    var b = String(s).replace(/-/g, "+").replace(/_/g, "/");
    b += "=".repeat((4 - (b.length % 4)) % 4);
    var bin = atob(b);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // SPKI DER (P-256) → { x, y } JWK coordinates. P-256 SPKI prefix:
  // 3059301306072a8648ce3d020106082a8648ce3d03010703420004
  var _P256_SPKI_PREFIX = "3059301306072a8648ce3d020106082a8648ce3d030107034200";
  function _spkiToP256Jwk(spkiB64u) {
    var hex = Array.prototype.map
      .call(_b64uToBytes(spkiB64u), function (b) {
        return b.toString(16).padStart(2, "0");
      })
      .join("");
    if (!hex.startsWith(_P256_SPKI_PREFIX) || hex.length !== _P256_SPKI_PREFIX.length + 130)
      return null;
    var xy = hex.slice(_P256_SPKI_PREFIX.length);
    if (!xy.startsWith("04")) return null;
    return { x: xy.slice(2, 66), y: xy.slice(66, 130) }; // hex coordinates
  }

  // bytes → base64url, no padding
  function _bytesToB64u(bytes) {
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  // bytes → hex
  function _bytesToHex(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
    return out;
  }

  // hex → base64url
  function _hexToB64u(hex) {
    var bin = "";
    for (var i = 0; i < hex.length; i += 2) bin += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  /**
   * Register the device passkey credential for the WebAuthn gate.
   * Accepts either a base64url SPKI public key (as stored by the OpenOS
   * app at passkey creation) or a ready JWK.
   * @param {{ credentialId: string, spki?: string, publicKeyJwk?: object }} credential
   */
  EDNAEngine.prototype.setWebAuthnCredential = function (credential) {
    this._webauthn = this._webauthn || { credential: null, assertion: null };
    if (!credential || !credential.credentialId) {
      this._webauthn.credential = null;
      this._webauthn.assertion = null;
      return false;
    }
    var jwk = credential.publicKeyJwk || null;
    if (!jwk && credential.spki) {
      var parsed = _spkiToP256Jwk(credential.spki);
      if (parsed) {
        jwk = {
          kty: "EC",
          crv: "P-256",
          x: _hexToB64u(parsed.x),
          y: _hexToB64u(parsed.y),
        };
      }
    }
    if (!jwk || jwk.kty !== "EC" || jwk.crv !== "P-256" || !jwk.x || !jwk.y) {
      this._webauthn.credential = null;
      this._webauthn.assertion = null;
      return false;
    }
    this._webauthn.credential = { credentialId: credential.credentialId, publicKeyJwk: jwk };
    this._webauthn.assertion = null;
    return true;
  };

  /**
   * Current state of the WebAuthn hardware gate.
   * @returns {{ ok: boolean, hardware: boolean, at: string|null }}
   */
  EDNAEngine.prototype.getWebAuthnGate = function () {
    var a = this._webauthn && this._webauthn.assertion;
    return { ok: !!(a && a.ok), hardware: true, at: a ? a.at : null };
  };

  /**
   * Ask the platform authenticator for a user-verified assertion and verify
   * it locally. Resolves to { ok, at, reason? }. The gate stays latched
   * until the next successful unlock or setWebAuthnCredential.
   */
  EDNAEngine.prototype.unlockWebAuthnGate = function () {
    var self = this;
    this._webauthn = this._webauthn || { credential: null, assertion: null };
    var cred = this._webauthn.credential;
    if (!cred) return Promise.resolve({ ok: false, hardware: true, at: null, reason: "no_credential_registered" });
    if (typeof navigator === "undefined" || !navigator.credentials || !navigator.credentials.get) {
      return Promise.resolve({ ok: false, hardware: true, at: null, reason: "webauthn_unavailable" });
    }
    var challenge = new Uint8Array(32);
    (typeof crypto !== "undefined" ? crypto : self.crypto).getRandomValues(challenge);
    return navigator.credentials
      .get({
        publicKey: {
          challenge: challenge,
          allowCredentials: [{ type: "public-key", id: _b64uToBytes(cred.credentialId) }],
          userVerification: "required",
          timeout: 60000,
        },
      })
      .then(function (assertion) {
        return _verifyWebAuthnAssertion(assertion, cred, challenge).then(function (v) {
          self._webauthn.assertion = {
            ok: v.ok,
            hardware: true,
            at: new Date().toISOString(),
            reason: v.ok ? null : v.reason || "assertion_invalid",
          };
          return self._webauthn.assertion;
        });
      })
      .catch(function (e) {
        self._webauthn.assertion = {
          ok: false,
          hardware: true,
          at: new Date().toISOString(),
          reason: String((e && e.message) || e || "webauthn_failed"),
        };
        return self._webauthn.assertion;
      });
  };

  function _verifyWebAuthnAssertion(assertion, cred, challenge) {
    try {
      if (!assertion || !assertion.response) return Promise.resolve({ ok: false, reason: "no_assertion" });
      var clientDataJSON = new Uint8Array(assertion.response.clientDataJSON);
      var clientData = JSON.parse(new TextDecoder().decode(clientDataJSON));
      if (clientData.type !== "webauthn.get") return Promise.resolve({ ok: false, reason: "wrong_type" });
      if (String(clientData.challenge || "") !== _bytesToB64u(challenge))
        return Promise.resolve({ ok: false, reason: "challenge_mismatch" });
      var origin = String(clientData.origin || "");
      if (!/^https:\/\/([a-z0-9-]+\.)?openos\.space$/.test(origin) && origin !== "https://www.openos.space")
        return Promise.resolve({ ok: false, reason: "origin_mismatch" });
      var authData = new Uint8Array(assertion.response.authenticatorData);
      if (authData.length < 37) return Promise.resolve({ ok: false, reason: "bad_authdata" });
      var flags = authData[32];
      if (!(flags & 0x01) || !(flags & 0x04))
        return Promise.resolve({ ok: false, reason: "user_presence_or_verification_missing" });
      // signature base = authenticatorData ‖ SHA-256(clientDataJSON)
      return crypto.subtle.digest("SHA-256", clientDataJSON).then(function (cdHash) {
        var sigBase = new Uint8Array(authData.length + 32);
        sigBase.set(authData, 0);
        sigBase.set(new Uint8Array(cdHash), authData.length);
        var sig = _b64uToBytes(
          _bytesToB64u(new Uint8Array(assertion.response.signature))
        );
        return crypto.subtle
          .importKey("jwk", cred.publicKeyJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"])
          .then(function (key) {
            return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig, sigBase);
          })
          .then(function (ok) {
            return ok ? { ok: true } : { ok: false, reason: "signature_invalid" };
          });
      });
    } catch (e) {
      return Promise.resolve({ ok: false, reason: "parse_error" });
    }
  }

  // ── Public API ──

  /**
   * Observe a DOM element (usually `document`) for all interaction events.
   * Automatically binds touch, mouse, scroll, key, and gyroscope listeners.
   */
  EDNAEngine.prototype.observe = function (target) {
    if (this._observed) return;
    this._observed = true;
    var self = this;

    this._handlers = {
      mousedown: function (e) { if (e.isTrusted === false) return; self.recordTouchStart(e); },
      touchstart: function (e) { if (e.isTrusted === false) return; self.recordTouchStart(e); },
      mouseup: function (e) { if (e.isTrusted === false) return; self.recordTouchEnd(e); },
      touchend: function (e) { if (e.isTrusted === false) return; self.recordTouchEnd(e); },
      mousemove: function (e) { if (e.isTrusted === false) return; self.recordMove(e); },
      touchmove: function (e) { if (e.isTrusted === false) return; self.recordMove(e); },
      wheel: function (e) { if (e.isTrusted === false) return; self.recordScroll(e); },
      keydown: function (e) { if (e.isTrusted === false) return; self.recordKey(e); },
    };

    var passiveEvents = ["touchstart", "touchmove", "wheel"];
    var keys = Object.keys(this._handlers);
    for (var i = 0; i < keys.length; i++) {
      var evt = keys[i];
      var opts = passiveEvents.indexOf(evt) >= 0 ? { passive: true } : undefined;
      target.addEventListener(evt, this._handlers[evt], opts);
    }

    // Gyroscope
    this._handlers._gyro = function (e) { self.recordGyro(e); };
    if (
      typeof DeviceMotionEvent !== "undefined" &&
      typeof DeviceMotionEvent.requestPermission === "function"
    ) {
      var requestGyro = function () {
        DeviceMotionEvent.requestPermission()
          .then(function (state) {
            if (state === "granted") {
              window.addEventListener("devicemotion", self._handlers._gyro);
            }
          })
          .catch(function () {});
        target.removeEventListener("click", requestGyro);
      };
      this._handlers._gyroRequest = requestGyro;
      target.addEventListener("click", requestGyro);
    } else {
      window.addEventListener("devicemotion", this._handlers._gyro);
    }

    this._target = target;
  };

  /**
   * Stop observing. Removes all event listeners, pending timers and
   * the gyroscope permission handler. Safe to call twice.
   */
  EDNAEngine.prototype.destroy = function () {
    if (!this._observed) return;
    var keys = Object.keys(this._handlers);
    for (var i = 0; i < keys.length; i++) {
      var name = keys[i];
      if (name === "_gyro") {
        window.removeEventListener("devicemotion", this._handlers._gyro);
      } else if (name === "_gyroRequest") {
        if (this._target)
          this._target.removeEventListener("click", this._handlers._gyroRequest);
      } else {
        this._target.removeEventListener(name, this._handlers[name]);
      }
      delete this._handlers[name];
    }
    if (this.scrollTimeout) { clearTimeout(this.scrollTimeout); this.scrollTimeout = null; }
    if (this.burstTimeout) { clearTimeout(this.burstTimeout); this.burstTimeout = null; }
    if (this._activeChallenge && this._activeChallenge._timer) {
      clearTimeout(this._activeChallenge._timer);
      this._activeChallenge._timer = null;
      this._activeChallenge.status = "cancelled";
      this._activeChallenge = null;
    }
    this._unbindChallengeCapture();
    this.scrollActive = false;
    this.currentBurst = 0;
    this._observed = false;
  };

  /**
   * Get the current human proof result.
   * @returns {{ confidence: number, classification: string, signals: object, ... }}
   */
  EDNAEngine.prototype.getHumanProof = function () {
    return this.analyze();
  };

  /**
   * Compare this session's profile to another profile hash (stub for future implementation).
   * @param {string} otherProfileHash
   * @returns {{ sameHuman: boolean, confidence: number }}
   */
  EDNAEngine.prototype.compareTo = function (otherProfileHash) {
    // Future: implement semantic profile comparison
    return { sameHuman: false, confidence: 0, note: "Not yet implemented" };
  };

  /**
   * Render the required attribution seal into a container element.
   * @param {string|HTMLElement} container - CSS selector or DOM element
   * @param {object} [opts] - Options: { size: 48, score: null (auto) }
   */
  EDNAEngine.prototype.showSeal = function (container, opts) {
    opts = opts || {};
    var size = opts.size || 48;
    var el =
      typeof container === "string"
        ? document.querySelector(container)
        : container;
    if (!el) return;

    var self = this;

    function render() {
      var result = self.analyze();
      var score = Math.round(result.confidence * 100);
      var r = size * 0.38;
      var c = 2 * Math.PI * r;
      var off = c * (1 - score / 100);
      var color = score >= 99 ? "#4ADE80" : "#2563EB";

      el.innerHTML =
        '<a href="https://openos.space" target="_blank" rel="noopener" ' +
        'style="display:inline-flex;align-items:center;gap:' +
        size * 0.2 +
        "px;background:rgba(10,10,15,0.8);border:1px solid rgba(37,99,235,0.25);" +
        "border-radius:" +
        (size / 2 + 20) +
        "px;padding:" +
        size * 0.12 +
        "px " +
        size * 0.3 +
        "px " +
        size * 0.12 +
        "px " +
        size * 0.15 +
        'px;text-decoration:none;font-family:-apple-system,sans-serif">' +
        '<svg viewBox="0 0 ' +
        size +
        " " +
        size +
        '" width="' +
        size +
        '" height="' +
        size +
        '">' +
        '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r +
        '" fill="none" stroke="rgba(37,99,235,0.15)" stroke-width="2"/>' +
        '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r +
        '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round"' +
        ' stroke-dasharray="' + c + '" stroke-dashoffset="' + off + '"' +
        ' transform="rotate(-90 ' + size / 2 + " " + size / 2 + ')"/>' +
        '<text x="' + size / 2 + '" y="' + (size / 2 + 1) +
        '" text-anchor="middle" dominant-baseline="middle"' +
        ' style="font-size:' + size * 0.28 + "px;fill:" + color +
        ';font-weight:700">' + score + "</text>" +
        "</svg>" +
        "<div>" +
        '<div style="font-size:' + size * 0.2 +
        'px;font-weight:600;color:#ccc;letter-spacing:0.5px">Human Proof</div>' +
        '<div style="font-size:' + size * 0.16 +
        'px;color:#666">by <span style="color:#2563EB;font-weight:600">@sebklaey</span> standard</div>' +
        "</div></a>";
    }

    render();
    this._sealInterval = setInterval(render, 1000);
  };

  // ═══════════════════════════════════════════
  // PUBLIC CONSTRUCTOR
  // ═══════════════════════════════════════════

  function EDNA() {
    this._engine = new EDNAEngine();
    this._botCheckInterval = null;
  }

  EDNA.prototype.observe = function (target) {
    this._engine.observe(target);
    return this;
  };

  EDNA.prototype.destroy = function () {
    this._engine.destroy();
    if (this._engine._sealInterval) { clearInterval(this._engine._sealInterval); this._engine._sealInterval = null; }
    if (this._botCheckInterval) { clearInterval(this._botCheckInterval); this._botCheckInterval = null; }
  };

  EDNA.prototype.getHumanProof = function () {
    return this._engine.getHumanProof();
  };

  /**
   * Descriptive sensoric reading — observed measurements, no humanness scoring.
   */
  EDNA.prototype.getSensoricReading = function () {
    return this._engine.getSensoricReading();
  };

  /**
   * Temporal profile — event-rate windows, tempo trend, observed pauses.
   */
  EDNA.prototype.getTemporalProfile = function () {
    return this._engine.getTemporalProfile();
  };

  /**
   * Human context for AI — structured, time-aware, cautiously-worded context
   * indicators with explicit uncertainty and stated limits.
   * Pass { since: secondsSinceSessionStart } for a delta context (v1.2).
   */
  EDNA.prototype.getHumanContext = function (opts) {
    return this._engine.getHumanContext(opts);
  };

  /**
   * Mark an AI response (v1.2 — response pairing). Call whenever the AI
   * answers; the engine compares the human's interaction in the window
   * before vs after each response. Purely on-device, descriptive.
   */
  EDNA.prototype.markAIResponse = function (label) {
    return this._engine.markAIResponse(label);
  };

  /** Response impact pairs for all AI response markers (v1.2). */
  EDNA.prototype.getResponseImpact = function (windowSec) {
    return this._engine.getResponseImpact(windowSec);
  };

  /** Session segments — interaction modes over time (v1.2). */
  EDNA.prototype.getSessionSegments = function (windowSec) {
    return this._engine.getSessionSegments(windowSec);
  };

  /**
   * Start a challenge-response micro-task (v1.3) — the independent trust
   * channel a mimicry bot cannot fake. Types: 'rhythm' (two taps ~targetMs
   * apart), 'hold' (press & hold ~targetMs with natural micro-motion),
   * 'move' (curved pointer path to a target zone). Rare, gentle, never
   * blocking; separate from getHumanProof scoring.
   * @returns {string} challenge id
   */
  EDNA.prototype.startChallenge = function (opts, onComplete) {
    return this._engine.startChallenge(opts, onComplete);
  };

  /** Feed a challenge event programmatically (tests, non-DOM hosts). */
  EDNA.prototype.feedChallengeEvent = function (kind, e) {
    this._engine.feedChallengeEvent(kind, e);
    return this;
  };

  /** Result of one challenge: { id, type, status, score, reasons }. */
  EDNA.prototype.challengeResult = function (id) {
    return this._engine.challengeResult(id);
  };

  /** Aggregated challenge trust { challenges, completed, passed, trust }. */
  EDNA.prototype.getChallengeTrust = function () {
    return this._engine.getChallengeTrust();
  };

  /**
   * WebAuthn hardware gate (v1.5.1, fifth verification gate) — register the
   * platform credential created at Genesis so unlockWebAuthnGate() can
   * verify assertions against it. Accepts the credential public key as
   * SPKI (base64url, `spki`) or as a JWK (`publicKeyJwk`).
   * @returns {boolean} true when the credential was accepted
   */
  EDNA.prototype.setWebAuthnCredential = function (credential) {
    return this._engine.setWebAuthnCredential(credential);
  };

  /** Current state of the WebAuthn hardware gate. */
  EDNA.prototype.getWebAuthnGate = function () {
    return this._engine.getWebAuthnGate();
  };

  /**
   * Unlock the WebAuthn hardware gate — asks the platform authenticator
   * (Touch ID / Face ID / Android biometrics / hardware security key) for a
   * user-verified assertion and verifies it locally. No server involved.
   * @returns {Promise<{ok: boolean, at: number|null, error?: string}>}
   */
  EDNA.prototype.unlockWebAuthnGate = function () {
    return this._engine.unlockWebAuthnGate();
  };

  /**
   * Finalize the active challenge early — e.g. when the move target has been
   * reached and waiting out the full window adds nothing. No-op when no
   * challenge is pending. The completion callback fires exactly once.
   * @returns {object|null} challenge result (like challengeResult)
   */
  EDNA.prototype.finalizeChallenge = function () {
    var ch = this._engine._activeChallenge;
    if (ch && ch.status === "pending") this._engine._finalizeChallenge(ch);
    return ch ? this._engine.challengeResult(ch.id) : null;
  };

  /**
   * Hardware attestation hook (v1.3) — store metadata after a REAL
   * attestation by the host app (WebAuthn, device integrity). Never faked.
   */
  EDNA.prototype.setAttestation = function (a) {
    this._engine.setAttestation(a);
    return this;
  };

  /**
   * Record the user's explicit consent (required before any export).
   * @param {boolean} granted
   * @param {object} [scope] - e.g. { export: true, mcp: true }
   */
  EDNA.prototype.setConsent = function (granted, scope) {
    this._engine.setConsent(granted, scope);
    return this;
  };

  EDNA.prototype.getConsent = function () {
    return this._engine.getConsent();
  };

  /**
   * Export path — throws without explicit consent (scope.export).
   * The only supported way to move EDNA data off the device.
   */
  EDNA.prototype.exportReading = function () {
    return this._engine.exportReading();
  };

  EDNA.prototype.compareTo = function (hash) {
    return this._engine.compareTo(hash);
  };

  EDNA.prototype.showSeal = function (container, opts) {
    this._engine.showSeal(container, opts);
    return this;
  };

  EDNA.prototype.onBotDetected = function (callback) {
    var self = this;
    this._botCheckInterval = setInterval(function () {
      var result = self._engine.analyze();
      if (result.classification === "bot" || result.classification === "likely_bot") {
        callback(result);
      }
    }, 1000);
  };

  EDNA.VERSION = "1.5.1-main.1";

  return EDNA;
});
