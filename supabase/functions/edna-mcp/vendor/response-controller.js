/**
 * EDNA Adaptive Response Layer — Response Controller
 *
 * Translates consent-shared sensoric dynamics into cautious, structured
 * RESPONSE GUIDANCE for an AI assistant. This is steering input, not command:
 * the model keeps full control and the user can override the mode at any time.
 *
 * Hard separation of concerns (architecture invariant):
 *   1. Human Detection   — edna.getHumanProof()  (trust label; NEVER used here)
 *   2. Sensoric Context  — edna.getHumanContext() (observed dynamics; input here)
 *   3. Response Adaptation — THIS MODULE (suggestions only)
 *
 * Design rules:
 *   - The humanness confidence score is NOT an input to mode selection.
 *     A human at 99.9% does not need different answers than one at 90%.
 *   - Modes are derived from INTERACTION FEATURES: tempo, pauses, corrections,
 *     channel shifts, session phase, message length pattern.
 *   - Mode switches are sticky (cooldown) — guidance never oscillates.
 *   - Every suggestion carries its observed evidence and explicit limits.
 *   - No emotional diagnosis. Ever. "Not what it means, what was observed."
 *
 * Modes: FLOW · FOCUS · EXPLORE · EXECUTE · REFLECT
 *
 * Usage (browser or Node):
 *   var g = EDNAResponse.getResponseGuidance({ context: edna.getHumanContext() });
 *   // → { mode, style, signals, rationale, limits }
 *
 * Copyright (c) 2026 Sebastian Kläy (@sebklaey) — EPCAL-1.0
 * EDNA Adaptive Response Layer — main live production; engine evaluation free, product usage paid (EPCAL-1.0).
 */

(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.EDNAResponse = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var MODES = ["FLOW", "FOCUS", "EXPLORE", "EXECUTE", "REFLECT"];

  // Mode style baselines — the model may adapt further; these are defaults.
  var STYLE = {
    FLOW: {
      length: "medium", detailDepth: "moderate", initiative: "high",
      creativityVsAnalysis: 0.7, followUps: "open-ended", tempo: "relaxed", tone: "conversational",
    },
    FOCUS: {
      length: "thorough", detailDepth: "high", initiative: "low",
      creativityVsAnalysis: 0.25, followUps: "clarifying-only", tempo: "measured", tone: "precise",
    },
    EXPLORE: {
      length: "medium", detailDepth: "moderate", initiative: "high",
      creativityVsAnalysis: 0.9, followUps: "expansive", tempo: "unhurried", tone: "curious",
    },
    EXECUTE: {
      length: "compact", detailDepth: "actionable-only", initiative: "low",
      creativityVsAnalysis: 0.1, followUps: "confirm-next-step", tempo: "direct", tone: "neutral",
    },
    REFLECT: {
      length: "medium", detailDepth: "contextual", initiative: "moderate",
      creativityVsAnalysis: 0.5, followUps: "connecting", tempo: "reflective", tone: "considered",
    },
  };

  function num(x, dflt) {
    return typeof x === "number" && isFinite(x) ? x : dflt;
  }

  /**
   * Extract interaction features from the human-context structure
   * (edna.getHumanContext()). Defensive: every feature falls back to neutral.
   */
  function extractFeatures(context) {
    var f = {
      tempoTrend: "insufficient_data",
      eventsPerMinute: 0,
      elapsedSec: 0,
      pauseCount: 0,
      channelShifts: 0,
      correctionRate: 0, // backspace/delete ratio if the host shares it
      activeChannels: 0,
      meanMessageLength: 0,
      messageCount: 0,
    };
    if (!context || typeof context !== "object") return f;

    var dq = context.dataQuality || {};
    f.elapsedSec = num(dq.elapsedSec, 0);
    f.activeChannels = num(dq.activeChannels, 0);
    f.challengeTrust = dq.challengeTrust;

    var idyn = context.interactionDynamics || {};
    f.eventsPerMinute = num(idyn.eventsPerMinute, 0);
    // Engine fact: interactionDynamics.tempoTrend is an object {direction, ratio};
    // the flat string lives in tempoDirection (and in changes.tempoDirection).
    // Normalize defensively to a string.
    f.tempoTrend =
      (typeof idyn.tempoDirection === "string" && idyn.tempoDirection) ||
      (typeof idyn.tempoTrend === "string" && idyn.tempoTrend) ||
      (idyn.tempoTrend && typeof idyn.tempoTrend.direction === "string" && idyn.tempoTrend.direction) ||
      (context.changes && typeof context.changes.tempoDirection === "string" && context.changes.tempoDirection) ||
      f.tempoTrend;

    // Pauses — the engine's getHumanContext() carries the structured count at
    // context.pauses.count; the indicators list lives under contextIndicators
    // (full context) or indicators (delta context). Read every documented shape.
    if (context.pauses && typeof context.pauses.count === "number") {
      f.pauseCount = context.pauses.count;
    }

    // indicator list: { id, value } — tempo, pauses, channel_shifts, corrections…
    var ind = (context.contextIndicators || []).concat(
      context.indicators || [],
      ((context.human_context || {}).indicators) || []
    );
    for (var i = 0; i < ind.length; i++) {
      var it = ind[i];
      if (!it || !it.id) continue;
      if (it.id === "interaction_tempo") f.tempoTrend = it.value;
      if (it.id === "pauses") {
        var m = String(it.value).match(/(\d+)/);
        // structured count wins; the indicator string only fills the gap
        if (f.pauseCount === 0 && m) f.pauseCount = parseInt(m[1], 10);
      }
      if (it.id === "channel_shifts") {
        var cs = String(it.value).split(",").filter(Boolean).length;
        f.channelShifts = it.value === "none" || it.value === "" ? 0 : cs;
      }
      if (it.id === "corrections" || it.id === "correction_rate") {
        var cm = String(it.value).match(/([\d.]+)/);
        f.correctionRate = cm ? parseFloat(cm[1]) : 0;
      }
    }

    // optional host-shared message statistics (explicitly consented)
    var msg = context.messageStats || context.messages || null;
    if (msg) {
      f.messageCount = num(msg.count, 0);
      f.meanMessageLength = num(msg.meanLength, 0);
    }
    return f;
  }

  /**
   * Choose a mode from features. Deterministic, documented, cautious.
   * Priority order encodes conservatism: corrections and explicit directness
   * outrank creative signals.
   */
  function chooseMode(f) {
    var reasons = [];

    // 1) Many corrections → FOCUS: fewer assumptions, precise follow-ups.
    if (f.correctionRate >= 0.15) {
      reasons.push("correction rate " + f.correctionRate + " ≥ 0.15 → fewer assumptions, precise follow-ups");
      return { mode: "FOCUS", reasons: reasons };
    }

    // 2) Short, direct communication → EXECUTE.
    if (f.messageCount >= 3 && f.meanMessageLength > 0 && f.meanMessageLength <= 25) {
      reasons.push("short direct messages (mean " + f.meanMessageLength + " chars) → concrete steps, minimal theory");
      return { mode: "EXECUTE", reasons: reasons };
    }

    // 3) Sustained concentration → FOCUS (analytical depth).
    if (f.elapsedSec >= 600 && f.tempoTrend === "stable" && f.eventsPerMinute >= 20) {
      reasons.push("long stable concentration (" + Math.round(f.elapsedSec / 60) + " min, stable tempo) → detailed and analytical");
      return { mode: "FOCUS", reasons: reasons };
    }

    // 4) Fast creative exchange → FLOW.
    if (f.eventsPerMinute >= 45 && (f.tempoTrend === "accelerating" || f.tempoTrend === "stable")) {
      reasons.push("fast exchange (" + f.eventsPerMinute + " events/min) → spontaneous, idea-rich");
      return { mode: "FLOW", reasons: reasons };
    }

    // 5) Slow, exploratory, shifting channels → EXPLORE.
    if ((f.tempoTrend === "decelerating" || f.eventsPerMinute < 20) && f.channelShifts >= 2) {
      reasons.push("unhurried, shifting channels → explore new possibilities");
      return { mode: "EXPLORE", reasons: reasons };
    }

    // 6) Mature session with pauses → REFLECT (continuity across the session).
    if (f.elapsedSec >= 900 && f.pauseCount >= 2) {
      reasons.push("mature session with pauses → connect developments, consider context");
      return { mode: "REFLECT", reasons: reasons };
    }

    reasons.push("no dominant pattern → neutral default");
    return { mode: "FLOW", reasons: reasons, isDefault: true };
  }

  /**
   * Sticky mode hysteresis: only switch away from the current mode when a new
   * mode is preferred for `cooldown` consecutive calls. Prevents oscillation.
   */
  function applyHysteresis(preferred, state, cooldown) {
    if (!state) return preferred;
    if (state.current === preferred.mode) {
      state.streak = (state.streak || 0) + 1;
      return preferred;
    }
    if (state.pending === preferred.mode) {
      state.streak = (state.streak || 0) + 1;
    } else {
      state.pending = preferred.mode;
      state.streak = 1;
    }
    if (state.streak >= cooldown) {
      var out = { mode: state.pending, reasons: preferred.reasons, switched: true };
      state.current = state.pending;
      state.pending = null;
      state.streak = 0;
      return out;
    }
    return { mode: state.current || preferred.mode, reasons: preferred.reasons, held: true };
  }

  /**
   * Main entry.
   * @param {object} input
   *   context  — edna.getHumanContext() output (optional but recommended)
   *   modeState— caller-owned sticky state object (optional)
   *   opts     — { cooldown (default 3), currentMode }
   * @returns {object} guidance — see below. Never throws on odd input.
   */
  function getResponseGuidance(input, opts) {
    input = input || {};
    opts = opts || {};
    var cooldown = num(opts.cooldown, 3);
    var features = extractFeatures(input.context);
    var preferred = chooseMode(features);
    var state = input.modeState || null;
    var final = state ? applyHysteresis(preferred, state, cooldown) : preferred;

    var style = {};
    var base = STYLE[final.mode] || STYLE.FLOW;
    for (var k in base) style[k] = base[k];

    // Temper style with observed features (bounded, cautious).
    if (features.correctionRate > 0.05 && style.followUps === "open-ended") {
      style.followUps = "gentle";
    }
    if (features.eventsPerMinute > 80) style.length = "compact";

    return {
      mode: final.mode,
      modeStatus: final.switched ? "switched" : final.held ? "held" : final.isDefault ? "default" : "suggested",
      overridable: true,
      style: style,
      availableModes: MODES.slice(),
      signals: {
        tempoTrend: features.tempoTrend,
        eventsPerMinute: features.eventsPerMinute,
        elapsedSec: features.elapsedSec,
        pauseCount: features.pauseCount,
        channelShifts: features.channelShifts,
        correctionRate: features.correctionRate,
        meanMessageLength: features.meanMessageLength,
        messageCount: features.messageCount,
      },
      rationale: final.reasons,
      limits: [
        "Steering suggestion only — the model and the user keep full control.",
        "Derived from observed interaction dynamics, not from the humanness score.",
        "Not an emotional or medical diagnosis; no inference of intentions or feelings.",
        "User can override the mode at any time (overridable: true).",
      ],
    };
  }

  return {
    getResponseGuidance: getResponseGuidance,
    MODES: MODES,
    VERSION: "0.1.0-draft",
  };
});
