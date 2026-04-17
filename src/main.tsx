import { createRoot } from "react-dom/client";
import { clearAllLocalIdentities } from "./lib/clear-identities";
import App from "./App.tsx";
import "./index.css";

// Farcaster Mini App: signal ready ASAP to dismiss native splash
import("@farcaster/frame-sdk")
  .then(({ default: sdk }) => {
    sdk.actions.ready().catch(() => {});
  })
  .catch(() => {});

const rootElement = document.documentElement;
rootElement.classList.add("dark");
rootElement.classList.remove("light");
try {
  localStorage.removeItem("heartbloom-theme");
} catch {
  // ignore storage access issues
}

// Web4 v3 — clear all v1/v2 identity data on first load
const WEB4_VERSION = "v3";
if (localStorage.getItem("openos-web4-version") !== WEB4_VERSION) {
  console.log("[Web4] Upgrading to v3 — clearing all legacy identity data");
  clearAllLocalIdentities();
  localStorage.setItem("openos-web4-version", WEB4_VERSION);
}

// PWA: Guard service worker — never register in iframe or preview hosts
const isInIframe = (() => {
  try { return window.self !== window.top; } catch { return true; }
})();
const isPreviewHost =
  window.location.hostname.includes("id-preview--") ||
  window.location.hostname.includes("lovableproject.com");

if (isPreviewHost || isInIframe) {
  navigator.serviceWorker?.getRegistrations().then((registrations) => {
    registrations.forEach((r) => r.unregister());
  });
}

createRoot(document.getElementById("root")!).render(<App />);
