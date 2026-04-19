/**
 * OpenOS Verify Embed SDK — 1-line integration for ANY platform
 *
 * Embeds the standalone client-side verification PWA as an iframe and
 * delivers a signed Human Proof (EIP-712) via callback. No API key, no
 * server, no scaling — 100% free.
 *
 * Usage:
 *   <div id="verify"></div>
 *   <script src="https://openos.space/verify-embed.js"></script>
 *   <script>
 *     OpenOSVerify.mount("#verify", {
 *       onVerified: function(proof) {
 *         // proof.subject       — Ethereum address derived from identity
 *         // proof.identityHash  — Deterministic behavioral hash
 *         // proof.signature     — EIP-712 signature (verify offline)
 *         // proof.confidence    — 0..999999 (×1e-6)
 *         // proof.timestamp     — Unix seconds
 *         // proof.nonce         — Random 32-byte
 *         // proof.origin        — Your platform identifier
 *         //
 *         // Verify offline (any backend):
 *         //   const recovered = ethers.utils.verifyTypedData(
 *         //     proof.domain, proof.types, proof, proof.signature
 *         //   );
 *         //   recovered === proof.subject  // ✓ valid
 *       }
 *     });
 *   </script>
 *
 * @license Apache-2.0 | © 2024-2026 Sebastian Kläy
 * @version 1.0.0
 * @see LICENSE-SDK · Free for any use (commercial + non-commercial)
 */
(function (root) {
  "use strict";

  var BASE = "https://openos.space";

  function mount(selector, opts) {
    opts = opts || {};
    var el = typeof selector === "string" ? document.querySelector(selector) : selector;
    if (!el) throw new Error("OpenOSVerify: target not found: " + selector);

    var origin = opts.origin || (typeof window !== "undefined" ? window.location.origin : "unknown");
    var url = BASE + "/verify?origin=" + encodeURIComponent(origin);

    var iframe = document.createElement("iframe");
    iframe.src = url;
    iframe.style.cssText = [
      "border:none",
      "width:100%",
      "height:" + (opts.height || "560px"),
      "border-radius:" + (opts.radius || "16px"),
      "background:transparent",
      "display:block",
    ].join(";");
    iframe.allow = "accelerometer; gyroscope";
    iframe.title = "OpenOS Human Verify";

    el.innerHTML = "";
    el.appendChild(iframe);

    function onMessage(e) {
      if (!e.data || e.data.type !== "openos-verify:verified") return;
      // Origin is openos.space; iframe sandboxed
      if (typeof opts.onVerified === "function") {
        try { opts.onVerified(e.data.proof); } catch (err) { /* swallow */ }
      }
    }
    window.addEventListener("message", onMessage);

    return {
      iframe: iframe,
      destroy: function () {
        window.removeEventListener("message", onMessage);
        if (el.contains(iframe)) el.removeChild(iframe);
      },
    };
  }

  var api = { mount: mount, version: "1.0.0" };
  if (typeof module === "object" && module.exports) module.exports = api;
  root.OpenOSVerify = api;
})(typeof self !== "undefined" ? self : this);
