/**
 * OpenOS Web4 Wallet — Content Script
 * Injects OpenOS login provider into every webpage.
 * Websites can use window.openos to authenticate users.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

// ── Inject the OpenOS provider into the page context ──
const script = document.createElement("script");
script.textContent = `
(function() {
  if (window.openos) return;

  const pendingRequests = new Map();
  let reqId = 0;

  window.addEventListener("message", function(event) {
    if (event.source !== window) return;
    if (event.data?.type === "OPENOS_RESPONSE") {
      const resolve = pendingRequests.get(event.data.id);
      if (resolve) {
        pendingRequests.delete(event.data.id);
        resolve(event.data.payload);
      }
    }
  });

  function request(method, params) {
    return new Promise(function(resolve) {
      const id = ++reqId;
      pendingRequests.set(id, resolve);
      window.postMessage({ type: "OPENOS_REQUEST", id: id, method: method, params: params }, "*");
    });
  }

  window.openos = {
    isOpenOS: true,
    version: "1.0.0",

    connect: function() {
      return request("connect");
    },

    getAddress: function() {
      return request("getAddress");
    },

    signMessage: function(message) {
      return request("signMessage", { message: message });
    },

    getSession: function() {
      return request("getSession");
    },

    on: function(event, callback) {
      window.addEventListener("openos:" + event, function(e) {
        callback(e.detail);
      });
    }
  };

  window.dispatchEvent(new Event("openos:ready"));
})();
`;
document.documentElement.appendChild(script);
script.remove();

// ── Bridge: page ↔ extension ──
window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  if (event.data?.type !== "OPENOS_REQUEST") return;

  const { id, method, params } = event.data;

  let msgType;
  let msgPayload = {};

  switch (method) {
    case "connect":
    case "getSession":
      msgType = "GET_SESSION";
      break;
    case "getAddress":
      msgType = "GET_ADDRESS";
      break;
    case "signMessage":
      msgType = "SIGN_MESSAGE";
      msgPayload = { message: params?.message };
      break;
    default:
      window.postMessage({ type: "OPENOS_RESPONSE", id, payload: { error: "Unknown method" } }, "*");
      return;
  }

  chrome.runtime.sendMessage({ type: msgType, ...msgPayload }, (response) => {
    window.postMessage({ type: "OPENOS_RESPONSE", id, payload: response || {} }, "*");
  });
});

// ── Listen for session updates from background ──
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "SESSION_UPDATED") {
    const event = new CustomEvent("openos:sessionChanged", { detail: msg.session });
    window.dispatchEvent(event);
  }
});

// ── Forward signature chain events from page to extension ──
window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  if (event.data?.type === "OPENOS_SIGNATURE") {
    chrome.runtime.sendMessage({
      type: "PUSH_SIGNATURE",
      track: event.data.track,
      timestamp: event.data.timestamp,
      sigHash: event.data.sigHash,
      dataPreview: event.data.dataPreview,
    });
  }
});

// ── Auto-detect OpenOS login buttons ──
function attachLoginButtons() {
  const buttons = document.querySelectorAll('[data-openos-login], [data-login="openos"]');
  buttons.forEach((btn) => {
    if (btn.dataset.openosAttached) return;
    btn.dataset.openosAttached = "true";
    btn.addEventListener("click", async () => {
      const session = await window.openos?.connect();
      if (session?.session) {
        const event = new CustomEvent("openos:loggedIn", { detail: session.session });
        window.dispatchEvent(event);
      }
    });
  });
}

// Run on load and observe DOM changes
attachLoginButtons();
const observer = new MutationObserver(attachLoginButtons);
observer.observe(document.body, { childList: true, subtree: true });
