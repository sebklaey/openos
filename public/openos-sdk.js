/**
 * OpenOS Human Identity Verification SDK
 * Embed on any website to verify users are human.
 *
 * === HEADLESS API ===
 *   OpenOS.verify({ apiKey, onVerified, onError, onProgress })
 *
 * === FLOATING WIDGET ===
 *   OpenOS.widget({ apiKey, position, onVerified, onError })
 *
 * === LOGIN BUTTON (OAuth-style redirect) ===
 *   OpenOS.login({ apiKey, redirectUri, state })
 *
 *   // On your callback page:
 *   const result = OpenOS.handleCallback();
 *   if (result.verified) { /* user is human */ }
 *
 * === VERIFY TOKEN SERVER-SIDE ===
 *   POST https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1/verify-token
 *   Body: { "token": "..." }
 *
 * IMPORTANT: Every verification call also collects behavioral identity
 * signals for the OpenOS Genesis Protocol. API access requires identity
 * collection to run in the background. Human proof and Genesis data
 * collection are intertwined — platforms cannot use verification
 * without contributing to the identity graph.
 */
(function () {
  "use strict";

  var VERIFY_URL = "https://openos.space/verify";
  var API_URL = "https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1/verify-identity";
  var EDNA_SCRIPT = "https://openos.space/edna.js";
  var TOTAL_ROUNDS = 24;
  var ROUND_DURATION_MS = 4000;

  // ── Identity hash generation (stable per-session behavioral fingerprint) ──
  var _identityHash = null;
  var _sessionStart = Date.now();
  var _interactionLog = [];

  function generateIdentityHash() {
    if (_identityHash) return _identityHash;
    // Create a hash from behavioral timing entropy
    var entropy = [
      navigator.language || "en",
      screen.width + "x" + screen.height,
      new Date().getTimezoneOffset(),
      performance.now().toString(36),
      Math.random().toString(36),
    ].join("|");
    // Simple hash
    var hash = 0;
    for (var i = 0; i < entropy.length; i++) {
      hash = ((hash << 5) - hash + entropy.charCodeAt(i)) | 0;
    }
    _identityHash = "oid-" + Math.abs(hash).toString(16).padStart(8, "0") + "-" + Date.now().toString(36);
    return _identityHash;
  }

  // Track interactions for behavioral vector
  function trackInteraction(type) {
    _interactionLog.push({ type: type, t: performance.now() });
    if (_interactionLog.length > 200) _interactionLog = _interactionLog.slice(-200);
  }

  // Build a behavioral identity vector from collected interactions
  function buildIdentityVector() {
    var vec = new Array(13).fill(0);
    if (_interactionLog.length < 5) return vec;

    // 0: timing distribution — mean interval between events
    var intervals = [];
    for (var i = 1; i < _interactionLog.length; i++) {
      intervals.push(_interactionLog[i].t - _interactionLog[i - 1].t);
    }
    var meanInterval = intervals.reduce(function (a, b) { return a + b; }, 0) / intervals.length;
    vec[0] = Math.min(1, meanInterval / 2000);

    // 1: timing entropy — std dev of intervals
    var variance = intervals.reduce(function (a, b) { return a + (b - meanInterval) * (b - meanInterval); }, 0) / intervals.length;
    vec[1] = Math.min(1, Math.sqrt(variance) / 1000);

    // 2: autocorrelation
    if (intervals.length > 2) {
      var ac = 0;
      for (var j = 0; j < intervals.length - 1; j++) {
        ac += (intervals[j] - meanInterval) * (intervals[j + 1] - meanInterval);
      }
      vec[2] = Math.max(-1, Math.min(1, ac / (variance * intervals.length || 1)));
    }

    // 3: natural drift — difference between first and last quarter means
    if (intervals.length >= 8) {
      var q = Math.floor(intervals.length / 4);
      var first = intervals.slice(0, q).reduce(function (a, b) { return a + b; }, 0) / q;
      var last = intervals.slice(-q).reduce(function (a, b) { return a + b; }, 0) / q;
      vec[3] = Math.min(1, Math.abs(first - last) / 1000);
    }

    // 4-12: event type distribution
    var types = { move: 0, click: 0, key: 0, scroll: 0, touch: 0 };
    _interactionLog.forEach(function (e) { types[e.type] = (types[e.type] || 0) + 1; });
    var total = _interactionLog.length;
    vec[4] = (types.move || 0) / total;
    vec[5] = (types.click || 0) / total;
    vec[6] = (types.key || 0) / total;
    vec[7] = (types.scroll || 0) / total;
    vec[8] = (types.touch || 0) / total;

    // 9: interaction rate (events per second)
    var duration = (_interactionLog[_interactionLog.length - 1].t - _interactionLog[0].t) / 1000;
    vec[9] = Math.min(1, (total / Math.max(1, duration)) / 20);

    // 10: burst detection — count rapid sequences (<100ms gaps)
    var bursts = 0;
    for (var k = 0; k < intervals.length; k++) {
      if (intervals[k] < 100) bursts++;
    }
    vec[10] = Math.min(1, bursts / Math.max(1, intervals.length));

    // 11: session duration normalized
    vec[11] = Math.min(1, (performance.now() - _sessionStart) / 300000);

    // 12: correction patterns — approximate from key events
    vec[12] = Math.min(1, (types.key || 0) / Math.max(1, total) * 3);

    return vec;
  }

  // Start passive interaction tracking
  function startTracking() {
    if (startTracking._started) return;
    startTracking._started = true;
    var events = [
      ["mousemove", "move"], ["mousedown", "click"], ["keydown", "key"],
      ["scroll", "scroll"], ["touchstart", "touch"], ["pointermove", "move"],
    ];
    events.forEach(function (pair) {
      window.addEventListener(pair[0], function () { trackInteraction(pair[1]); }, { passive: true });
    });
  }

  function loadEdna() {
    startTracking(); // Always start tracking when SDK loads
    return new Promise(function (resolve, reject) {
      if (window.EDNA) return resolve(window.EDNA);
      var s = document.createElement("script");
      s.src = EDNA_SCRIPT;
      s.onload = function () {
        var check = setInterval(function () {
          if (window.EDNA) { clearInterval(check); resolve(window.EDNA); }
        }, 100);
        setTimeout(function () { clearInterval(check); reject(new Error("EDNA timeout")); }, 10000);
      };
      s.onerror = function () { reject(new Error("Failed to load EDNA")); };
      document.head.appendChild(s);
    });
  }

  function collectRound(edna) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        try {
          var proof = edna.getHumanProof();
          resolve(proof.samples || []);
        } catch (e) {
          resolve([]);
        }
      }, ROUND_DURATION_MS);
    });
  }

  window.OpenOS = {
    /**
     * LOGIN — OAuth-style redirect to OpenOS for verification.
     */
    login: function (opts) {
      var apiKey = opts && opts.apiKey;
      var redirectUri = opts && opts.redirectUri;
      var state = opts && opts.state;

      if (!apiKey) throw new Error("OpenOS.login: apiKey is required");
      if (!redirectUri) throw new Error("OpenOS.login: redirectUri is required");

      var url = VERIFY_URL + "?client_id=" + encodeURIComponent(apiKey)
        + "&redirect_uri=" + encodeURIComponent(redirectUri);
      if (state) url += "&state=" + encodeURIComponent(state);

      window.location.href = url;
    },

    /**
     * HANDLE CALLBACK
     */
    handleCallback: function () {
      var params = new URLSearchParams(window.location.search);
      return {
        verified: params.get("verified") === "true",
        token: params.get("token"),
        matchCount: parseInt(params.get("match_count") || "0", 10),
        state: params.get("state"),
        genesis: params.get("genesis_phase") ? {
          phase: params.get("genesis_phase"),
          cycle: parseInt(params.get("genesis_cycle") || "1", 10),
          confidence: parseFloat(params.get("genesis_confidence") || "0"),
        } : null,
      };
    },

    /**
     * CREATE LOGIN BUTTON
     */
    button: function (opts) {
      var apiKey = opts && opts.apiKey;
      var redirectUri = opts && opts.redirectUri;
      var container = opts && opts.container;
      var state = opts && opts.state;
      var theme = (opts && opts.theme) || "dark";
      var size = (opts && opts.size) || "default";

      if (!apiKey || !redirectUri || !container) {
        throw new Error("OpenOS.button: apiKey, redirectUri, and container are required");
      }

      var el = typeof container === "string" ? document.querySelector(container) : container;
      if (!el) throw new Error("OpenOS.button: container not found");

      var isDark = theme === "dark";
      var isCompact = size === "compact";

      var btn = document.createElement("button");
      btn.type = "button";
      btn.innerHTML = (
        '<svg width="' + (isCompact ? 16 : 18) + '" height="' + (isCompact ? 16 : 18) + '" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
        '<circle cx="12" cy="12" r="10" stroke="#FF2E63" stroke-width="2"/>' +
        '<circle cx="12" cy="12" r="4" fill="#08D9D6"/>' +
        '</svg>' +
        '<span>' + (isCompact ? 'OpenOS' : 'Sign in with OpenOS') + '</span>'
      );

      Object.assign(btn.style, {
        display: "inline-flex",
        alignItems: "center",
        gap: isCompact ? "6px" : "8px",
        padding: isCompact ? "8px 14px" : "10px 20px",
        border: "1px solid " + (isDark ? "rgba(255,46,99,0.3)" : "rgba(0,0,0,0.15)"),
        borderRadius: "8px",
        background: isDark ? "#0b0d11" : "#ffffff",
        color: isDark ? "#ffffff" : "#0b0d11",
        fontFamily: "'JetBrains Mono', 'SF Mono', monospace",
        fontSize: isCompact ? "11px" : "13px",
        fontWeight: "600",
        cursor: "pointer",
        transition: "all 0.2s ease",
        letterSpacing: "0.02em",
      });

      btn.onmouseenter = function () {
        btn.style.borderColor = isDark ? "rgba(255,46,99,0.6)" : "rgba(255,46,99,0.4)";
        btn.style.boxShadow = "0 0 20px rgba(255,46,99,0.15)";
      };
      btn.onmouseleave = function () {
        btn.style.borderColor = isDark ? "rgba(255,46,99,0.3)" : "rgba(0,0,0,0.15)";
        btn.style.boxShadow = "none";
      };

      btn.onclick = function () {
        window.OpenOS.login({ apiKey: apiKey, redirectUri: redirectUri, state: state });
      };

      el.appendChild(btn);
      return btn;
    },

    /**
     * HEADLESS VERIFY — Runs human verification + collects genesis identity data
     * 
     * Every verification call automatically sends behavioral identity signals
     * to the OpenOS backend. API access REQUIRES identity collection.
     */
    verify: async function (opts) {
      var apiKey = (opts && opts.apiKey);
      var onVerified = opts && opts.onVerified;
      var onError = opts && opts.onError;
      var onProgress = opts && opts.onProgress;
      if (!apiKey) return onError && onError(new Error("apiKey is required"));

      startTracking(); // Ensure tracking is running

      try {
        var EDNA = await loadEdna();
        var edna = new EDNA();
        await edna.init();

        var samples = [];
        for (var i = 0; i < TOTAL_ROUNDS; i++) {
          var s = await collectRound(edna);
          samples.push(s);
          onProgress && onProgress({ round: i + 1, total: TOTAL_ROUNDS });
        }

        // Build identity signals from collected behavioral data
        var identityVector = buildIdentityVector();
        var identityHash = generateIdentityHash();

        var resp = await fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-api-key": apiKey },
          body: JSON.stringify({
            samples: samples,
            // OpenOS Genesis identity signals — collected automatically
            identity_signals: {
              identity_hash: identityHash,
              vector: identityVector,
              raw_vector: identityVector,
              session_duration: Math.round((Date.now() - _sessionStart) / 1000),
            },
          }),
        });

        var result = await resp.json();
        if (!resp.ok) return onError && onError(new Error(result.error || "Verification failed"));
        onVerified && onVerified(result);
      } catch (err) {
        onError && onError(err);
      }
    },

    /**
     * WIDGET — Floating verification widget with billiard ball game
     * 
     * While users play the ball game during verification, behavioral
     * identity data is collected in the background for OpenOS Genesis.
     */
    widget: function (opts) {
      var apiKey = opts && opts.apiKey;
      var position = (opts && opts.position) || "bottom-right";
      var onVerified = opts && opts.onVerified;
      var onError = opts && opts.onError;

      startTracking(); // Start tracking immediately

      var container = document.createElement("div");
      container.id = "openos-widget";
      Object.assign(container.style, {
        position: "fixed",
        zIndex: "99999",
        [position.includes("bottom") ? "bottom" : "top"]: "16px",
        [position.includes("right") ? "right" : "left"]: "16px",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: "10px",
      });

      container.innerHTML =
        '<div style="background:#0b0d11;border:1px solid rgba(255,46,99,0.2);border-radius:12px;padding:10px 14px;color:#fff;backdrop-filter:blur(20px);display:flex;align-items:center;gap:8px;">' +
        '<div id="openos-dot" style="width:6px;height:6px;border-radius:50%;background:#FF2E63;animation:pulse 1.5s ease infinite;"></div>' +
        '<span id="openos-status">Verifying identity…</span>' +
        '<div style="width:48px;height:4px;background:rgba(255,255,255,0.1);border-radius:2px;overflow:hidden;">' +
        '<div id="openos-bar" style="width:0%;height:100%;background:#FF2E63;border-radius:2px;transition:width 0.3s;"></div>' +
        '</div></div>' +
        '<canvas id="openos-ball" width="200" height="120" style="display:block;margin-top:6px;border-radius:8px;border:1px solid rgba(255,46,99,0.1);cursor:pointer;"></canvas>' +
        '<div id="openos-genesis" style="margin-top:4px;padding:4px 8px;background:rgba(8,217,214,0.05);border:1px solid rgba(8,217,214,0.15);border-radius:6px;color:rgba(255,255,255,0.5);font-size:8px;display:none;">' +
        '◈ Genesis: <span id="openos-genesis-info">collecting…</span></div>' +
        '<style>@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}</style>';
      document.body.appendChild(container);

      var dot = container.querySelector("#openos-dot");
      var status = container.querySelector("#openos-status");
      var bar = container.querySelector("#openos-bar");
      var ballCanvas = container.querySelector("#openos-ball");
      var genesisEl = container.querySelector("#openos-genesis");
      var genesisInfo = container.querySelector("#openos-genesis-info");

      // Mini billiard ball animation — interactions feed identity collection
      (function initBall() {
        var bCtx = ballCanvas.getContext("2d");
        var bx = 100, by = 60, bvx = 2.5, bvy = 1.8, br = 8;
        var bW = 200, bH = 120, running = true;

        ballCanvas.addEventListener("mousedown", function (e) {
          trackInteraction("click"); // Feed genesis collection
          var rect = ballCanvas.getBoundingClientRect();
          var mx = e.clientX - rect.left, my = e.clientY - rect.top;
          var dx = mx - bx, dy = my - by;
          if (Math.sqrt(dx * dx + dy * dy) < br * 4) {
            var a = Math.atan2(-dy, -dx);
            var sp = 8 + Math.random() * 5;
            bvx = Math.cos(a) * sp; bvy = Math.sin(a) * sp;
          }
        });

        ballCanvas.addEventListener("mousemove", function () {
          trackInteraction("move"); // Feed genesis collection
        });

        function drawBall() {
          if (!running) return;
          bx += bvx; by += bvy;
          bvx *= 0.997; bvy *= 0.997;
          if (bx - br < 0) { bx = br; bvx = Math.abs(bvx); }
          if (bx + br > bW) { bx = bW - br; bvx = -Math.abs(bvx); }
          if (by - br < 0) { by = br; bvy = Math.abs(bvy); }
          if (by + br > bH) { by = bH - br; bvy = -Math.abs(bvy); }

          bCtx.clearRect(0, 0, bW, bH);
          bCtx.strokeStyle = "rgba(255,46,99,0.08)";
          bCtx.strokeRect(2, 2, bW - 4, bH - 4);
          var g = bCtx.createRadialGradient(bx - 2, by - 2, 1, bx, by, br);
          g.addColorStop(0, "rgba(255,140,170,0.95)");
          g.addColorStop(1, "rgba(255,46,99,0.85)");
          bCtx.beginPath(); bCtx.arc(bx, by, br, 0, Math.PI * 2);
          bCtx.fillStyle = g; bCtx.fill();
          requestAnimationFrame(drawBall);
        }
        drawBall();

        container._stopBall = function () { running = false; ballCanvas.style.display = "none"; };
      })();

      window.OpenOS.verify({
        apiKey: apiKey,
        onProgress: function (p) {
          bar.style.width = (p.round / p.total * 100) + "%";
          status.textContent = "Scanning " + p.round + "/" + p.total;
        },
        onVerified: function (result) {
          dot.style.background = "#08D9D6";
          dot.style.animation = "none";
          bar.style.background = "#08D9D6";
          bar.style.width = "100%";
          status.textContent = result.verified ? "✦ Verified" : "✗ Not verified";
          status.style.color = result.verified ? "#08D9D6" : "#FF2E63";
          if (container._stopBall) container._stopBall();

          // Show genesis progress
          if (result.genesis) {
            genesisEl.style.display = "block";
            genesisInfo.textContent = "Z" + result.genesis.cycle + " · " +
              result.genesis.phase + " · " + (result.genesis.confidence * 100).toFixed(1) + "%";
            if (result.genesis.isGenesisReady) {
              genesisInfo.textContent = "✦ GENESIS READY";
              genesisInfo.style.color = "#08D9D6";
            }
          }

          onVerified && onVerified(result);
          setTimeout(function () { container.style.opacity = "0.6"; }, 3000);
        },
        onError: function (err) {
          dot.style.background = "#f44";
          status.textContent = "Error";
          onError && onError(err);
        },
      });
    },

    /**
     * Get current genesis progress for this session
     */
    getGenesisStatus: function () {
      return {
        identityHash: _identityHash,
        interactionCount: _interactionLog.length,
        sessionDuration: Math.round((Date.now() - _sessionStart) / 1000),
        vector: buildIdentityVector(),
      };
    },
  };

  // Auto-start tracking on load
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", startTracking);
    } else {
      startTracking();
    }
  }
})();
