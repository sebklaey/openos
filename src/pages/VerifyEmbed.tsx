/**
 * VerifyEmbed — Standalone client-side Human Identity Verification PWA
 *
 * Designed to be embedded as iframe by ANY platform.
 * - 100% client-side (no server calls, no scaling needed)
 * - EDNA behavioral recognition + Smart Wallet EIP-712 signature
 * - Returns signed proof via postMessage to parent window
 *
 * Embed:
 *   <iframe src="https://openos.space/verify?origin=https://yourapp.com"></iframe>
 *
 * Or use the embed SDK:
 *   <script src="https://openos.space/verify-embed.js"></script>
 *   <script>
 *     OpenOSVerify.mount('#verify', { onVerified: (proof) => {...} });
 *   </script>
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useEffect, useRef, useState } from "react";
import { ethers } from "ethers";

type Phase = "observing" | "ready-to-sign" | "signing" | "verified" | "failed";

const IDENTITY_KEYS = [
  "timingDistribution","timingEntropy","autocorrelation","naturalDrift",
  "pathCurvature","speedVariation","scrollBehavior","clickDuration",
  "readingPauses","interactionMap","corrections","typingBursts","eventRate",
];

const HUMAN_THRESHOLD = 0.85;
const MIN_ELAPSED_MS = 8000;
const MIN_EVENTS = 30;

// ── EDNA engine (inline minimal, identical math to public/edna-sdk.js) ──
function makeEngine() {
  const s: any = {
    iv: [], ma: [], ms: [], si: [], sv: [], td: [], tx: [], ty: [],
    sp: [], dk: 0, tk: 0, bl: [], cb: 0, bt: null as any,
    sdc: 0, lsd: null as any, le: null as any, lmx: null as any, lmy: null as any, lmt: null as any,
    mc: 0, sc: 0, t0: Date.now(), tst: null as any, lsx: null as any, lsy: null as any, sa: false, st: null as any,
  };
  const onMove = (e: MouseEvent | TouchEvent) => {
    const n = Date.now();
    const t = (e as TouchEvent).touches?.[0] || (e as MouseEvent);
    const x = (t as any).clientX ?? 0;
    const y = (t as any).clientY ?? 0;
    if (s.lmx !== null && s.lmt !== null) {
      const dx = x - s.lmx, dy = y - s.lmy, dt = n - s.lmt;
      if (dt > 0 && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        s.ms.push(Math.sqrt(dx*dx + dy*dy)/dt);
        s.ma.push(Math.atan2(dy, dx));
        s.mc++;
      }
    }
    s.lmx = x; s.lmy = y; s.lmt = n;
  };
  const onKey = (e: KeyboardEvent) => {
    const n = Date.now();
    if (s.le) s.iv.push(n - s.le);
    s.le = n; s.tk++;
    if (e.key === "Backspace" || e.key === "Delete") s.dk++;
    s.cb++;
    clearTimeout(s.bt);
    s.bt = setTimeout(() => { if (s.cb > 0) { s.bl.push(s.cb); s.cb = 0; } }, 500);
  };
  const onScroll = (e: WheelEvent) => {
    const n = Date.now(), d = e.deltaY > 0 ? 1 : -1;
    if (s.lsd !== null && d !== s.lsd) s.sdc++;
    s.lsd = d; s.sv.push(Math.abs(e.deltaY));
    if (s.lsx) s.si.push(n - s.lsx);
    s.lsx = n; s.sc++;
    if (s.le) s.iv.push(n - s.le);
    s.le = n;
  };
  const onClick = () => {
    s.tst = Date.now();
    setTimeout(() => { if (s.tst) { s.td.push(Date.now() - s.tst); s.tst = null; } }, 50);
  };
  window.addEventListener("mousemove", onMove);
  window.addEventListener("touchmove", onMove);
  window.addEventListener("keydown", onKey);
  window.addEventListener("wheel", onScroll, { passive: true });
  window.addEventListener("click", onClick);

  const mean = (a: number[]) => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0;
  const std = (a: number[]) => { if (a.length<2) return 0; const m=mean(a); return Math.sqrt(a.reduce((x,y)=>x+(y-m)*(y-m),0)/(a.length-1)); };
  const cv = (a: number[]) => { const m = mean(a); return m ? std(a)/m : 0; };
  const entropy = (a: number[]) => {
    if (a.length < 8) return 0.5;
    const s2 = a.filter(v=>v>0).sort((x,y)=>x-y);
    if (s2.length < 8) return 0.5;
    const bins = 10, bd: number[] = [];
    for (let i=1;i<bins;i++) bd.push(s2[Math.floor(i*s2.length/bins)]);
    const c = new Array(bins).fill(0);
    for (const v of s2) { let b = 0; for (let j=0;j<bd.length;j++) if (v>bd[j]) b=j+1; c[Math.min(b,bins-1)]++; }
    let H = 0;
    for (const v of c) if (v>0) { const p=v/s2.length; H -= p*Math.log(p)/Math.LN2; }
    return H/(Math.log(bins)/Math.LN2);
  };
  const acorr = (a: number[]) => {
    if (a.length < 8) return 0;
    const m = mean(a); let n=0, d=0;
    for (let i=0;i<a.length-1;i++) { n+=(a[i]-m)*(a[i+1]-m); d+=(a[i]-m)*(a[i]-m); }
    d += (a[a.length-1]-m)*(a[a.length-1]-m);
    return d ? n/d : 0;
  };

  function signals() {
    const r: any = {};
    const iv = s.iv, el = (Date.now()-s.t0)/1000, tot = iv.length + s.sc + s.mc;
    if (iv.length >= 10) {
      const p = iv.filter((v: number)=>v>0);
      if (p.length >= 8) {
        const rc = cv(p);
        r.timingDistribution = rc>0.25 ? Math.min(1, 0.65+rc*0.35) : rc<0.06 ? 0.1 : 0.45;
      }
      const e = entropy(iv);
      r.timingEntropy = e>=0.6 ? Math.min(1,0.6+e*0.4) : e<0.3 ? 0.15 : 0.4;
      const ac = acorr(iv);
      r.autocorrelation = ac>0.02 && ac<0.7 ? 0.6+ac*0.55 : Math.abs(ac)<0.01 ? 0.35 : 0.4;
      if (iv.length >= 20) {
        const rc2 = iv.slice(-200), t = Math.floor(rc2.length/3), o = mean(rc2);
        if (o) {
          const d = Math.abs(mean(rc2.slice(0,t)) - mean(rc2.slice(-t)))/o;
          r.naturalDrift = d>0.015 && d<0.7 ? Math.min(1,0.6+d*0.7) : 0.35;
        }
      }
    }
    if (s.ma.length>=10) { const df=[]; for (let k=1;k<s.ma.length;k++) df.push(Math.abs(s.ma[k]-s.ma[k-1])); const c2=cv(df); r.pathCurvature = c2>0.2&&c2<3.5 ? Math.min(1,0.55+c2*0.22) : 0.3; }
    if (s.ms.length>=10) { const c3=cv(s.ms); let s2=0.5; if (c3>0.35) s2+=0.3; if (c3>0.7) s2+=0.15; if (c3<0.1) s2-=0.35; r.speedVariation = Math.max(0.05, Math.min(1,s2)); }
    if (s.si.length>=5) { const c4=cv(s.si), c5=cv(s.sv); let s3=0.5; if (c4>0.2) s3+=0.2; if (c5>0.2) s3+=0.2; if (s.sdc>0) s3+=0.1; r.scrollBehavior = Math.max(0.05, Math.min(1,s3)); }
    if (s.td.length>=6) { const c8=cv(s.td); r.clickDuration = c8>0.3 ? Math.min(1,0.6+c8*0.3) : 0.45; }
    if (s.tk>=15) { const ra=s.dk/s.tk; r.corrections = ra>0.01&&ra<0.5 ? Math.min(1,0.7+ra*0.6) : 0.4; }
    if (s.bl.length>=3) { const c11=cv(s.bl); r.typingBursts = c11>0.12 ? Math.min(1,0.55+c11*0.5) : 0.35; }
    if (el>2 && tot>15) { const ra2=tot/el; r.eventRate = ra2>0.2 && ra2<60 ? 0.8 : 0.4; }
    return r;
  }

  function analyze() {
    const sig = signals();
    const keys = Object.keys(sig);
    const el = (Date.now()-s.t0)/1000;
    const tot = s.iv.length + s.sc + s.mc;
    if (!keys.length) return { confidence: 0, signals: sig, events: tot, elapsed: el };
    let wS=0, wT=0, bots=0, strong=0;
    const W: any = { timingDistribution:2.5,timingEntropy:1.5,autocorrelation:2,naturalDrift:1.5,pathCurvature:2,speedVariation:2,scrollBehavior:2.5,clickDuration:2,readingPauses:2.5,interactionMap:2,corrections:1.5,typingBursts:1,eventRate:1.5 };
    for (const k of keys) { const v=sig[k], w=W[k]||1; wS+=Math.max(0.3,v)*w; wT+=w; if (v<0.15) bots++; if (v>0.6) strong++; }
    let raw = wS/wT;
    if (bots>=3) raw*=0.4; else if (bots>=2) raw*=0.6;
    const sr = strong/keys.length;
    if (bots===0 && keys.length>=6 && sr>=0.5) raw = raw*0.4 + 0.99*0.6;
    raw *= Math.min(1, (keys.length-0.5)/5);
    const tf = Math.min(1, el/15);
    raw = raw*0.55 + raw*tf*0.45;
    return { confidence: Math.max(0, Math.min(0.999, raw)), signals: sig, events: tot, elapsed: el };
  }

  function destroy() {
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("touchmove", onMove);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("wheel", onScroll);
    window.removeEventListener("click", onClick);
  }

  return { analyze, destroy };
}

// ── Identity hash (deterministic from behavioral vector) ──
async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return "0x" + Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,"0")).join("");
}

function getWeightedVector(sig: any): number[] {
  const W: any = { timingDistribution:3,timingEntropy:3,autocorrelation:2.5,naturalDrift:2.5,corrections:2.5,typingBursts:2.5,eventRate:2,speedVariation:2,scrollBehavior:1.5,readingPauses:1.5,pathCurvature:1,clickDuration:1,interactionMap:0.8 };
  return IDENTITY_KEYS.map(k => (typeof sig[k] === "number" ? sig[k] : 0) * (W[k]||1));
}

// ── Smart wallet derived from identity hash (Base L2, deterministic) ──
function deriveWallet(identityHash: string) {
  const pk = ethers.utils.keccak256(
    ethers.utils.solidityPack(
      ["string","bytes32"],
      ["openos-smart-wallet-v1", ethers.utils.id(identityHash)]
    )
  );
  return new ethers.Wallet(pk);
}

const EIP712_DOMAIN = {
  name: "OpenOS Human Identity",
  version: "1",
  chainId: 8453,
};

const EIP712_TYPES = {
  HumanProof: [
    { name: "subject", type: "address" },
    { name: "identityHash", type: "bytes32" },
    { name: "confidence", type: "uint256" },
    { name: "timestamp", type: "uint256" },
    { name: "nonce", type: "bytes32" },
    { name: "origin", type: "string" },
  ],
};

export default function VerifyEmbed() {
  const [phase, setPhase] = useState<Phase>("observing");
  const [confidence, setConfidence] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [events, setEvents] = useState(0);
  const [proof, setProof] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const engineRef = useRef<ReturnType<typeof makeEngine> | null>(null);

  // origin from query params (parent platform identifier)
  const origin = (() => {
    try { return new URLSearchParams(window.location.search).get("origin") || document.referrer || "unknown"; }
    catch { return "unknown"; }
  })();

  // ── Observe ──
  useEffect(() => {
    engineRef.current = makeEngine();
    const tick = setInterval(() => {
      const r = engineRef.current!.analyze();
      setConfidence(r.confidence);
      setElapsed(r.elapsed);
      setEvents(r.events);
      if (
        r.confidence >= HUMAN_THRESHOLD &&
        r.elapsed * 1000 >= MIN_ELAPSED_MS &&
        r.events >= MIN_EVENTS &&
        phase === "observing"
      ) {
        setPhase("ready-to-sign");
      }
    }, 250);
    return () => {
      clearInterval(tick);
      engineRef.current?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sign + emit proof ──
  const handleVerify = async () => {
    try {
      setPhase("signing");
      const r = engineRef.current!.analyze();
      const vec = getWeightedVector(r.signals);
      const identityHash = await sha256Hex(JSON.stringify(vec.map(v => Math.round(v*1000))));
      const wallet = deriveWallet(identityHash);
      const nonce = "0x" + Array.from(crypto.getRandomValues(new Uint8Array(32)))
        .map(b=>b.toString(16).padStart(2,"0")).join("");
      const timestamp = Math.floor(Date.now()/1000);
      const confidenceInt = Math.floor(r.confidence * 1_000_000);

      const message = {
        subject: wallet.address,
        identityHash,
        confidence: confidenceInt,
        timestamp,
        nonce,
        origin,
      };

      const signature = await wallet._signTypedData(EIP712_DOMAIN, EIP712_TYPES, message);

      const fullProof = {
        version: "openos-verify/1",
        ...message,
        signature,
        domain: EIP712_DOMAIN,
        types: EIP712_TYPES,
        // Anyone can verify offline:
        //   ethers.utils.verifyTypedData(domain, types, message, signature) === subject
      };

      setProof(fullProof);
      setPhase("verified");

      // Emit to parent window via postMessage
      try {
        window.parent.postMessage(
          { type: "openos-verify:verified", proof: fullProof },
          "*"
        );
      } catch {}
    } catch (e: any) {
      setError(e?.message || "Signing failed");
      setPhase("failed");
    }
  };

  const pct = Math.round(confidence * 100);
  const progress = Math.min(100, Math.max(
    (elapsed * 1000 / MIN_ELAPSED_MS) * 100,
    (events / MIN_EVENTS) * 100,
    pct
  ));

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <span className="text-primary text-xl">◉</span>
          </div>
          <div>
            <h1 className="font-orbitron text-lg font-bold text-foreground">Human Verify</h1>
            <p className="text-[10px] font-mono text-muted-foreground tracking-widest uppercase">
              OpenOS · client-side · zero-server
            </p>
          </div>
        </div>

        {/* Status */}
        {phase === "observing" && (
          <>
            <p className="text-sm text-foreground mb-4">
              Move your mouse, scroll, or type naturally for a few seconds.
            </p>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-[10px] font-mono text-muted-foreground mb-1">
                  <span>HUMANITY</span>
                  <span>{pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-[10px] font-mono">
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="text-muted-foreground">EVENTS</div>
                  <div className="text-foreground text-base font-bold">{events}/{MIN_EVENTS}</div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="text-muted-foreground">TIME</div>
                  <div className="text-foreground text-base font-bold">{elapsed.toFixed(1)}s</div>
                </div>
              </div>
            </div>
          </>
        )}

        {phase === "ready-to-sign" && (
          <>
            <div className="text-center py-4">
              <div className="text-5xl mb-3">✓</div>
              <p className="text-foreground font-bold mb-1">Human detected</p>
              <p className="text-xs text-muted-foreground mb-5">
                Confidence {pct}% · {events} events · {elapsed.toFixed(1)}s
              </p>
              <button
                onClick={handleVerify}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90 transition"
              >
                Sign Proof & Verify
              </button>
              <p className="text-[10px] text-muted-foreground mt-3 font-mono">
                Signs locally with EIP-712 · 0 gas · 0 server
              </p>
            </div>
          </>
        )}

        {phase === "signing" && (
          <div className="text-center py-8">
            <div className="animate-pulse text-3xl mb-3">⟳</div>
            <p className="text-sm text-muted-foreground">Signing proof…</p>
          </div>
        )}

        {phase === "verified" && proof && (
          <div className="space-y-4">
            <div className="text-center">
              <div className="text-5xl mb-2">🛡️</div>
              <p className="font-bold text-foreground">Verified Human</p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1">
                Confidence {pct}% · Signed
              </p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3 space-y-2 text-[10px] font-mono break-all">
              <div>
                <div className="text-muted-foreground">SUBJECT</div>
                <div className="text-foreground">{proof.subject}</div>
              </div>
              <div>
                <div className="text-muted-foreground">IDENTITY HASH</div>
                <div className="text-foreground">{proof.identityHash.slice(0, 34)}…</div>
              </div>
              <div>
                <div className="text-muted-foreground">SIGNATURE</div>
                <div className="text-foreground">{proof.signature.slice(0, 34)}…</div>
              </div>
            </div>
            <button
              onClick={() => navigator.clipboard?.writeText(JSON.stringify(proof, null, 2))}
              className="w-full py-2 rounded-lg border border-border text-xs text-foreground hover:bg-muted/40 transition"
            >
              Copy Full Proof JSON
            </button>
            <p className="text-[10px] text-muted-foreground text-center font-mono">
              Proof sent to parent via postMessage
            </p>
          </div>
        )}

        {phase === "failed" && (
          <div className="text-center py-6">
            <div className="text-4xl mb-2">⚠</div>
            <p className="text-sm text-foreground">Verification failed</p>
            <p className="text-[10px] text-muted-foreground mt-1">{error}</p>
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-border text-center">
          <p className="text-[9px] font-mono text-muted-foreground tracking-widest uppercase">
            openos.space · BSL-1.1
          </p>
        </div>
      </div>
    </div>
  );
}
