/*!
 * OpenOS Human Verification — drop-in embed v1.1
 * Platforms add this once to their <head>:
 *   <script src="https://openos.space/embed.js"
 *           data-platform="yourdomain.com"
 *           data-key="pk_live_xxxxx" async></script>
 *
 * Show the live counter anywhere:
 *   <div data-openos-counter></div>
 *
 * EDNA-1 entropy stays in the browser — only variance statistics + SHA-256 hash
 * leave the page. No content, no URLs, no PII.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
(function () {
  if (window.__openos_loaded__) return;
  window.__openos_loaded__ = true;

  var INGEST_URL = "https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1/edna-ingest";
  var COUNTS_URL = "https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1/edna-counts";
  var script = document.currentScript;
  var PLATFORM_ID = (script && script.getAttribute("data-platform")) || "unknown";
  var PUBLIC_KEY = (script && script.getAttribute("data-key")) || "";
  var ENDPOINT = (script && script.getAttribute("data-endpoint")) || INGEST_URL;
  var COUNTS_ENDPOINT = (script && script.getAttribute("data-counts-endpoint")) || COUNTS_URL;
  var THEME = (script && script.getAttribute("data-theme")) || "auto";

  if (!PUBLIC_KEY) {
    console.warn("[OpenOS] data-key missing — heartbeat disabled.");
    return;
  }

  var entropy = {
    touch: [], mouse: [], accel: [], keys: [],
    sessionStart: performance.now(),
    sessionId: (crypto && crypto.randomUUID) ? crypto.randomUUID()
      : "s-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10),
  };

  addEventListener("touchmove", function (e) {
    if (entropy.touch.length < 200 && e.touches[0]) {
      var t = e.touches[0];
      entropy.touch.push([t.clientX, t.clientY, performance.now() - entropy.sessionStart]);
    }
  }, { passive: true });

  var lastMouse = 0;
  addEventListener("mousemove", function (e) {
    var now = performance.now();
    if (now - lastMouse > 50 && entropy.mouse.length < 200) {
      entropy.mouse.push([e.clientX, e.clientY, now - lastMouse]);
      lastMouse = now;
    }
  }, { passive: true });

  if (window.DeviceMotionEvent) {
    addEventListener("devicemotion", function (e) {
      if (entropy.accel.length < 200 && e.acceleration) {
        entropy.accel.push([e.acceleration.x, e.acceleration.y, e.acceleration.z]);
      }
    });
  }

  var lastKey = 0;
  addEventListener("keydown", function () {
    var now = performance.now();
    if (lastKey && entropy.keys.length < 200) entropy.keys.push(now - lastKey);
    lastKey = now;
  });

  function variance(arr) {
    if (!arr || arr.length < 3) return 0;
    var flat = [];
    for (var i = 0; i < arr.length; i++) {
      var v = arr[i];
      if (typeof v === "number") flat.push(v);
      else if (Array.isArray(v)) for (var j = 0; j < v.length; j++) if (typeof v[j] === "number") flat.push(v[j]);
    }
    if (flat.length < 3) return 0;
    var mean = flat.reduce(function (a, b) { return a + b; }, 0) / flat.length;
    return flat.reduce(function (s, x) { return s + (x - mean) * (x - mean); }, 0) / flat.length;
  }

  function livenessScore() {
    var s =
      Math.min(1, variance(entropy.touch) / 1e5) * 0.3 +
      Math.min(1, variance(entropy.mouse) / 1e5) * 0.3 +
      Math.min(1, variance(entropy.accel) / 10) * 0.2 +
      Math.min(1, variance(entropy.keys) / 1e4) * 0.2;
    return Math.round(s * 1000) / 1000;
  }

  async function computeEdnaHash() {
    var payload = JSON.stringify({
      t: entropy.touch, m: entropy.mouse,
      a: entropy.accel, k: entropy.keys, s: entropy.sessionId,
    });
    var buf = new TextEncoder().encode(payload);
    var digest = await crypto.subtle.digest("SHA-256", buf);
    var bytes = new Uint8Array(digest);
    var out = "";
    for (var i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
    return out;
  }

  async function send() {
    try {
      var liveness = livenessScore();
      if (liveness < 0.15) return;
      var hash = await computeEdnaHash();
      await fetch(ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          platform: PLATFORM_ID,
          key: PUBLIC_KEY,
          session: entropy.sessionId,
          edna_hash: hash,
          liveness: liveness,
          ts: Date.now(),
        }),
      });
    } catch (_) { /* silent */ }
  }

  setTimeout(send, 5000);
  setInterval(send, 10000);

  // ---------- Counter widget ----------
  var currentCount = null;

  async function fetchCount() {
    try {
      var res = await fetch(COUNTS_ENDPOINT, { method: "GET" });
      if (!res.ok) return;
      var data = await res.json();
      currentCount = (data && data.by_platform && data.by_platform[PLATFORM_ID]) || 0;
      renderAll();
    } catch (_) { /* silent */ }
  }

  var STYLES = [
    '.openos-counter{display:inline-flex;align-items:center;gap:8px;padding:8px 12px;',
    'border-radius:999px;font:500 13px/1 -apple-system,system-ui,sans-serif;',
    'border:0.5px solid;transition:opacity .3s}',
    '.openos-counter[data-theme="light"]{background:#fff;color:#1D1D1F;border-color:rgba(0,0,0,.08)}',
    '.openos-counter[data-theme="dark"]{background:#141414;color:#fafafa;border-color:rgba(255,255,255,.1)}',
    '.openos-dot{width:6px;height:6px;border-radius:50%;background:#1D9E75;',
    'box-shadow:0 0 0 0 rgba(29,158,117,.6);animation:openos-pulse 2s infinite}',
    '@keyframes openos-pulse{0%{box-shadow:0 0 0 0 rgba(29,158,117,.6)}',
    '70%{box-shadow:0 0 0 6px rgba(29,158,117,0)}100%{box-shadow:0 0 0 0 rgba(29,158,117,0)}}',
    '.openos-count{font-variant-numeric:tabular-nums;font-weight:500}',
    '.openos-label{opacity:.6;font-size:12px}',
    '.openos-seal{opacity:.4;font-size:10px;margin-left:4px;letter-spacing:.02em}',
  ].join("");

  var styleEl = document.createElement("style");
  styleEl.textContent = STYLES;
  (document.head || document.documentElement).appendChild(styleEl);

  function resolveTheme(el) {
    var t = (el && el.getAttribute("data-theme")) || THEME;
    if (t === "auto") {
      return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return t;
  }

  function formatCount(n) {
    if (n == null) return "—";
    if (n >= 10000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
    return n.toLocaleString();
  }

  function renderInto(el) {
    var theme = resolveTheme(el);
    var showSeal = el.getAttribute("data-seal") !== "false";
    el.innerHTML = "";
    el.className = "openos-counter";
    el.setAttribute("data-theme", theme);
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");

    var dot = document.createElement("span");
    dot.className = "openos-dot";

    var count = document.createElement("span");
    count.className = "openos-count";
    count.textContent = formatCount(currentCount);

    var label = document.createElement("span");
    label.className = "openos-label";
    label.textContent = "humans here now";

    el.appendChild(dot);
    el.appendChild(count);
    el.appendChild(label);

    if (showSeal) {
      var seal = document.createElement("span");
      seal.className = "openos-seal";
      seal.textContent = "✦ EDNA-1";
      seal.title = "Verified by EDNA-1 · Human Proof Standard by @sebklaey";
      el.appendChild(seal);
    }
  }

  function renderAll() {
    var els = document.querySelectorAll("[data-openos-counter]");
    for (var i = 0; i < els.length; i++) renderInto(els[i]);
  }

  function initCounter() {
    renderAll();
    fetchCount();
    setInterval(fetchCount, 5000);
  }

  if (document.readyState === "loading") {
    addEventListener("DOMContentLoaded", initCounter);
  } else {
    initCounter();
  }

  // Re-render counters added dynamically (SPAs)
  if (window.MutationObserver && document.body) {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        for (var j = 0; j < muts[i].addedNodes.length; j++) {
          var n = muts[i].addedNodes[j];
          if (n.nodeType === 1) {
            if (n.hasAttribute && n.hasAttribute("data-openos-counter")) renderInto(n);
            else if (n.querySelectorAll) {
              var inner = n.querySelectorAll("[data-openos-counter]");
              for (var k = 0; k < inner.length; k++) renderInto(inner[k]);
            }
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  window.OpenOS = {
    version: "1.1.0",
    sessionId: entropy.sessionId,
    platform: PLATFORM_ID,
    getLiveness: livenessScore,
    getCount: function () { return currentCount; },
    refresh: renderAll,
  };
})();
