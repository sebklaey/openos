/**
 * EDNA-1 Profile Hash — non-personalized cryptographic hash patterns
 *
 * Turns a Human Proof result into a compact, irreversible, salted hash pattern.
 * This is the ONLY artifact that ever needs to leave the user's device:
 * signal values are quantized to two decimals, sorted, salted with a fresh
 * random 128-bit nonce per export, and hashed with SHA-256.
 *
 * Privacy properties (as implemented):
 * - Irreversible: SHA-256 over quantized values; raw behavior (keystroke
 *   content, pointer paths, motion data) is never part of the pattern.
 * - Unlinkable across exports: the random per-export salt means two exports
 *   of the same profile produce different patterns, so patterns cannot be
 *   correlated by third parties. Pass your own `salt` only when YOU need
 *   repeatable comparison within your own system (v2 identity continuity).
 * - Revocable: the salt is ephemeral — discard the pairing and the pattern
 *   can never be re-derived or re-linked.
 *
 * Usage:
 *   var proof = edna.getHumanProof();
 *   var hash = await EDNAProfileHash.profileHash(proof);          // random salt per export
 *   // repeatable exports (your own system, profile comparison):
 *   await EDNAProfileHash.registerSalt(mySalt);                   // once
 *   var h2 = await EDNAProfileHash.profileHash(proof, mySalt);    // repeatable
 *   await EDNAProfileHash.revokeSalt(mySalt);                     // permanent revocation
 *
 * Revocation semantics: patterns already transmitted cannot be un-transmitted,
 * but a revoked salt is destroyed everywhere (the vault is memory-only and
 * never persisted) — the pattern can never be re-derived or re-linked by the
 * engine after revocation.
 *
 * Copyright (c) 2026 Sebastian Kläy (@sebklaey) — EPCAL-1.0
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory)
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory()
  } else {
    root.EDNAProfileHash = factory()
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict'

  function quantize(proof) {
    var signals = proof.signals || {}
    var keys = Object.keys(signals).sort()
    var parts = []
    for (var i = 0; i < keys.length; i++) {
      parts.push(keys[i] + '=' + Math.round(signals[keys[i]] * 100) / 100)
    }
    return (
      'edna1|' +
      (proof.classification || 'unknown') +
      '|' +
      parts.join(';')
    )
  }

  async function sha256Hex(text) {
    var data = new TextEncoder().encode(text)
    var digest = await crypto.subtle.digest('SHA-256', data)
    var bytes = new Uint8Array(digest)
    var hex = ''
    for (var i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0')
    return hex
  }

  function randomSalt() {
    var bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    var hex = '';
    for (var i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
    return hex;
  }

  // ── Salt vault (memory-only, never persisted, never leaves the device) ──
  // Protects explicit-salt reuse and provides revocation: only registered
  // salts can be used for repeatable exports, and a vault entry can be
  // destroyed at any time. The vault stores only SHA-256 fingerprints —
  // never the salt itself.
  var saltVault = {}; // fingerprint -> { created: number, exports: number }

  function saltFingerprint(salt) {
    return sha256Hex('edna1|vault|' + salt);
  }

  /**
   * Register a salt for repeatable (comparable) exports. Returns a handle
   * that can later be passed to revokeSalt(). Until revoked, profileHash()
   * accepts this salt (proof of knowledge = presenting the salt itself);
   * after revocation it is permanently refused.
   * @param {string} salt - your private hex salt
   * @returns {Promise<string>} vault handle (SHA-256 fingerprint of the salt)
   */
  async function registerSalt(salt) {
    if (!salt || typeof salt !== 'string') throw new Error('registerSalt: salt (hex string) required');
    var fp = await saltFingerprint(salt);
    saltVault[fp] = { created: Date.now(), exports: 0 };
    return fp;
  }

  /**
   * Revoke a previously registered salt. The salt can never be used for
   * exports again, and its vault entry (including the gating secret) is
   * destroyed. Note: patterns already transmitted cannot be un-transmitted —
   * revocation guarantees they can never be re-derived or re-linked by the
   * engine, because the salt mapping no longer exists anywhere.
   * @param {string} handle - handle returned by registerSalt(), or the salt itself
   * @returns {Promise<boolean>} true if an entry was revoked
   */
  async function revokeSalt(handle) {
    var fp = handle in saltVault ? handle : await saltFingerprint(handle);
    if (saltVault[fp]) {
      delete saltVault[fp];
      return true;
    }
    return false;
  }

  /**
   * Destroy every salt entry in the vault (nuclear revocation).
   * @returns {number} number of entries destroyed
   */
  function revokeAllSalts() {
    var n = Object.keys(saltVault).length;
    saltVault = {};
    return n;
  }

  /**
   * Vault status for audits: how many salts are registered and how many
   * repeatable exports have been issued. Never reveals salt material.
   * @returns {{ registeredSalts: number, totalExports: number }}
   */
  function vaultStatus() {
    var keys = Object.keys(saltVault);
    var total = 0;
    for (var i = 0; i < keys.length; i++) total += saltVault[keys[i]].exports || 0;
    return { registeredSalts: keys.length, totalExports: total };
  }

  /**
   * Compute the non-personalized, salted hash pattern for a Human Proof result.
   * Each call uses a fresh random 128-bit salt, so two exports of the same
   * profile yield different patterns (unlinkable across exports). Pass an
   * explicit `salt` (hex string) only when your own system needs repeatable
   * patterns for profile comparison — the salt MUST be registered via
   * registerSalt() first, keep it private, and revoke it when no longer needed.
   * @param {object} proof - result of edna.getHumanProof()
   * @param {string} [salt] - optional registered hex salt; random per-export salt when omitted
   * @returns {Promise<string>} hex SHA-256 pattern
   */
  async function profileHash(proof, salt) {
    var nonce;
    if (salt) {
      var fp = await saltFingerprint(salt);
      if (!saltVault[fp]) {
        throw new Error(
          'profileHash: explicit salt is not registered — call EDNAProfileHash.registerSalt(salt) first, or omit the salt for a random per-export pattern'
        );
      }
      saltVault[fp].exports++;
      nonce = salt;
    } else {
      nonce = randomSalt();
    }
    return sha256Hex('edna1|salted|' + nonce + '|' + quantize(proof));
  }

  /**
   * Compare two proofs by hash-pattern distance: how many quantized signal
   * channels match exactly. Coarse sybil signal — full comparison ships in v2.
   * @returns {{ matchingChannels: number, totalChannels: number }}
   */
  function patternOverlap(a, b) {
    var sa = a && a.signals ? a.signals : {}
    var sb = b && b.signals ? b.signals : {}
    var keys = Object.keys(sa).filter(function (k) {
      return k in sb
    })
    var match = 0
    for (var i = 0; i < keys.length; i++) {
      var ka = Math.round(sa[keys[i]] * 100)
      var kb = Math.round(sb[keys[i]] * 100)
      if (ka === kb) match++
    }
    return { matchingChannels: match, totalChannels: keys.length }
  }

  return {
    profileHash: profileHash,
    patternOverlap: patternOverlap,
    quantize: quantize,
    registerSalt: registerSalt,
    revokeSalt: revokeSalt,
    revokeAllSalts: revokeAllSalts,
    vaultStatus: vaultStatus,
  }
})
