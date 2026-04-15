/**
 * OpenOS Web4 Wallet — Background Service Worker
 * CNSA 2.0 secured: SHA-512 session integrity, identity verification
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

// ── CNSA 2.0 SHA-512 via Web Crypto ──
async function sha512(data) {
  const buf = new TextEncoder().encode(data);
  const hash = await crypto.subtle.digest("SHA-512", buf);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function hmacSha512(key, data) {
  const keyBuf = new TextEncoder().encode(key);
  const dataBuf = new TextEncoder().encode(data);
  const cryptoKey = await crypto.subtle.importKey("raw", keyBuf, { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, dataBuf);
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");
}

// ── State ──
let ednaSession = null;

// ── Init: restore session from storage + verify integrity ──
chrome.storage.local.get(["edna_session", "session_proof"], async (result) => {
  if (result.edna_session && result.session_proof) {
    const expectedProof = await sha512("openos-session:" + result.edna_session.identityHash + ":" + result.edna_session.address);
    if (expectedProof === result.session_proof) {
      ednaSession = result.edna_session;
      console.log("[OpenOS] CNSA ✓ Session restored:", ednaSession.address?.slice(0, 10) + "…");
    } else {
      console.warn("[OpenOS] CNSA ✗ Session integrity check failed — clearing");
      chrome.storage.local.remove(["edna_session", "session_proof"]);
    }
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

chrome.storage.local.get(["signature_chain"], (result) => {
  if (result.signature_chain) signatureChain = result.signature_chain;
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    switch (msg.type) {
      case "GET_SESSION":
        sendResponse({ session: ednaSession });
        break;

      case "GET_CHAIN":
        sendResponse({ chain: ednaSession ? signatureChain : [] });
        break;

      case "PUSH_SIGNATURE":
        if (!ednaSession) {
          sendResponse({ error: "CNSA: Not authenticated" });
          break;
        }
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

      case "LOGIN": {
        if (!msg.identityHash || !msg.address) {
          sendResponse({ error: "Missing identityHash or address" });
          break;
        }
        // CNSA 2.0: Create SHA-512 session proof
        const sessionProof = await sha512("openos-session:" + msg.identityHash + ":" + msg.address);
        const sessionHmac = await hmacSha512(msg.identityHash, "wallet-auth:" + msg.address + ":" + Date.now());

        ednaSession = {
          identityHash: msg.identityHash,
          address: msg.address,
          chainId: msg.chainId || 8453,
          network: msg.network || "base",
          loggedInAt: Date.now(),
          lastHeartbeat: Date.now(),
          sessionHmac: sessionHmac.slice(0, 32),
        };
        chrome.storage.local.set({ edna_session: ednaSession, session_proof: sessionProof });
        console.log("[OpenOS] CNSA ✓ Login — proof:", sessionProof.slice(0, 16));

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
      }

      case "LOGOUT":
        ednaSession = null;
        chrome.storage.local.remove(["edna_session", "session_proof"]);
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
          sendResponse({ error: "CNSA: Not authenticated" });
        } else {
          const sigPayload = JSON.stringify({
            message: msg.message,
            identity: ednaSession.identityHash,
            address: ednaSession.address,
            timestamp: Date.now(),
            chain: "base",
          });
          // CNSA: HMAC-SHA-512 signed
          const hmac = await hmacSha512(ednaSession.identityHash, sigPayload);
          sendResponse({ signature: hmac, address: ednaSession.address });
        }
        break;

      case "GET_ADDRESS":
        sendResponse({ address: ednaSession?.address || null });
        break;

      case "VERIFY_SESSION": {
        // CNSA 2.0: Verify identity hash matches stored session
        if (!ednaSession) {
          sendResponse({ verified: false, reason: "No session" });
          break;
        }
        if (msg.identityHash && msg.identityHash !== ednaSession.identityHash) {
          sendResponse({ verified: false, reason: "Identity mismatch" });
          break;
        }
        const proof = await sha512("openos-session:" + ednaSession.identityHash + ":" + ednaSession.address);
        sendResponse({ verified: true, proof: proof.slice(0, 32) });
        break;
      }

      default:
        sendResponse({ error: "Unknown message type" });
    }
  })();
  return true; // async
});

// ── External connect (websites can request login) ──
chrome.runtime.onMessageExternal?.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === "OPENOS_LOGIN_REQUEST") {
      if (ednaSession) {
        const proof = await sha512("openos-external:" + ednaSession.identityHash + ":" + sender.origin);
        sendResponse({
          address: ednaSession.address,
          identityHash: ednaSession.identityHash,
          network: ednaSession.network,
          cnsa_proof: proof.slice(0, 32),
        });
      } else {
        chrome.action.openPopup?.();
        sendResponse({ error: "Not logged in — popup opened" });
      }
    }
    if (msg.type === "OPENOS_SIGN") {
      if (!ednaSession) {
        sendResponse({ error: "CNSA: Not authenticated" });
        return;
      }
      const sigPayload = JSON.stringify({
        message: msg.message,
        domain: sender.origin,
        identity: ednaSession.identityHash,
        address: ednaSession.address,
        timestamp: Date.now(),
      });
      const hmac = await hmacSha512(ednaSession.identityHash, sigPayload);
      sendResponse({ signature: hmac, address: ednaSession.address });
    }
  })();
  return true;
});
