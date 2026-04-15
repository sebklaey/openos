/**
 * OpenOS Web4 Wallet — Popup Script
 * CNSA 2.0 secured: locked when not authenticated
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

const lockView = document.getElementById("lockView");
const loginView = document.getElementById("loginView");
const walletView = document.getElementById("walletView");

// ── Init: check session with CNSA verification ──
chrome.runtime.sendMessage({ type: "GET_SESSION" }, (res) => {
  if (res?.session) {
    // Verify session integrity
    chrome.runtime.sendMessage({ type: "VERIFY_SESSION", identityHash: res.session.identityHash }, (verifyRes) => {
      if (verifyRes?.verified) {
        showWallet(res.session);
      } else {
        showLock();
      }
    });
  } else {
    showLock();
  }
});

function showLock() {
  lockView.classList.remove("hidden");
  loginView.classList.add("hidden");
  walletView.classList.add("hidden");
}

function showLogin() {
  lockView.classList.add("hidden");
  loginView.classList.remove("hidden");
  walletView.classList.add("hidden");
}

// ── Lock → Login ──
document.getElementById("showLoginBtn").addEventListener("click", showLogin);
document.getElementById("backToLockBtn").addEventListener("click", showLock);

// ── Connect ──
document.getElementById("connectBtn").addEventListener("click", () => {
  const identityHash = document.getElementById("identityInput").value.trim();
  const address = document.getElementById("addressInput").value.trim();

  if (!identityHash || !address) {
    alert("Bitte Identity Hash und Wallet Address eingeben");
    return;
  }

  chrome.runtime.sendMessage({
    type: "LOGIN",
    identityHash,
    address,
    chainId: 8453,
    network: "base",
  }, (res) => {
    if (res?.ok) {
      showWallet({ identityHash, address, network: "base" });
    }
  });
});

// ── Logout ──
document.getElementById("logoutBtn")?.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "LOGOUT" }, () => {
    walletView.classList.add("hidden");
    loginView.classList.remove("hidden");
  });
});

// ── Copy address ──
document.getElementById("copyAddr")?.addEventListener("click", () => {
  const addr = document.getElementById("walletAddr").textContent;
  navigator.clipboard.writeText(addr);
  document.getElementById("copyAddr").textContent = "✓ Kopiert";
  setTimeout(() => { document.getElementById("copyAddr").textContent = "Kopieren"; }, 1500);
});

// ── Swap ──
document.getElementById("swapBtn")?.addEventListener("click", () => {
  chrome.tabs.create({ url: "https://app.uniswap.org/swap?chain=base" });
});

// ── Send ──
document.getElementById("sendBtn")?.addEventListener("click", () => {
  const to = prompt("Empfänger-Adresse (0x…):");
  if (!to) return;
  const amount = prompt("Betrag in ETH:");
  if (!amount) return;
  alert(`Transaktion: ${amount} ETH → ${to}\n\nFür echte Transaktionen öffne openos.space/wallet`);
});

// ── Receive ──
document.getElementById("receiveBtn")?.addEventListener("click", () => {
  const addr = document.getElementById("walletAddr").textContent;
  navigator.clipboard.writeText(addr);
  alert(`Deine Wallet-Adresse wurde kopiert:\n${addr}\n\nTeile sie, um Tokens zu empfangen.`);
});

// ── Show wallet ──
function showWallet(session) {
  loginView.classList.add("hidden");
  walletView.classList.remove("hidden");

  document.getElementById("walletAddr").textContent = session.address;
  document.getElementById("statusText").textContent = "EDNA verifiziert · " + session.address.slice(0, 6) + "…" + session.address.slice(-4);

  // Fetch balance from Base RPC
  fetchBalance(session.address);
}

async function fetchBalance(address) {
  try {
    const resp = await fetch("https://mainnet.base.org", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "eth_getBalance",
        params: [address, "latest"],
        id: 1,
      }),
    });
    const data = await resp.json();
    const weiHex = data.result || "0x0";
    const eth = parseInt(weiHex, 16) / 1e18;
    document.getElementById("ethBalance").textContent = eth.toFixed(6) + " ETH";
    document.getElementById("ethVal").textContent = eth.toFixed(6);
    const usd = eth * 3200;
    document.getElementById("ethUsd").textContent = "≈ $" + usd.toFixed(2);
  } catch (e) {
    console.error("[OpenOS] Balance fetch failed:", e);
  }

  try {
    const usdcContract = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
    const paddedAddr = "000000000000000000000000" + address.slice(2);
    const callData = "0x70a08231" + paddedAddr;
    const resp = await fetch("https://mainnet.base.org", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "eth_call",
        params: [{ to: usdcContract, data: callData }, "latest"],
        id: 2,
      }),
    });
    const data = await resp.json();
    const raw = parseInt(data.result || "0x0", 16);
    const usdc = raw / 1e6;
    document.getElementById("usdcVal").textContent = usdc.toFixed(2);
  } catch (e) {
    console.error("[OpenOS] USDC fetch failed:", e);
  }
}

// ── Live Signature Chain ──
const TRACK_COLORS = {
  edna: "#FF2E63",
  chladni: "#08D9D6",
  temporal: "#a78bfa",
  epsychogram: "#f59e0b",
  waldo: "#10b981",
  "stress-test": "#ef4444",
  "community-guardian": "#06b6d4",
};

let lastChainCount = 0;

function loadChain() {
  chrome.runtime.sendMessage({ type: "GET_CHAIN" }, (res) => {
    const entries = res?.chain || [];
    const container = document.getElementById("chainEntries");
    const countEl = document.getElementById("sigCount");
    const oshashEl = document.getElementById("oshashBalance");
    if (!container) return;

    countEl.textContent = entries.length + " sigs";
    
    // OSHASH balance = chain length (1:1)
    if (oshashEl) oshashEl.innerHTML = entries.length.toLocaleString() + ' <span style="font-size:14px;color:#888;">OSHASH</span>';

    if (entries.length === lastChainCount) return;
    const isNew = lastChainCount > 0;
    lastChainCount = entries.length;

    const latest = entries.slice(-30).reverse();
    container.innerHTML = "";

    latest.forEach((entry, i) => {
      const color = TRACK_COLORS[entry.track] || "#888";
      const ago = timeAgoShort(entry.timestamp);
      const div = document.createElement("div");
      div.className = "chain-entry" + (i === 0 && isNew ? " new" : "");
      if (i === 0 && isNew) {
        div.style.background = color + "15";
      }
      div.innerHTML = `
        <div class="chain-dot" style="border-color:${color};${i === 0 && isNew ? `background:${color};box-shadow:0 0 6px ${color}60` : ""}"></div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:4px;">
            <span class="chain-track" style="color:${color}">${entry.track}</span>
            <span class="chain-time">${ago}</span>
            ${i === 0 && isNew ? '<span style="color:#FF2E63;font-size:9px;font-weight:700;">+1 OSHASH</span>' : ''}
          </div>
          <div class="chain-hash" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${entry.sigHash}</div>
        </div>
      `;
      container.appendChild(div);
    });
  });
}

function timeAgoShort(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 2) return "now";
  if (diff < 60) return diff + "s";
  if (diff < 3600) return Math.floor(diff / 60) + "m";
  return Math.floor(diff / 3600) + "h";
}

// Poll chain every 1.5s
setInterval(loadChain, 1500);
loadChain();
