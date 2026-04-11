import { createRoot } from "react-dom/client";
import { clearAllLocalIdentities } from "./lib/clear-identities";
import App from "./App.tsx";
import "./index.css";

// Web4 v3 — clear all v1/v2 identity data on first load
const WEB4_VERSION = "v3";
if (localStorage.getItem("openos-web4-version") !== WEB4_VERSION) {
  console.log("[Web4] Upgrading to v3 — clearing all legacy identity data");
  clearAllLocalIdentities();
  localStorage.setItem("openos-web4-version", WEB4_VERSION);
}

createRoot(document.getElementById("root")!).render(<App />);
