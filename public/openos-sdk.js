/**
 * OpenOS Human Identity Verification SDK
 * Embed on any website to verify users are human.
 *
 * Usage:
 *   <script src="https://openos.lovable.app/openos-sdk.js"></script>
 *   <script>
 *     OpenOS.verify({
 *       apiKey: "osk_...",
 *       onVerified: (result) => { ... },
 *       onError: (err) => { ... }
 *     });
 *   </script>
 */
(function () {
  "use strict";

  const API_URL = "https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1/verify-identity";
  const EDNA_SCRIPT = "https://openos.lovable.app/edna.js";
  const TOTAL_ROUNDS = 24;
  const REQUIRED_MATCHES = 20;
  const ROUND_DURATION_MS = 4000;

  function loadEdna() {
    return new Promise((resolve, reject) => {
      if (window.EDNA) return resolve(window.EDNA);
      const s = document.createElement("script");
      s.src = EDNA_SCRIPT;
      s.onload = () => {
        const check = setInterval(() => {
          if (window.EDNA) { clearInterval(check); resolve(window.EDNA); }
        }, 100);
        setTimeout(() => { clearInterval(check); reject(new Error("EDNA timeout")); }, 10000);
      };
      s.onerror = () => reject(new Error("Failed to load EDNA"));
      document.head.appendChild(s);
    });
  }

  function collectRound(edna) {
    return new Promise((resolve) => {
      setTimeout(() => {
        try {
          const proof = edna.getHumanProof();
          resolve(proof.samples || []);
        } catch {
          resolve([]);
        }
      }, ROUND_DURATION_MS);
    });
  }

  window.OpenOS = {
    verify: async function (opts) {
      const { apiKey, onVerified, onError, onProgress } = opts || {};
      if (!apiKey) return onError?.(new Error("apiKey is required"));

      try {
        // Load E-DNA engine
        const EDNA = await loadEdna();
        const edna = new EDNA();
        await edna.init();

        // Collect samples
        const samples = [];
        for (let i = 0; i < TOTAL_ROUNDS; i++) {
          const s = await collectRound(edna);
          samples.push(s);
          onProgress?.({ round: i + 1, total: TOTAL_ROUNDS });
        }

        // Send to API
        const resp = await fetch(API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
          },
          body: JSON.stringify({ samples }),
        });

        const result = await resp.json();
        if (!resp.ok) return onError?.(new Error(result.error || "Verification failed"));

        onVerified?.(result);
      } catch (err) {
        onError?.(err);
      }
    },

    // Widget mode — shows a floating UI
    widget: function (opts) {
      const { apiKey, position = "bottom-right", onVerified, onError } = opts || {};

      const container = document.createElement("div");
      container.id = "openos-widget";
      Object.assign(container.style, {
        position: "fixed",
        zIndex: "99999",
        [position.includes("bottom") ? "bottom" : "top"]: "16px",
        [position.includes("right") ? "right" : "left"]: "16px",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: "10px",
      });

      container.innerHTML = `
        <div style="background:#0b0d11;border:1px solid rgba(255,46,99,0.2);border-radius:12px;padding:10px 14px;color:#fff;backdrop-filter:blur(20px);display:flex;align-items:center;gap:8px;">
          <div id="openos-dot" style="width:6px;height:6px;border-radius:50%;background:#FF2E63;animation:pulse 1.5s ease infinite;"></div>
          <span id="openos-status">Verifying identity…</span>
          <div style="width:48px;height:4px;background:rgba(255,255,255,0.1);border-radius:2px;overflow:hidden;">
            <div id="openos-bar" style="width:0%;height:100%;background:#FF2E63;border-radius:2px;transition:width 0.3s;"></div>
          </div>
        </div>
        <style>@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}</style>
      `;
      document.body.appendChild(container);

      const dot = container.querySelector("#openos-dot");
      const status = container.querySelector("#openos-status");
      const bar = container.querySelector("#openos-bar");

      window.OpenOS.verify({
        apiKey,
        onProgress: ({ round, total }) => {
          bar.style.width = `${(round / total) * 100}%`;
          status.textContent = `Scanning ${round}/${total}`;
        },
        onVerified: (result) => {
          dot.style.background = "#08D9D6";
          dot.style.animation = "none";
          bar.style.background = "#08D9D6";
          bar.style.width = "100%";
          status.textContent = result.verified ? "✦ Verified" : "✗ Not verified";
          status.style.color = result.verified ? "#08D9D6" : "#FF2E63";
          onVerified?.(result);
          setTimeout(() => container.style.opacity = "0.6", 3000);
        },
        onError: (err) => {
          dot.style.background = "#f44";
          status.textContent = "Error";
          onError?.(err);
        },
      });
    },
  };
})();
