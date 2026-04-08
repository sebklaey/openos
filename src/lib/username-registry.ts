/**
 * Username Registry — local cache mapping @username → wallet address.
 * Users register themselves when setting a username.
 * Other users' mappings are learned from social feed posts.
 */

const REGISTRY_KEY = "openos-username-registry";
const USERNAME_KEY = "openos-username";

interface RegistryEntry {
  address: string;
  displayId: string;
  timestamp: number;
}

function getRegistry(): Record<string, RegistryEntry> {
  try {
    return JSON.parse(localStorage.getItem(REGISTRY_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveRegistry(reg: Record<string, RegistryEntry>) {
  localStorage.setItem(REGISTRY_KEY, JSON.stringify(reg));
}

/** Register a username → address mapping */
export function registerUsername(username: string, address: string, displayId: string) {
  if (!username || !address) return;
  const reg = getRegistry();
  const key = username.trim().toLowerCase();
  reg[key] = { address, displayId, timestamp: Date.now() };
  saveRegistry(reg);
}

/** Resolve @username to a wallet address. Returns null if unknown. */
export function resolveUsername(username: string): string | null {
  const key = username.trim().toLowerCase().replace(/^@/, "");
  const reg = getRegistry();
  return reg[key]?.address || null;
}

/** Get all known username → address mappings */
export function getAllUsernames(): Record<string, RegistryEntry> {
  return getRegistry();
}

/** Learn a username from a post (cache the mapping) */
export function learnUsername(username: string, address: string, displayId: string) {
  registerUsername(username, address, displayId);
}

/** Check if a string looks like a username (starts with @ or has no 0x prefix) */
export function isUsernameLike(input: string): boolean {
  const trimmed = input.trim();
  if (trimmed.startsWith("@")) return true;
  if (trimmed.startsWith("0x")) return false;
  // If it matches username pattern and is short, treat as username
  return /^[a-zA-Z0-9_.-]{3,24}$/.test(trimmed);
}

/** Get the current user's username */
export function getMyUsername(): string | null {
  return localStorage.getItem(USERNAME_KEY) || null;
}
