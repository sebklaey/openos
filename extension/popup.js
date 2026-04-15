/**
 * OpenOS Web4 Wallet — Popup Script
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

const loginView = document.getElementById("loginView");
const walletView = document.getElementById("walletView");

// ── Init ──
chrome.runtime.sendMessage({ type: "GET_SESSION" }, (res) => {
  if (res?.session) {
    showWallet(res.session);
  }
});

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
    // Rough USD estimate
    const usd = eth * 3200;
    document.getElementById("ethUsd").textContent = "≈ $" + usd.toFixed(2);
  } catch (e) {
    console.error("[OpenOS] Balance fetch failed:", e);
  }

  // USDC balance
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
