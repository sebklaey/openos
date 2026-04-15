/**
 * OpenOS Web4 Wallet — Background Service Worker
 * Runs EDNA signature chain validation silently without popup open.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

// ── State ──
let ednaSession = null;

// ── Init: restore session from storage ──
chrome.storage.local.get(["edna_session"], (result) => {
  if (result.edna_session) {
    ednaSession = result.edna_session;
    console.log("[OpenOS] Session restored:", ednaSession.address?.slice(0, 10) + "…");
  }
});

// ── Periodic heartbeat (every 5 min) ──
chrome.alarms.create("edna-heartbeat", { periodInMinutes: 5 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "edna-heartbeat" && ednaSession) {
    ednaSession.lastHeartbeat = Date.now();
    chrome.storage.local.set({ edna_session: ednaSession });
    console.log("[OpenOS] Heartbeat:", new Date().toISOString());
  }
});

// ── Message handler ──
let signatureChain = [];
const MAX_CHAIN = 200;

// Load chain from storage
chrome.storage.local.get(["signature_chain"], (result) => {
  if (result.signature_chain) signatureChain = result.signature_chain;
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  switch (msg.type) {
    case "GET_SESSION":
      sendResponse({ session: ednaSession });
      break;

    case "GET_CHAIN":
      sendResponse({ chain: signatureChain });
      break;

    case "PUSH_SIGNATURE":
      signatureChain.push({
        track: msg.track,
        timestamp: msg.timestamp || Date.now(),
        sigHash: msg.sigHash,
        dataPreview: msg.dataPreview || "",
      });
      if (signatureChain.length > MAX_CHAIN) signatureChain.splice(0, signatureChain.length - MAX_CHAIN);
      chrome.storage.local.set({ signature_chain: signatureChain });
      sendResponse({ ok: true, count: signatureChain.length });
      break;

    case "LOGIN":
      ednaSession = {
        identityHash: msg.identityHash,
        address: msg.address,
        chainId: msg.chainId || 8453,
        network: msg.network || "base",
        loggedInAt: Date.now(),
        lastHeartbeat: Date.now(),
      };
      chrome.storage.local.set({ edna_session: ednaSession });
      // Notify all tabs
      chrome.tabs.query({}, (tabs) => {
        tabs.forEach((tab) => {
          if (tab.id) {
            chrome.tabs.sendMessage(tab.id, { type: "SESSION_UPDATED", session: ednaSession }).catch(() => {});
          }
        });
      });
      sendResponse({ ok: true });
      break;

    case "LOGOUT":
      ednaSession = null;
      chrome.storage.local.remove("edna_session");
      chrome.tabs.query({}, (tabs) => {
        tabs.forEach((tab) => {
          if (tab.id) {
            chrome.tabs.sendMessage(tab.id, { type: "SESSION_UPDATED", session: null }).catch(() => {});
          }
        });
      });
      sendResponse({ ok: true });
      break;

    case "SIGN_MESSAGE":
      if (!ednaSession) {
        sendResponse({ error: "Not logged in" });
      } else {
        // Sign with EDNA identity hash as proof
        const signature = btoa(JSON.stringify({
          message: msg.message,
          identity: ednaSession.identityHash,
          address: ednaSession.address,
          timestamp: Date.now(),
          chain: "base",
        }));
        sendResponse({ signature, address: ednaSession.address });
      }
      break;

    case "GET_ADDRESS":
      sendResponse({ address: ednaSession?.address || null });
      break;

    default:
      sendResponse({ error: "Unknown message type" });
  }
  return true; // async
});

// ── External connect (websites can request login) ──
chrome.runtime.onMessageExternal?.addListener((msg, sender, sendResponse) => {
  if (msg.type === "OPENOS_LOGIN_REQUEST") {
    if (ednaSession) {
      sendResponse({
        address: ednaSession.address,
        identityHash: ednaSession.identityHash,
        network: ednaSession.network,
      });
    } else {
      // Open popup for login
      chrome.action.openPopup?.();
      sendResponse({ error: "Not logged in — popup opened" });
    }
  }
  if (msg.type === "OPENOS_SIGN") {
    if (!ednaSession) {
      sendResponse({ error: "Not logged in" });
      return true;
    }
    const sig = btoa(JSON.stringify({
      message: msg.message,
      domain: sender.origin,
      identity: ednaSession.identityHash,
      address: ednaSession.address,
      timestamp: Date.now(),
    }));
    sendResponse({ signature: sig, address: ednaSession.address });
  }
  return true;
});
