/**
 * EDNA Credits Ledger — append-only, per-account credit hash chain.
 *
 * Every credit movement is one chain entry:
 *   purchase (Stripe-confirmed) · grant (welcome/promo/compensation) ·
 *   consume (usage metering) · refund
 *
 * CNSA 2.0 algorithm suite (as supported by WebCrypto):
 *   · SHA-384          — chain linkage: entryHash = SHA384(canonical(entry) || prevHash)
 *   · AES-256-GCM      — at-rest encryption of entry payloads (per-account data key,
 *                        HKDF-SHA384-derived from the worker master secret)
 *   · ECDSA P-384      — every entry signed by the platform signing key
 *                        (public key published on the endpoint status page —
 *                        customers can independently verify the ledger)
 *   · HKDF-SHA384      — key derivation (master → per-account data key)
 *
 * Guarantees:
 *   · append-only — an altered or removed entry breaks every later hash
 *   · confidential — stored entries are ciphertext; only the key holder's
 *     account reads its own plaintext ledger
 *   · attributable — platform signature proves the entry was issued by this
 *     deployment, not forged by the client
 *
 * UMD: works in the browser, Node >= 20 (crypto.subtle) and the Cloudflare Worker.
 * License: EPCAL-1.0 — Copyright (c) 2026 Sebastian Kläy (@sebklaey). All rights reserved.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.EDNALedger = factory();
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  var cryptoApi = (typeof globalThis !== "undefined" && globalThis.crypto) || null;
  if (!cryptoApi || !cryptoApi.subtle) throw new Error("EDNALedger: WebCrypto (crypto.subtle) is required");

  var te = new TextEncoder();
  var td = new TextDecoder();

  function bytesToHex(b) { return [...new Uint8Array(b)].map(function (x) { return x.toString(16).padStart(2, "0"); }).join(""); }
  function hexToBytes(h) { var out = new Uint8Array(h.length / 2); for (var i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16); return out; }
  function b64encode(b) {
    if (typeof b === "string") b = te.encode(b);
    if (typeof Buffer !== "undefined") return Buffer.from(b).toString("base64");
    var bin = ""; new Uint8Array(b).forEach(function (x) { bin += String.fromCharCode(x); });
    return btoa(bin);
  }
  function b64decode(s) {
    if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(s, "base64"));
    var bin = atob(s); var out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out;
  }

  /** Canonical JSON: object keys sorted recursively — deterministic hashing. */
  function canonical(v) {
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
    return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + canonical(v[k]); }).join(",") + "}";
  }

  async function sha384Hex(data) {
    return bytesToHex(await cryptoApi.subtle.digest("SHA-384", typeof data === "string" ? te.encode(data) : data));
  }

  async function hkdfSha384(ikm, salt, info, len) {
    var key = await cryptoApi.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
    var bits = await cryptoApi.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-384", salt: te.encode(salt), info: te.encode(info) }, key, len * 8);
    return new Uint8Array(bits);
  }

  async function aesGcmEncrypt(keyBytes, plaintextObj) {
    var key = await cryptoApi.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, false, ["encrypt"]);
    var iv = cryptoApi.getRandomValues(new Uint8Array(12));
    var ct = await cryptoApi.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, te.encode(canonical(plaintextObj)));
    return { iv: bytesToHex(iv), ct: b64encode(ct) };
  }

  async function aesGcmDecrypt(keyBytes, ivHex, ctB64) {
    var key = await cryptoApi.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, false, ["decrypt"]);
    var pt = await cryptoApi.subtle.decrypt({ name: "AES-GCM", iv: hexToBytes(ivHex) }, key, b64decode(ctB64));
    return JSON.parse(td.decode(pt));
  }

  async function p384Sign(privateJwk, data) {
    var key = await cryptoApi.subtle.importKey("jwk", privateJwk, { name: "ECDSA", namedCurve: "P-384" }, false, ["sign"]);
    var sig = await cryptoApi.subtle.sign({ name: "ECDSA", hash: "SHA-384" }, key, te.encode(data));
    return b64encode(sig);
  }

  async function p384Verify(publicJwk, data, sigB64) {
    var key = await cryptoApi.subtle.importKey("jwk", publicJwk, { name: "ECDSA", namedCurve: "P-384" }, false, ["verify"]);
    return cryptoApi.subtle.verify({ name: "ECDSA", hash: "SHA-384" }, key, b64decode(sigB64), te.encode(data));
  }

  /**
   * createLedger(opts)
   *   masterSecret   — 64-char hex (32 bytes) worker secret (HKDF root)
   *   accountId      — this ledger's account (keyed into key derivation)
   *   signingKeyJwk  — platform ECDSA P-384 private JWK (optional; entries
   *                    are hash-chained regardless — signature adds platform
   *                    attribution)
   */
  function createLedger(opts) {
    opts = opts || {};
    var masterSecret = opts.masterSecret;
    var accountId = opts.accountId;
    var signingKeyJwk = opts.signingKeyJwk || null;
    var now = opts.now || function () { return Date.now(); };

    if (!/^[0-9a-f]{64}$/i.test(masterSecret || "")) throw new Error("EDNALedger: masterSecret must be 64 hex chars (32 bytes)");
    if (!accountId) throw new Error("EDNALedger: accountId required");

    var entries = [];      // stored form: { i, prevHash, hash, iv, ct, sig }
    var head = "0".repeat(96);  // 96 hex chars = 48 bytes = SHA-384
    var balance = 0;
    var entryCount = 0;    // chain length — tracked even in header-only mode
    var headerOnly = false; // true after importHeader: no entries in memory (scale path)
    var appended = [];     // entries appended since import/load: { type, amount, entry }
    var dataKeyPromise = null;

    function dataKey() {
      if (!dataKeyPromise) {
        dataKeyPromise = hkdfSha384(hexToBytes(masterSecret), "edna-ledger-v1", "data-key|" + accountId, 32);
      }
      return dataKeyPromise;
    }

    /**
     * append(op) — op: { type: 'purchase'|'grant'|'consume'|'refund'|'license',
     *                    amount: positive integer credits (for 'license': price in cents),
     *                    detail: { tool?, stripeSessionId?, reason?, tier?, priceCents? } }
     * consume moves amount out of the balance; purchase/grant/refund move it in.
     * 'license' is a monetary fact (annual license purchase) — it does NOT
     * change the credit balance; amount records the price paid (EUR cents).
     * Refuses: non-positive amounts, consume beyond balance, unknown type.
     */
    async function append(op) {
      var type = op.type, amount = op.amount;
      if (!["purchase", "grant", "consume", "refund", "license"].includes(type)) throw new Error("ledger: unknown op type");
      if (!Number.isInteger(amount) || amount <= 0) throw new Error("ledger: amount must be a positive integer");
      if (type === "consume" && amount > balance) {
        var e = new Error("insufficient_credits"); e.code = "insufficient_credits"; e.balance = balance; throw e;
      }

      var index = headerOnly ? entryCount : entries.length;
      var plaintext = {
        i: index, type: type, amount: amount,
        balanceAfter: type === "consume" ? balance - amount : type === "license" ? balance : balance + amount,
        detail: op.detail || {},
        ts: new Date(now()).toISOString(),
        nonce: bytesToHex(cryptoApi.getRandomValues(new Uint8Array(16))),
      };
      var prevHash = head;
      // Chain linkage binds entry + predecessor (SHA-384, CNSA 2.0).
      var hash = await sha384Hex(canonical(plaintext) + "|" + prevHash);
      var enc = await aesGcmEncrypt(await dataKey(), plaintext);
      var sig = signingKeyJwk ? await p384Sign(signingKeyJwk, hash) : null;

      var entry = { i: index, prevHash: prevHash, hash: hash, iv: enc.iv, ct: enc.ct, sig: sig };
      if (!headerOnly) entries.push(entry);
      appended.push({ type: type, amount: amount, entry: entry });
      entryCount = index + 1;
      head = hash;
      balance = plaintext.balanceAfter;
      // fullEntry carries iv/ct for append-only persistence (scale path);
      // entry stays the public form (no ciphertext) for callers and tests.
      return { entry: publicEntry(entry), fullEntry: entry, plaintext: plaintext };
    }

    function publicEntry(e) {
      return { i: e.i, prevHash: e.prevHash, hash: e.hash, sig: e.sig };
    }

    return {
      append: append,
      get balance() { return balance; },
      get head() { return head; },
      get length() { return headerOnly ? entryCount : entries.length; },

      /** Header-only import (scale path): head/balance/count without entries.
       *  Appends work (index from count); verifyChain needs loadEntries first. */
      importHeader: function (state) {
        if (!state || state.v !== 1) throw new Error("ledger: unsupported state version");
        entries = [];
        entryCount = typeof state.count === "number" ? state.count : 0;
        head = state.head || "0".repeat(96);
        balance = typeof state.balance === "number" ? state.balance : 0;
        headerOnly = true;
        return { ok: true, headerOnly: true, entries: entryCount, head: head, balance: balance };
      },

      /** Load stored entries (audit/export path) and verify the full chain. */
      loadEntries: async function (list) {
        entries = list || [];
        entryCount = entries.length;
        headerOnly = false;
        return this.verifyChain();
      },

      /** Full stored-form entries appended since chain index n (for persistence). */
      entriesSince: function (n) {
        return appended
          .filter(function (a) { return a.entry.i >= n; })
          .map(function (a) {
            var e = a.entry;
            return { i: e.i, prevHash: e.prevHash, hash: e.hash, iv: e.iv, ct: e.ct, sig: e.sig,
                     _type: a.type, _amount: a.amount };
          });
      },

      /** Decrypt + return this account's full ledger (owner-side read). */
      async exportDecrypted() {
        var key = await dataKey();
        var out = [];
        for (var e of entries) {
          var p = await aesGcmDecrypt(key, e.iv, e.ct);
          out.push({ hash: e.hash, prevHash: e.prevHash, sig: e.sig, record: p });
        }
        return out;
      },

      /** Stored (encrypted) form for persistence. Header-only when scaled. */
      exportState: function () {
        return { v: 1, accountId: accountId, head: head, balance: balance, count: entryCount,
                 entries: headerOnly ? [] : entries };
      },

      /** Rebuild from persisted state (legacy full snapshot). */
      async importState(state) {
        if (!state || state.v !== 1) throw new Error("ledger: unsupported state version");
        entries = state.entries || [];
        entryCount = typeof state.count === "number" ? state.count : entries.length;
        headerOnly = false;
        head = state.head || "0".repeat(96);
        balance = typeof state.balance === "number" ? state.balance : 0;
        return this.verifyChain();
      },

      /** Verify hash linkage over all entries (tamper/evidence check). */
      async verifyChain() {
        if (headerOnly) return { ok: false, reason: "header_only — load entries first" };
        var prev = "0".repeat(96);
        for (var e of entries) {
          if (e.prevHash !== prev) return { ok: false, brokenAt: e.i, reason: "prevHash mismatch" };
          var p = null;
          try { p = await aesGcmDecrypt(await dataKey(), e.iv, e.ct); }
          catch (decryptErr) { return { ok: false, brokenAt: e.i, reason: "entry undecryptable (wrong key or altered ciphertext)" }; }
          var expect = await sha384Hex(canonical(p) + "|" + prev);
          if (p.i !== e.i || expect !== e.hash) return { ok: false, brokenAt: e.i, reason: "entry hash mismatch (altered payload)" };
          prev = e.hash;
        }
        if (prev !== head) return { ok: false, reason: "head mismatch" };
        return { ok: true, entries: entries.length, head: head, balance: balance };
      },

      /** Verify platform ECDSA-P384 signatures over every entry hash. */
      async verifySignatures(publicJwk) {
        if (!publicJwk) return { ok: false, reason: "publicJwk required" };
        var bad = [];
        for (var e of entries) {
          if (!e.sig) { bad.push({ i: e.i, reason: "unsigned" }); continue; }
          if (!(await p384Verify(publicJwk, e.hash, e.sig))) bad.push({ i: e.i, reason: "bad signature" });
        }
        return bad.length ? { ok: false, invalid: bad } : { ok: true, verified: entries.length };
      },
    };
  }

  /** Generate a fresh platform P-384 signing keypair (run once per deployment). */
  async function generateSigningKeyPair() {
    var kp = await cryptoApi.subtle.generateKey({ name: "ECDSA", namedCurve: "P-384" }, true, ["sign", "verify"]);
    var priv = await cryptoApi.subtle.exportKey("jwk", kp.privateKey);
    var pub = await cryptoApi.subtle.exportKey("jwk", kp.publicKey);
    return { privateJwk: priv, publicJwk: pub };
  }

  return {
    createLedger: createLedger,
    generateSigningKeyPair: generateSigningKeyPair,
    sha384Hex: sha384Hex,
    _internals: { canonical: canonical, hkdfSha384: hkdfSha384, p384Sign: p384Sign, p384Verify: p384Verify },
    SUITE: "CNSA-2.0 subset: SHA-384 · AES-256-GCM · ECDSA P-384 · HKDF-SHA384",
  };
});
