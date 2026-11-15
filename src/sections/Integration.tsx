import { useState } from 'react'

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = code
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-ink">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{lang}</span>
        <button
          type="button"
          onClick={copy}
          className="font-mono text-[10px] uppercase tracking-[0.15em] text-azure transition-colors hover:text-onyx"
        >
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-[#DCE4F2]">
        <code>{code}</code>
      </pre>
    </div>
  )
}

const SDK_SCRIPT = `<script src="https://unpkg.com/edna-engine/src/edna.js"></script>
<script>
  var edna = new EDNA();
  edna.observe(document);

  // Read the live human sensoric state at any time:
  var proof = edna.getHumanProof();
  console.log(proof.confidence);      // 0.0 – 1.0
  console.log(proof.classification);  // "human_verified", "uncertain", "likely_bot", "bot"

  // REQUIRED (EPCAL-1.0): display the attribution seal
  edna.showSeal("#seal-container");
</script>

<div id="seal-container"></div>`

const SDK_NPM = `npm install edna-standard

// ---
var EDNA = require("edna-standard");

var edna = new EDNA();
edna.observe(document);

setInterval(function () {
  var proof = edna.getHumanProof();
  if (proof.classification === "human_verified") {
    console.log("Human confirmed:", proof.confidence);
  }
}, 1000);

edna.onBotDetected(function (result) {
  console.warn("Bot detected:", result.classification);
});`

const MCP_CONFIG = `{
  "mcpServers": {
    "edna": {
      "command": "npx",
      "args": ["-y", "edna-mcp-server"],
      "env": {
        "EDNA_LICENSE_KEY": "edna_live_…"
      }
    }
  }
}`

const MCP_TOOLS = `Tools exposed to the model (5):

edna.get_human_proof()     → { confidence, classification, consent }
edna.get_signal_vector()   → 16 statistical humanness scores
edna.get_human_context()   → time-aware human context: tempo trend,
                             per-channel changes, pauses, sensoric
                             measurements — cautious indicators with
                             explicit uncertainty + stated limits
edna.get_verification_info → open verification protocol

Consent-first, enforced twice: edna.exportReading() only works after
edna.setConsent(true, { export: true, mcp: true }), and the server
independently refuses submissions without the consent record.
Raw biometrics never leave the device — the model receives scores,
descriptive measurements and non-personalized hash patterns only.`

const API_SHAPE = `edna.getHumanProof() →
{
  confidence: 0.994,              // 0.0 – 0.999
  classification: "human_verified",
  eventCount: 847,
  elapsed: 62.3,                  // seconds
  signals: {
    timingDistribution: 0.98,
    scrollBehavior: 0.85,
    pathCurvature: 0.91,
    // … up to 17 signals
  },
  signalCount: 12,
  hasGyro: false
}

// Classifications (v1.5.1: "likely_human" is gone — below the verified band
// everything stays uncertain; human_verified requires all five gates,
// including the WebAuthn hardware assertion)
gathering_data → likely_bot → uncertain → human_verified

// Methods
edna.observe(target)        // start recording on a DOM element
edna.getHumanProof()        // current analysis result
edna.showSeal(container)    // required attribution seal
edna.onBotDetected(cb)      // realtime bot callback
edna.compareTo(profileHash) // identity continuity (v2)
edna.destroy()              // remove all listeners`

const PWA_MANIFEST = `{
  "name": "EDNA Engine — Behavioral Biometric Human Sensoric for AI",
  "short_name": "EDNA",
  "display": "standalone",
  "start_url": "./",
  "theme_color": "#F6F8FC",
  "background_color": "#F6F8FC"
}

// This console is itself the EDNA PWA:
// install it from your browser menu ("Install app" /
// "Add to Home Screen") — it keeps working offline.`

const TABS = [
  {
    id: 'mcp',
    label: 'MCP',
    title: 'For AI providers — the model senses the human',
    desc: 'EDNA ships as an MCP server, so AI assistants — from Google AI\u2019s Gemini to Kimi — can query the user\u2019s live human sensoric state as a tool. The AI gains presence, attention and hesitation context: from a responding AI to a perceiving AI.',
    blocks: [
      { code: MCP_CONFIG, lang: 'json · mcp config' },
      { code: MCP_TOOLS, lang: 'tool surface' },
    ],
    note: 'MCP server access is metered production usage — credits or annual license (openos.space).',
  },
  {
    id: 'sdk',
    label: 'SDK',
    title: 'Two lines to integrate',
    desc: 'Drop the engine into any web product. No server, no API keys, no build step required. The engine file is served directly from this site — pinned and hash-verifiable.',
    blocks: [
      { code: SDK_SCRIPT, lang: 'html · script tag' },
      { code: SDK_NPM, lang: 'shell · npm' },
    ],
    note: 'The attribution seal is required by the EPCAL-1.0 license and renders automatically.',
  },
  {
    id: 'api',
    label: 'API',
    title: 'A small, honest API',
    desc: 'Six methods. One result object. Everything typed, deterministic and inspectable — the same API that powers the live console on this page.',
    blocks: [{ code: API_SHAPE, lang: 'javascript · reference' }],
    note: 'Full API documentation lives in the repository README.',
  },
  {
    id: 'pwa',
    label: 'PWA',
    title: 'Installable, offline-capable',
    desc: 'EDNA is delivered as a Progressive Web App: installable on desktop and mobile, offline-capable, zero install friction for evaluations and field demos.',
    blocks: [{ code: PWA_MANIFEST, lang: 'json · manifest' }],
    note: 'Because the engine runs 100% on-device, the entire product works without a network connection.',
  },
]

export default function Integration() {
  const [active, setActive] = useState('mcp')
  const tab = TABS.find((t) => t.id === active)!

  return (
    <section id="integrate" className="border-t border-border">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">Integration</p>
        <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold tracking-tight text-onyx md:text-4xl">
          One engine. Four surfaces.
        </h2>

        <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Integration surfaces">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={active === t.id}
              onClick={() => setActive(t.id)}
              className={`rounded-md border px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.15em] transition-colors ${
                active === t.id
                  ? 'border-azure bg-azure/10 text-azure'
                  : 'border-border text-muted-foreground hover:border-azure/40 hover:text-onyx'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-8">
          <h3 className="font-display text-xl font-bold text-onyx md:text-2xl">{tab.title}</h3>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            {tab.desc}
          </p>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {tab.blocks.map((b) => (
              <CodeBlock key={b.lang} code={b.code} lang={b.lang} />
            ))}
          </div>
          <p className="mt-4 font-mono text-[11px] leading-relaxed text-muted-foreground">{tab.note}</p>
        </div>
      </div>
    </section>
  )
}
