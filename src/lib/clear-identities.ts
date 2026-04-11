/**
 * Clear ALL local identity data from the system.
 * Removes genesis protocol state, genesis locks, sessions, and E-DNA vaults.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

const KEYS_TO_CLEAR = [
  "openos-genesis-protocol-v2",
  "openos-genesis-lock",
  "openos-verified-session",
  "edna-vault",
  "edna-social-vault",
  "openos-hash-chain",
  "openos-activity-log",
  "openos-username",
  "edna-identity-vault",
  "openos_identity_hash",
  "openos-web4-version",
];

export function clearAllLocalIdentities(): { cleared: string[] } {
  const cleared: string[] = [];
  for (const key of KEYS_TO_CLEAR) {
    if (localStorage.getItem(key) !== null) {
      localStorage.removeItem(key);
      cleared.push(key);
    }
  }
  // Also clear any openos-* keys we might have missed
  const toRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && (k.startsWith("openos-") || k.startsWith("edna-"))) {
      toRemove.push(k);
    }
  }
  for (const k of toRemove) {
    if (!cleared.includes(k)) {
      localStorage.removeItem(k);
      cleared.push(k);
    }
  }
  // Clear sessionStorage too
  try { sessionStorage.removeItem("openos-verified-session"); } catch {}
  return { cleared };
}
