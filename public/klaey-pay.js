/**
 * KLAEY Pay — Embeddable Payment Button
 * 
 * Usage on any website:
 * <script src="https://openos.lovable.app/klaey-pay.js"></script>
 * <div data-klaey-pay="0xYOUR_WALLET_ADDRESS" data-amount="10" data-label="Pay 10 HASH"></div>
 *
 * Or programmatically:
 * KlaeyPay.createButton({ to: "0x...", amount: "10", label: "Pay" }, document.getElementById("btn"));
 */
(function () {
  var STYLE_ID = "klaey-pay-styles";
  var APP_URL = window.location.origin || "https://openos.lovable.app";

  // Inject styles once
  if (!document.getElementById(STYLE_ID)) {
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".klaey-pay-btn {",
      "  display: inline-flex; align-items: center; gap: 8px;",
      "  padding: 12px 24px; border-radius: 12px; border: none; cursor: pointer;",
      "  font-family: 'JetBrains Mono', 'SF Mono', monospace;",
      "  font-size: 13px; font-weight: 700; letter-spacing: 1px;",
      "  background: linear-gradient(135deg, #FF2E63, #08D9D6);",
      "  color: #0b0d11; text-decoration: none;",
      "  transition: transform 0.15s, box-shadow 0.15s;",
      "  box-shadow: 0 4px 20px rgba(255,46,99,0.3);",
      "}",
      ".klaey-pay-btn:hover {",
      "  transform: translateY(-1px);",
      "  box-shadow: 0 6px 25px rgba(255,46,99,0.4);",
      "}",
      ".klaey-pay-btn:active { transform: scale(0.97); }",
      ".klaey-pay-btn svg { width: 16px; height: 16px; }",
      ".klaey-pay-badge {",
      "  display: inline-flex; align-items: center; gap: 4px;",
      "  font-size: 9px; opacity: 0.7; margin-top: 4px;",
      "  font-family: 'JetBrains Mono', monospace; color: inherit;",
      "}",
    ].join("\n");
    document.head.appendChild(style);
  }

  var LOGO_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>';

  function createButton(opts, container) {
    var to = opts.to || "";
    var amount = opts.amount || "";
    var label = opts.label || "Pay with KLAEY Pay";

    var link = document.createElement("a");
    link.className = "klaey-pay-btn";
    link.href = APP_URL + "/wallet?to=" + encodeURIComponent(to) + (amount ? "&amount=" + encodeURIComponent(amount) : "");
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.innerHTML = LOGO_SVG + " " + label;

    var wrapper = document.createElement("div");
    wrapper.style.display = "inline-block";
    wrapper.appendChild(link);

    var badge = document.createElement("div");
    badge.className = "klaey-pay-badge";
    badge.textContent = "Powered by KLAEY Pay · 1 Token = $1 USD";
    wrapper.appendChild(badge);

    if (container) {
      container.innerHTML = "";
      container.appendChild(wrapper);
    }
    return wrapper;
  }

  // Auto-init: find all [data-klaey-pay] elements
  function init() {
    var els = document.querySelectorAll("[data-klaey-pay]");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.getAttribute("data-klaey-initialized")) continue;
      el.setAttribute("data-klaey-initialized", "1");
      createButton(
        {
          to: el.getAttribute("data-klaey-pay"),
          amount: el.getAttribute("data-amount") || "",
          label: el.getAttribute("data-label") || "Pay with KLAEY Pay",
        },
        el
      );
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Expose global API
  window.KlaeyPay = { createButton: createButton, init: init };
})();
