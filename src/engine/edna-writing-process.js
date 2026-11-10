/**
 * EDNA Writing Process — the genesis channel of written text.
 *
 * Observes HOW a text comes into being — in four measurement areas:
 *   1. typing bursts   (rhythm + length of continuous typing sequences)
 *   2. thinking pauses (interruptions during formulation — measurable; the
 *      REASON for a pause is not)
 *   3. corrections     (backspaces, deletions, re-entries)
 *   4. writing dynamics (tempo changes within a composition, as a quantized
 *      timeline — so an AI can read how the process DEVELOPS, not just a
 *      single aggregate value)
 *
 * Never WHAT is written. Designed for the sensor-bridge / MCP pipeline:
 * everything the AI receives is quantized pattern data; keystroke content
 * and raw timings never leave the device.
 *
 * UMD: works as <script> (window.EDNAWritingProcess) and CommonJS/ESM import.
 *
 * Honest limits (carried in every output):
 *   - describes observed motor process, never content
 *   - quantized buckets, not raw intervals
 *   - a pause is measurable — its reason is not; no emotional, cognitive,
 *     health or intent inference is made
 *
 * License: EPCAL-1.0 — main live production; engine evaluation free, product usage paid.
 * Copyright (c) 2026 Sebastian Kläy (@sebklaey) — SEBKLAEY© Agency
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else if (typeof define === "function" && define.amd) define([], factory);
  else root.EDNAWritingProcess = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var VERSION = "0.2.0-draft";
  var BURST_GAP_MS = 900;     // printable keys closer than this = one burst
  var PAUSE_MS = 1500;        // gap that counts as a pause
  var LONG_PAUSE_MS = 3000;   // gap that counts as a thinking pause
  var PHASE_BUCKETS = 12;     // quantized process timeline length
  var DYNAMICS_MIN_KEYS = 10; // below this, direction is insufficient_data
  var MARK_CAP = 4000;        // local memory bound; on overflow the oldest quarter is dropped

  function bucketMs(ms) {
    if (ms < 500) return "<500ms";
    if (ms < 1000) return "0.5-1s";
    if (ms < 2000) return "1-2s";
    if (ms < 5000) return "2-5s";
    return ">5s";
  }
  function bucketRatio(r) {
    if (r <= 0) return "0%";
    if (r < 0.05) return "<5%";
    if (r < 0.15) return "5-15%";
    if (r < 0.30) return "15-30%";
    return ">30%";
  }
  function bucketLen(n) {
    if (n < 5) return String(n);
    if (n < 12) return "5-11";
    if (n < 25) return "12-24";
    return ">24";
  }
  function bucketTempo(kps) { // keys per active second within a window
    if (kps < 2) return "<2/s";
    if (kps < 5) return "2-5/s";
    if (kps < 8) return "5-8/s";
    return ">8/s";
  }
  function median(arr) {
    if (!arr.length) return 0;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
  }

  function create(opts) {
    opts = opts || {};
    var now = opts.now || function () { return Date.now(); };
    var o = {
      keystrokes: 0,          // printable keys only
      lastPrintT: null,
      burstChars: 0, bursts: 0,
      pauseDurs: [], longPauses: 0,
      corrRuns: 0, corrRunOpen: false, deletedEst: 0,
      typedTotal: 0,
      t0: null, tEnd: null,
      marks: [],            // {t, c} — local only, capped; binned at read time over the FIXED span
      lossy: false,         // set when the local mark buffer overflowed (oldest quarter dropped)
      attached: [],
    };

    function recordKey(key, t) {
      if (typeof key !== "string" || !key) return;
      if (typeof t !== "number") t = now();
      if (o.t0 === null) o.t0 = t;

      var correcting = key === "Backspace" || key === "Delete";
      if (correcting) {
        if (!o.corrRunOpen) { o.corrRuns++; o.corrRunOpen = true; }
        o.deletedEst++;
      } else {
        // any other key (printable, Enter, space) advances composition
        o.corrRunOpen = false;
        o.keystrokes++;
        o.typedTotal++;
        if (o.lastPrintT !== null) {
          var gap = t - o.lastPrintT;
          if (gap >= PAUSE_MS) {
            o.pauseDurs.push(gap);
            if (gap >= LONG_PAUSE_MS) o.longPauses++;
            o.bursts++;               // previous burst closed by the pause
          }
        }
        if (o.lastPrintT === null || t - o.lastPrintT < BURST_GAP_MS) o.burstChars++;
        o.lastPrintT = t;
      }
      if (o.marks.length >= MARK_CAP) {
        o.marks.splice(0, MARK_CAP >> 2); // drop oldest quarter, keep the stream bounded
        o.lossy = true;
      }
      o.marks.push({ t: t, c: correcting ? 1 : 0 });
      o.tEnd = t;
    }

    function attach(el) {
      if (!el || !el.addEventListener) return;
      var h = function (e) { recordKey(e.key); };
      el.addEventListener("keydown", h, true);
      o.attached.push({ el: el, h: h });
    }
    function detach() {
      o.attached.forEach(function (a) { a.el.removeEventListener("keydown", a.h, true); });
      o.attached = [];
    }

    // bin the local marks into the quantized timeline over the FIXED span
    // [t0, tEnd] — boundaries never move as the composition grows
    function binPhases() {
      var span = Math.max(1, o.tEnd - o.t0);
      var bins = new Array(PHASE_BUCKETS).fill(null).map(function () { return { t: 0, c: 0, first: null, last: null }; });
      o.marks.forEach(function (m) {
        var i = Math.floor(((m.t - o.t0) / span) * PHASE_BUCKETS);
        i = Math.max(0, Math.min(PHASE_BUCKETS - 1, i));
        var b = bins[i];
        if (m.c) b.c++; else b.t++;
        if (b.first === null || m.t < b.first) b.first = m.t;
        if (b.last === null || m.t > b.last) b.last = m.t;
      });
      return bins;
    }

    // tempo (keys per active second) within one phase bucket
    function phaseTempo(p) {
      if (!p.t || p.first === null || p.last === null) return "none";
      var span = Math.max(50, p.last - p.first + 50); // small floor: single keys still yield a rate
      return bucketTempo(p.t / (span / 1000));
    }

    function dynamics() {
      if (o.keystrokes < DYNAMICS_MIN_KEYS || o.tEnd - o.t0 < 2000) {
        return { direction: "insufficient_data", earlyTempoBucket: "none", lateTempoBucket: "none" };
      }
      var mid = o.t0 + (o.tEnd - o.t0) / 2;
      var eKeys = 0, lKeys = 0, eFirst = null, eLast = null, lFirst = null, lLast = null;
      o.marks.forEach(function (m) {
        if (m.c) return;
        if (m.t < mid) { eKeys++; if (eFirst === null || m.t < eFirst) eFirst = m.t; if (eLast === null || m.t > eLast) eLast = m.t; }
        else { lKeys++; if (lFirst === null || m.t < lFirst) lFirst = m.t; if (lLast === null || m.t > lLast) lLast = m.t; }
      });
      var eMs = eFirst !== null ? Math.max(200, eLast - eFirst + 200) : 0;
      var lMs = lFirst !== null ? Math.max(200, lLast - lFirst + 200) : 0;
      var eRate = eMs ? eKeys / (eMs / 1000) : 0;
      var lRate = lMs ? lKeys / (lMs / 1000) : 0;
      var dir = "stable";
      if (eKeys >= 3 && lKeys >= 3) {
        if (lRate > eRate * 1.15) dir = "accelerating";
        else if (lRate < eRate * 0.85) dir = "decelerating";
      }
      return { direction: dir, earlyTempoBucket: bucketTempo(eRate), lateTempoBucket: bucketTempo(lRate) };
    }

    function getProcess() {
      if (o.keystrokes < 5 || o.t0 === null) return null;
      var observedMs = Math.max(0, o.tEnd - o.t0);
      var closedBursts = o.bursts + 1; // final open burst closes at read time
      var avgBurst = o.keystrokes / Math.max(1, closedBursts);
      var ratio = o.typedTotal > 0 ? o.deletedEst / o.typedTotal : 0;
      var bins = binPhases();
      var timeline = bins.map(function (p, i) {
        return {
          position: Math.round((i / PHASE_BUCKETS) * 100) + "-" + Math.round(((i + 1) / PHASE_BUCKETS) * 100) + "%",
          activity: p.t === 0 && p.c === 0 ? "idle" : p.c > p.t ? "correcting" : "typing",
          tempoBucket: phaseTempo(p),
        };
      });
      var out = {
        version: 1, channel: "writing-process",
        observedMs: observedMs,
        keystrokes: o.keystrokes,
        bursts: { count: closedBursts, avgLenBucket: bucketLen(Math.round(avgBurst)) },
        pauses: { count: o.pauseDurs.length, longCount: o.longPauses, medianBucket: bucketMs(median(o.pauseDurs)) },
        corrections: { runs: o.corrRuns, reworkRatioBucket: bucketRatio(ratio) },
        dynamics: dynamics(),
        timeline: timeline,
        limits: [
          "process patterns only — never content, never key identity",
          "quantized buckets, not raw timing intervals",
          "a pause is measurable — its reason is not",
          "describes observed motor behavior — not an emotional, cognitive or health inference",
        ],
      };
      if (o.lossy) out.note = "local mark buffer overflowed — oldest quarter dropped (summary values unaffected)";
      return out;
    }

    function reset() {
      detach();
      return create({ now: now });
    }

    var inst = { recordKey: recordKey, attach: attach, detach: detach, getProcess: getProcess, reset: reset, VERSION: VERSION };
    if (opts.element) attach(opts.element);
    return inst;
  }

  return { create: create, VERSION: VERSION };
});
