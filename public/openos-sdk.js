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
 */
(function () {
  "use strict";

  const VERIFY_URL = "https://openos.space/verify";
  const API_URL = "https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1/verify-identity";
  const EDNA_SCRIPT = "https://openos.space/edna.js";
  const TOTAL_ROUNDS = 24;
  const ROUND_DURATION_MS = 4000;

  function loadEdna() {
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
     * Simplest integration: just call OpenOS.login() and handle the callback.
     *
     * @param {Object} opts
     * @param {string} opts.apiKey - Your API key (osk_...)
     * @param {string} opts.redirectUri - URL to redirect back to after verification
     * @param {string} [opts.state] - Optional state parameter (CSRF protection)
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
     * HANDLE CALLBACK — Call this on your callback page to extract the verification result.
     *
     * @returns {{ verified: boolean, token: string|null, matchCount: number|null, state: string|null }}
     */
    handleCallback: function () {
      var params = new URLSearchParams(window.location.search);
      return {
        verified: params.get("verified") === "true",
        token: params.get("token"),
        matchCount: parseInt(params.get("match_count") || "0", 10),
        state: params.get("state"),
      };
    },

    /**
     * CREATE LOGIN BUTTON — Renders a styled "Sign in with OpenOS" button.
     *
     * @param {Object} opts
     * @param {string} opts.apiKey - Your API key
     * @param {string} opts.redirectUri - Callback URL
     * @param {string|HTMLElement} opts.container - CSS selector or DOM element
     * @param {string} [opts.state] - CSRF state
     * @param {string} [opts.theme] - "dark" (default) or "light"
     * @param {string} [opts.size] - "default" or "compact"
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
        '<circle cx="12" cy="12" r="10" stroke="' + (isDark ? '#FF2E63' : '#FF2E63') + '" stroke-width="2"/>' +
        '<circle cx="12" cy="12" r="4" fill="' + (isDark ? '#08D9D6' : '#08D9D6') + '"/>' +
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

    // === HEADLESS VERIFY (existing) ===
    verify: async function (opts) {
      var apiKey = (opts && opts.apiKey);
      var onVerified = opts && opts.onVerified;
      var onError = opts && opts.onError;
      var onProgress = opts && opts.onProgress;
      if (!apiKey) return onError && onError(new Error("apiKey is required"));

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

        var resp = await fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-api-key": apiKey },
          body: JSON.stringify({ samples: samples }),
        });

        var result = await resp.json();
        if (!resp.ok) return onError && onError(new Error(result.error || "Verification failed"));
        onVerified && onVerified(result);
      } catch (err) {
        onError && onError(err);
      }
    },

    // === WIDGET (existing) ===
    widget: function (opts) {
      var apiKey = opts && opts.apiKey;
      var position = (opts && opts.position) || "bottom-right";
      var onVerified = opts && opts.onVerified;
      var onError = opts && opts.onError;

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
        '<style>@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}</style>';
      document.body.appendChild(container);

      var dot = container.querySelector("#openos-dot");
      var status = container.querySelector("#openos-status");
      var bar = container.querySelector("#openos-bar");
      var ballCanvas = container.querySelector("#openos-ball");

      // Mini billiard ball animation in widget
      (function initBall() {
        var bCtx = ballCanvas.getContext("2d");
        var bx = 100, by = 60, bvx = 2.5, bvy = 1.8, br = 8;
        var bW = 200, bH = 120, running = true;

        ballCanvas.addEventListener("mousedown", function (e) {
          var rect = ballCanvas.getBoundingClientRect();
          var mx = e.clientX - rect.left, my = e.clientY - rect.top;
          var dx = mx - bx, dy = my - by;
          if (Math.sqrt(dx * dx + dy * dy) < br * 4) {
            var a = Math.atan2(-dy, -dx);
            var sp = 8 + Math.random() * 5;
            bvx = Math.cos(a) * sp; bvy = Math.sin(a) * sp;
          }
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

        // Stop when verified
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
  };
})();
