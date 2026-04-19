/**
 * EDNA SDK — Embeddable Human Identity Infrastructure
 * @license Apache-2.0 | © 2024-2026 Sebastian Kläy · See LICENSE-SDK
 * Free for any use (commercial + non-commercial). Includes patent grant.
 *
 * Zero dependencies. One script tag. Use OpenOS as your login layer.
 *
 * === LOGIN PROVIDER MODE ===
 * Use OpenOS as the login system for your platform:
 *
 *   <script src="https://openos.space/edna-sdk.js"></script>
 *   <script>
 *     const auth = new EdnaSDK({ apiKey: 'your-api-key' });
 *     auth.observe(document);
 *
 *     // Option A: Auto-login callback
 *     auth.onLogin(function(user) {
 *       console.log('User logged in:', user.identityHash);
 *       console.log('Confidence:', user.confidence);
 *       console.log('Chain length:', user.chainLength);
 *       // Grant access to your platform
 *     });
 *
 *     // Option B: Manual check
 *     auth.onHuman(async function(proof) {
 *       const session = await auth.login();
 *       if (session.authenticated) {
 *         // User is verified human — grant access
 *       }
 *     });
 *
 *     // Show the verification badge
 *     auth.showSeal('#auth-badge');
 *   </script>
 *
 * === HUMAN PROOF MODE ===
 * Just verify if someone is human (no login):
 *
 *   const edna = new EdnaSDK({ apiKey: 'your-api-key' });
 *   edna.observe(document);
 *   const proof = await edna.getProof();
 *   const verified = await edna.verify();
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 * @version 2.0.0
 */
(function(root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.EdnaSDK = factory();
})(typeof self !== "undefined" ? self : this, function() { "use strict";

// ═══════════════════════════════════════
// §1 — BEHAVIORAL ENGINE (from EDNA core)
// ═══════════════════════════════════════

function Engine() {
  this._iv=[];this._ma=[];this._ms=[];this._si=[];this._sv=[];
  this._ta=[];this._td=[];this._tx=[];this._ty=[];this._gy=[];
  this._sp=[];this._dk=0;this._tk=0;this._bl=[];this._cb=0;this._bt=null;
  this._sdc=0;this._lsd=null;this._le=null;this._lmx=null;this._lmy=null;
  this._lmt=null;this._mc=0;this._sc=0;this._t0=Date.now();
  this._tst=null;this._lsx=null;this._lsy=null;this._sa=false;this._st=null;
  this._sm=0;this._handlers={};this._target=null;this._observed=false;
}
var EP = Engine.prototype;

EP._ts=function(e){var n=Date.now(),t=e.touches&&e.touches[0]||e;if(this._le)this._iv.push(n-this._le);this._le=n;this._tst=n;if(t.radiusX)this._ta.push(t.radiusX*(t.radiusY||t.radiusX));if(t.clientX!=null){this._tx.push(t.clientX/window.innerWidth);this._ty.push(t.clientY/window.innerHeight)}};
EP._te=function(){if(this._tst){this._td.push(Date.now()-this._tst);this._tst=null}};
EP._scroll=function(e){var n=Date.now(),d=e.deltaY>0?1:-1;if(this._lsd!==null&&d!==this._lsd)this._sdc++;this._lsd=d;this._sv.push(Math.abs(e.deltaY));if(this._lsx)this._si.push(n-this._lsx);this._lsx=n;this._sc++;if(this._le)this._iv.push(n-this._le);this._le=n;if(!this._sa&&this._lsy)this._sp.push(n-this._lsy);this._sa=true;var self=this;clearTimeout(this._st);this._st=setTimeout(function(){self._sa=false;self._lsy=Date.now()},150)};
EP._move=function(e){var n=Date.now(),x=e.clientX!=null?e.clientX:e.touches&&e.touches[0]?e.touches[0].clientX:0,y=e.clientY!=null?e.clientY:e.touches&&e.touches[0]?e.touches[0].clientY:0;if(this._lmx!==null&&this._lmt!==null){var dx=x-this._lmx,dy=y-this._lmy,dt=n-this._lmt;if(dt>0&&(Math.abs(dx)>2||Math.abs(dy)>2)){this._ms.push(Math.sqrt(dx*dx+dy*dy)/dt);this._ma.push(Math.atan2(dy,dx));this._mc++}}this._lmx=x;this._lmy=y;this._lmt=n};
EP._key=function(e){var n=Date.now();if(this._le)this._iv.push(n-this._le);this._le=n;this._tk++;if(e.key==="Backspace"||e.key==="Delete")this._dk++;this._cb++;var self=this;clearTimeout(this._bt);this._bt=setTimeout(function(){if(self._cb>0){self._bl.push(self._cb);self._cb=0}},500)};
EP._gyro=function(e){var a=e.accelerationIncludingGravity;if(a&&a.x!=null&&a.y!=null&&a.z!=null)this._gy.push(Math.sqrt(a.x*a.x+a.y*a.y+a.z*a.z))};

function mean(a){if(!a.length)return 0;for(var s=0,i=0;i<a.length;i++)s+=a[i];return s/a.length}
function std(a){if(a.length<2)return 0;var m=mean(a),s=0;for(var i=0;i<a.length;i++)s+=(a[i]-m)*(a[i]-m);return Math.sqrt(s/(a.length-1))}
function cv(a){var m=mean(a);return m?std(a)/m:0}
function entropy(a){if(a.length<8)return .5;var s=[],i;for(i=0;i<a.length;i++)if(a[i]>0)s.push(a[i]);s.sort(function(a,b){return a-b});if(s.length<8)return .5;var bd=[],bins=10;for(i=1;i<bins;i++)bd.push(s[Math.floor(i*s.length/bins)]);var c=new Array(bins).fill(0);for(i=0;i<s.length;i++){var b=0;for(var j=0;j<bd.length;j++)if(s[i]>bd[j])b=j+1;c[Math.min(b,bins-1)]++}var H=0;for(i=0;i<c.length;i++)if(c[i]>0){var p=c[i]/s.length;H-=p*Math.log(p)/Math.LN2}return H/(Math.log(bins)/Math.LN2)}
function acorr(a){if(a.length<8)return 0;var m=mean(a),n=0,d=0,i;for(i=0;i<a.length-1;i++){n+=(a[i]-m)*(a[i+1]-m);d+=(a[i]-m)*(a[i]-m)}d+=(a[a.length-1]-m)*(a[a.length-1]-m);return d?n/d:0}

EP._signals=function(){var r={},iv=this._iv,el=(Date.now()-this._t0)/1000,tot=iv.length+this._sc+this._mc;if(iv.length>=10){var p=[],i;for(i=0;i<iv.length;i++)if(iv[i]>0)p.push(iv[i]);if(p.length>=8){var rc=cv(p),lp=[],j;for(j=0;j<p.length;j++)lp.push(Math.log(p[j]));var lc=cv(lp);r.timingDistribution=rc>.25&&lc<rc*.9?Math.min(1,.65+rc*.35):rc<.06?.1:Math.min(1,.45+rc*.3)}var e=entropy(iv);r.timingEntropy=e>=.6?Math.min(1,.6+e*.4):e>=.4?.5+(e-.4)*1.5:e<.3?.15:.4;var ac=acorr(iv);r.autocorrelation=ac>.02&&ac<.7?.6+ac*.55:Math.abs(ac)<.01?.35:.4;if(iv.length>=20){var rc2=iv.slice(-200),t=Math.floor(rc2.length/3),o=mean(rc2);if(o){var d=Math.abs(mean(rc2.slice(0,t))-mean(rc2.slice(-t)))/o;r.naturalDrift=d>.015&&d<.7?Math.min(1,.6+d*.7):.35}}}if(this._ma.length>=10){var df=[],k;for(k=1;k<this._ma.length;k++)df.push(Math.abs(this._ma[k]-this._ma[k-1]));var c2=cv(df);r.pathCurvature=c2>.2&&c2<3.5?Math.min(1,.55+c2*.22):c2<.06?.1:.3}if(this._ms.length>=10){var c3=cv(this._ms),s2=.5;if(c3>.35)s2+=.3;if(c3>.7)s2+=.15;if(c3<.1)s2-=.35;r.speedVariation=Math.max(.05,Math.min(1,s2))}if(this._si.length>=5){var c4=cv(this._si),c5=cv(this._sv),s3=.5;if(c4>.2)s3+=.2;if(c5>.2)s3+=.2;if(this._sdc>0)s3+=.1;if(c4<.06)s3-=.35;r.scrollBehavior=Math.max(.05,Math.min(1,s3))}if(this._td.length>=6){var c8=cv(this._td);r.clickDuration=c8>.3?Math.min(1,.6+c8*.3):c8<.08?.15:.45}if(this._sp.length>=4){var c9=cv(this._sp);r.readingPauses=c9>.25?Math.min(1,.6+c9*.35):c9<.08?.15:.45}if(this._tx.length>=8){var sp2=(cv(this._tx)+cv(this._ty))/2;r.interactionMap=sp2>.15?Math.min(1,.55+sp2*.8):sp2<.05?.15:.4}if(this._tk>=25){var ra=this._dk/this._tk;r.corrections=ra>.01&&ra<.5?Math.min(1,.7+ra*.6):.4}if(this._bl.length>=3){var c11=cv(this._bl);r.typingBursts=c11>.12?Math.min(1,.55+c11*.5):.35}if(el>2&&tot>15){var ra2=tot/el;r.eventRate=ra2>.2&&ra2<60?.8:ra2>=60?.08:.4}return r};

var W={timingDistribution:2.5,timingEntropy:1.5,autocorrelation:2,naturalDrift:1.5,pathCurvature:2,speedVariation:2,scrollBehavior:2.5,clickDuration:2,readingPauses:2.5,interactionMap:2,corrections:1.5,typingBursts:1,eventRate:1.5};

EP.analyze=function(){var sig=this._signals(),keys=Object.keys(sig),n=keys.length,el=(Date.now()-this._t0)/1000,tot=this._iv.length+this._sc+this._mc;if(n===0)return{confidence:0,classification:"gathering_data",signals:sig,events:tot,elapsed:el};var wS=0,wT=0,bots=0,strong=0,i;for(i=0;i<keys.length;i++){var v=sig[keys[i]],w=W[keys[i]]||1;wS+=Math.max(.3,v)*w;wT+=w;if(v<.15)bots++;if(v>.6)strong++}var raw=wS/wT;if(bots>=3)raw*=.4;else if(bots>=2)raw*=.6;var sr=strong/n;if(bots===0&&n>=6){if(sr>=.75)raw=.999;else if(sr>=.5)raw=raw*.3+.999*.7}raw*=Math.min(1,(n-.5)/5);var tf=Math.min(1,el/40);raw=raw*.55+raw*tf*.45;raw*=(.75+Math.min(1,tot/100)*.25);raw=Math.max(0,Math.min(.999,raw));this._sm+=(raw-this._sm)*(raw>.95?.18:.12);var c=Math.max(0,Math.min(.999,this._sm));var cl="bot";if(c>=.99)cl="human";else if(c>=.8)cl="likely_human";else if(c>=.5)cl="uncertain";else if(c>=.3)cl="likely_bot";return{confidence:c,classification:cl,signals:sig,events:tot,elapsed:el,signalCount:n}};

// ═══════════════════════════════════════
// §2 — PRESENCE CHAIN (lightweight)
// ═══════════════════════════════════════

async function sha256(data) {
  var encoded = new TextEncoder().encode(data);
  var buffer = await crypto.subtle.digest("SHA-256", encoded);
  return "0x" + Array.from(new Uint8Array(buffer)).map(function(b) { return b.toString(16).padStart(2, "0") }).join("");
}

function PresenceChain(deviceId) {
  this.deviceId = deviceId || "unknown";
  this.blocks = [];
  this.isBroken = false;
  this.createdAt = Date.now();
}

PresenceChain.prototype.addBlock = async function(humanProofHash) {
  if (this.isBroken) return null;
  var prev = this.blocks.length > 0 ? this.blocks[this.blocks.length - 1] : null;
  var index = prev ? prev.index + 1 : 0;
  var prevHash = prev ? prev.hash : "0x" + "0".repeat(64);
  var now = Date.now();
  var gap = prev ? now - prev.timestamp : 0;
  var nonce = Math.floor(Math.random() * 1e9);
  var data = index + "|" + prevHash + "|" + this.deviceId + "|" + humanProofHash + "|" + now + "|" + gap + "|" + nonce;
  var hash = await sha256(data);
  var block = { index: index, prevHash: prevHash, deviceId: this.deviceId, humanProofHash: humanProofHash, timestamp: now, interactionGap: gap, nonce: nonce, hash: hash };
  this.blocks.push(block);
  if (this.blocks.length > 1000) this.blocks = this.blocks.slice(-1000);
  return block;
};

PresenceChain.prototype.breakChain = function(reason) {
  this.isBroken = true;
  this._breakReason = reason || "user_switch";
};

PresenceChain.prototype.getIntegrity = function() {
  var blocks = this.blocks;
  if (!blocks.length) return { valid: false, totalBlocks: 0, reason: "empty" };
  var totalTime = 0, longestGap = 0;
  for (var i = 1; i < blocks.length; i++) {
    if (blocks[i].prevHash !== blocks[i-1].hash) return { valid: false, totalBlocks: blocks.length, brokenAt: i, reason: "hash_mismatch" };
    totalTime += blocks[i].interactionGap;
    if (blocks[i].interactionGap > longestGap) longestGap = blocks[i].interactionGap;
  }
  return { valid: !this.isBroken, totalBlocks: blocks.length, totalInteractionTime: totalTime, longestGap: longestGap, firstBlock: blocks[0].timestamp, lastBlock: blocks[blocks.length - 1].timestamp };
};

// ═══════════════════════════════════════
// §3 — IDENTITY VECTOR (for login)
// ═══════════════════════════════════════

var IDENTITY_KEYS = [
  "timingDistribution","timingEntropy","autocorrelation","naturalDrift",
  "pathCurvature","speedVariation","scrollBehavior","clickDuration",
  "readingPauses","interactionMap","corrections","typingBursts","eventRate"
];

var SIGNAL_WEIGHTS = {
  timingDistribution:3,timingEntropy:3,autocorrelation:2.5,naturalDrift:2.5,
  corrections:2.5,typingBursts:2.5,eventRate:2,speedVariation:2,
  scrollBehavior:1.5,readingPauses:1.5,pathCurvature:1,clickDuration:1,interactionMap:.8
};

function getWeightedVector(sig) {
  return IDENTITY_KEYS.map(function(k) {
    return (typeof sig[k] === "number" ? sig[k] : 0) * (SIGNAL_WEIGHTS[k] || 1);
  });
}

function cosSim(a, b) {
  var dot = 0, mA = 0, mB = 0;
  for (var i = 0; i < a.length; i++) { dot += a[i] * b[i]; mA += a[i] * a[i]; mB += b[i] * b[i]; }
  return (mA && mB) ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

// ═══════════════════════════════════════
// §4 — SDK PUBLIC API
// ═══════════════════════════════════════

var API_BASE = "https://openos.space";

function EdnaSDK(opts) {
  opts = opts || {};
  this._apiKey = opts.apiKey || null;
  this._apiBase = opts.apiBase || API_BASE;
  this._engine = new Engine();
  this._chain = new PresenceChain(opts.deviceId || this._generateDeviceId());
  this._interval = null;
  this._chainInterval = null;
  this._onHuman = null;
  this._onBot = null;
  this._onLogin = null;
  this._onLogout = null;
  this._lastProofHash = null;
  this._session = null;
  this._loginThreshold = opts.loginThreshold || 0.93;
  this._autoLogin = opts.autoLogin !== false; // default: true
  this._loginTriggered = false;
  this._storedVector = this._loadStoredVector();
}

EdnaSDK.prototype._generateDeviceId = function() {
  var nav = typeof navigator !== "undefined" ? navigator : {};
  var raw = (nav.userAgent || "") + (nav.language || "") + (screen ? screen.width + "x" + screen.height : "");
  var hash = 0;
  for (var i = 0; i < raw.length; i++) { hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0; }
  return "dev_" + Math.abs(hash).toString(36);
};

EdnaSDK.prototype._storageKey = function() {
  return "openos-sdk-identity-" + (this._apiKey || "default");
};

EdnaSDK.prototype._loadStoredVector = function() {
  try {
    var raw = localStorage.getItem(this._storageKey());
    return raw ? JSON.parse(raw) : null;
  } catch(e) { return null; }
};

EdnaSDK.prototype._saveStoredVector = function(vec, hash) {
  try {
    localStorage.setItem(this._storageKey(), JSON.stringify({ vector: vec, hash: hash, ts: Date.now() }));
  } catch(e) {}
};

/**
 * Start observing user interactions on a DOM element.
 * @param {HTMLElement|Document} target
 * @param {Object} [opts]
 * @param {number} [opts.chainInterval=3000]
 * @returns {EdnaSDK}
 */
EdnaSDK.prototype.observe = function(target, opts) {
  opts = opts || {};
  var e = this._engine, self = this;
  if (e._observed) return this;
  e._observed = true;

  var h = {
    mousedown: function(v) { e._ts(v) },
    touchstart: function(v) { e._ts(v) },
    mouseup: function() { e._te() },
    touchend: function() { e._te() },
    mousemove: function(v) { e._move(v) },
    touchmove: function(v) { e._move(v) },
    wheel: function(v) { e._scroll(v) },
    keydown: function(v) { e._key(v) }
  };
  var pa = ["touchstart", "touchmove", "wheel"];
  var ks = Object.keys(h);
  for (var i = 0; i < ks.length; i++)
    target.addEventListener(ks[i], h[ks[i]], pa.indexOf(ks[i]) >= 0 ? { passive: true } : undefined);

  if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
    var gh = function(v) { e._gyro(v) };
    var rq = function() {
      DeviceMotionEvent.requestPermission().then(function(s) { if (s === "granted") window.addEventListener("devicemotion", gh) }).catch(function() {});
      target.removeEventListener("click", rq);
    };
    target.addEventListener("click", rq);
    e._handlers._g = gh;
  } else {
    var gh2 = function(v) { e._gyro(v) };
    window.addEventListener("devicemotion", gh2);
    e._handlers._g = gh2;
  }

  e._handlers = Object.assign(e._handlers, h);
  e._target = target;

  // Auto-sign chain blocks + auto-login detection
  var chainMs = opts.chainInterval || 3000;
  this._chainInterval = setInterval(function() {
    var proof = self._engine.analyze();
    if (proof.events > 10) {
      var proofStr = JSON.stringify(proof.signals);
      sha256(proofStr).then(function(hash) {
        self._lastProofHash = hash;
        self._chain.addBlock(hash);

        // Auto-login: check if user should be logged in
        if (self._autoLogin && !self._loginTriggered && proof.classification === "human") {
          var vec = getWeightedVector(proof.signals);
          if (self._storedVector) {
            var sim = cosSim(vec, self._storedVector.vector);
            if (sim >= self._loginThreshold) {
              self._triggerLogin(proof, vec, hash, sim);
            }
          } else if (proof.confidence >= 0.93 && proof.elapsed >= 45) {
            // First visit — create identity
            self._triggerLogin(proof, vec, hash, 1.0);
          }
        }
      });
    }
    // Callbacks
    if (proof.classification === "human" && self._onHuman) self._onHuman(proof);
    if ((proof.classification === "bot" || proof.classification === "likely_bot") && self._onBot) self._onBot(proof);
  }, chainMs);

  return this;
};

/**
 * @private — Trigger login event
 */
EdnaSDK.prototype._triggerLogin = function(proof, vec, hash, matchScore) {
  this._loginTriggered = true;
  this._saveStoredVector(vec, hash);
  var integrity = this._chain.getIntegrity();

  this._session = {
    authenticated: true,
    identityHash: hash,
    confidence: proof.confidence,
    matchScore: matchScore,
    chainLength: integrity.totalBlocks,
    chainValid: integrity.valid,
    signals: Object.keys(proof.signals).length,
    timestamp: Date.now(),
    deviceId: this._chain.deviceId
  };

  if (this._onLogin) this._onLogin(this._session);
};

/**
 * Manually trigger login check.
 * @returns {Promise<Object>} Session object
 */
EdnaSDK.prototype.login = async function() {
  var proof = this._engine.analyze();
  if (proof.classification !== "human" && proof.classification !== "likely_human") {
    return { authenticated: false, reason: "not_verified_human", confidence: proof.confidence };
  }

  var vec = getWeightedVector(proof.signals);
  var hash = this._lastProofHash || await sha256(JSON.stringify(proof.signals));

  // Verify with server
  var verified = await this.verify();
  if (!verified.valid) {
    return { authenticated: false, reason: "chain_invalid", confidence: proof.confidence };
  }

  var matchScore = 1.0;
  if (this._storedVector) {
    matchScore = cosSim(vec, this._storedVector.vector);
    if (matchScore < this._loginThreshold) {
      return { authenticated: false, reason: "identity_mismatch", matchScore: matchScore, threshold: this._loginThreshold };
    }
  }

  this._triggerLogin(proof, vec, hash, matchScore);
  return this._session;
};

/**
 * Get current session (null if not logged in).
 * @returns {Object|null}
 */
EdnaSDK.prototype.getSession = function() {
  return this._session;
};

/**
 * Check if user is currently authenticated.
 * @returns {boolean}
 */
EdnaSDK.prototype.isAuthenticated = function() {
  return !!(this._session && this._session.authenticated);
};

/**
 * Log out — clear session and stored identity.
 */
EdnaSDK.prototype.logout = function() {
  this._session = null;
  this._loginTriggered = false;
  this._storedVector = null;
  try { localStorage.removeItem(this._storageKey()); } catch(e) {}
  if (this._onLogout) this._onLogout();
  return this;
};

/**
 * Register callback when user is auto-logged in.
 * @param {Function} cb - Receives session object
 */
EdnaSDK.prototype.onLogin = function(cb) { this._onLogin = cb; return this; };

/**
 * Register callback when user logs out.
 */
EdnaSDK.prototype.onLogout = function(cb) { this._onLogout = cb; return this; };

/**
 * Get current human proof result.
 */
EdnaSDK.prototype.getProof = function() {
  var proof = this._engine.analyze();
  var integrity = this._chain.getIntegrity();
  return {
    confidence: proof.confidence,
    classification: proof.classification,
    signals: proof.signals,
    events: proof.events,
    elapsed: proof.elapsed,
    signalCount: proof.signalCount,
    chainLength: integrity.totalBlocks,
    chainValid: integrity.valid,
    proofHash: this._lastProofHash,
    authenticated: this.isAuthenticated()
  };
};

/**
 * Register callback when user is verified as human.
 */
EdnaSDK.prototype.onHuman = function(cb) { this._onHuman = cb; return this; };

/**
 * Register callback when bot is detected.
 */
EdnaSDK.prototype.onBot = function(cb) { this._onBot = cb; return this; };

/**
 * Verify the current chain against the OpenOS API.
 */
EdnaSDK.prototype.verify = async function() {
  var integrity = this._chain.getIntegrity();
  var proof = this._engine.analyze();
  var proofHash = this._lastProofHash || "0x0";

  var body = {
    chainHash: integrity.valid && this._chain.blocks.length > 0 ? this._chain.blocks[this._chain.blocks.length - 1].hash : null,
    identityHash: proofHash,
    chainLength: integrity.totalBlocks,
    confidence: proof.confidence,
    classification: proof.classification,
    chainValid: integrity.valid
  };

  try {
    var res = await fetch(this._apiBase + "/functions/v1/verify-chain", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this._apiKey || "",
        "apikey": this._getAnonKey()
      },
      body: JSON.stringify(body)
    });
    return await res.json();
  } catch (e) {
    return { valid: false, error: e.message };
  }
};

EdnaSDK.prototype._getAnonKey = function() {
  return "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZieHphY3NzbHJybWl2ZHpqY3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU2NDMzNDIsImV4cCI6MjA5MTIxOTM0Mn0.akMcr6cIoAHbvK38LCkayCLq9V1O3GV9ssyxZwlI37I";
};

/**
 * Clean up all listeners and intervals.
 */
EdnaSDK.prototype.destroy = function() {
  var e = this._engine;
  if (e._observed && e._target) {
    var ks = Object.keys(e._handlers);
    for (var i = 0; i < ks.length; i++) {
      if (ks[i] === "_g") window.removeEventListener("devicemotion", e._handlers._g);
      else e._target.removeEventListener(ks[i], e._handlers[ks[i]]);
    }
    e._observed = false;
  }
  if (this._chainInterval) clearInterval(this._chainInterval);
  if (this._interval) clearInterval(this._interval);
};

/**
 * Show the Human Proof seal badge.
 */
EdnaSDK.prototype.showSeal = function(container, opts) {
  opts = opts || {};
  var sz = opts.size || 48;
  var el = typeof container === "string" ? document.querySelector(container) : container;
  if (!el) return this;
  var self = this;
  function render() {
    var r = self.getProof();
    var sc = Math.round(r.confidence * 100);
    var co = sc >= 99 ? "#4ADE80" : "#D4A843";
    var rd = sz * 0.38, ci = 2 * Math.PI * rd, of2 = ci * (1 - sc / 100);
    var authLabel = r.authenticated ? "Recognized" : "Human Proof";
    el.innerHTML = '<a href="https://openos.space" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:' + sz * 0.2 + 'px;background:rgba(10,10,15,.8);border:1px solid rgba(212,168,67,.15);border-radius:' + (sz / 2 + 20) + 'px;padding:' + sz * 0.12 + 'px ' + sz * 0.3 + 'px ' + sz * 0.12 + 'px ' + sz * 0.15 + 'px;text-decoration:none;font-family:-apple-system,sans-serif"><svg viewBox="0 0 ' + sz + ' ' + sz + '" width="' + sz + '" height="' + sz + '"><circle cx="' + sz / 2 + '" cy="' + sz / 2 + '" r="' + rd + '" fill="none" stroke="rgba(212,168,67,.1)" stroke-width="2"/><circle cx="' + sz / 2 + '" cy="' + sz / 2 + '" r="' + rd + '" fill="none" stroke="' + co + '" stroke-width="2" stroke-linecap="round" stroke-dasharray="' + ci + '" stroke-dashoffset="' + of2 + '" transform="rotate(-90 ' + sz / 2 + ' ' + sz / 2 + ')"/><text x="' + sz / 2 + '" y="' + (sz / 2 + 1) + '" text-anchor="middle" dominant-baseline="middle" style="font-size:' + sz * 0.28 + 'px;fill:' + co + ';font-weight:700">' + sc + '</text></svg><div><div style="font-size:' + sz * 0.2 + 'px;font-weight:600;color:#ccc;letter-spacing:.5px">' + authLabel + '</div><div style="font-size:' + sz * 0.16 + 'px;color:#666">by <span style="color:#D4A843;font-weight:600">OpenOS</span></div></div></a>';
  }
  render();
  this._interval = setInterval(render, 2000);
  return this;
};

EdnaSDK.VERSION = "2.0.0";

return EdnaSDK;
});