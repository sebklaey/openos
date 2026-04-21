/*!
 * OpenOS Human Verification — drop-in embed
 * Platforms add this once to their <head>:
 *   <script src="https://openos.space/embed.js"
 *           data-platform="yourdomain.com"
 *           data-key="pk_live_xxxxx"></script>
 *
 * EDNA-1 entropy stays in the browser — only variance statistics + SHA-256 hash
 * leave the page. No content, no URLs, no PII.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
(function () {
  var INGEST_URL = "https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1/edna-ingest";
  var script = document.currentScript;
  var PLATFORM_ID = (script && script.getAttribute("data-platform")) || "unknown";
  var PUBLIC_KEY = (script && script.getAttribute("data-key")) || "";
  var ENDPOINT = (script && script.getAttribute("data-endpoint")) || INGEST_URL;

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
      if (liveness < 0.15) return; // bot threshold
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

  // First heartbeat after 5s, then every 10s
  setTimeout(send, 5000);
  setInterval(send, 10000);

  window.OpenOS = {
    sessionId: entropy.sessionId,
    getLiveness: livenessScore,
    version: "1.0.0",
  };
})();
