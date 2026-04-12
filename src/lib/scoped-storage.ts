/**
 * Scoped localStorage — isolates identity data per user in shared WebViews (Farcaster).
 * When a scope prefix is set (e.g. "farcaster-12345"), all identity keys are prefixed.
 * Without a prefix, keys are used as-is (normal browser).
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

let scopePrefix: string | null = null;

/**
 * Set the storage scope prefix. Call early (before any identity reads).
 * E.g. setStorageScope("farcaster-12345")
 */
export function setStorageScope(prefix: string): void {
  scopePrefix = prefix;
  console.log(`[ScopedStorage] Scope set: ${prefix}`);
}

export function getStorageScope(): string | null {
  return scopePrefix;
}

/**
 * Returns a scoped key. If scope is set, prefixes the key.
 * "openos_identity_hash" → "farcaster-12345::openos_identity_hash"
 */
export function scopedKey(key: string): string {
  return scopePrefix ? `${scopePrefix}::${key}` : key;
}

/** Scoped getItem */
export function scopedGet(key: string): string | null {
  try {
    return localStorage.getItem(scopedKey(key));
  } catch {
    return null;
  }
}

/** Scoped setItem */
export function scopedSet(key: string, value: string): void {
  try {
    localStorage.setItem(scopedKey(key), value);
  } catch {}
}

/** Scoped removeItem */
export function scopedRemove(key: string): void {
  try {
    localStorage.removeItem(scopedKey(key));
  } catch {}
}

/** Scoped JSON get */
export function scopedGetJSON<T>(key: string): T | null {
  try {
    const raw = scopedGet(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Scoped JSON set */
export function scopedSetJSON(key: string, value: unknown): void {
  try {
    scopedSet(key, JSON.stringify(value));
  } catch {}
}
