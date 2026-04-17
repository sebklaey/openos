/**
 * RfcShell — Shared RFC/Paper styling for all OpenOS pages.
 * Matches the look of the / landing page (HumanProofHome).
 * Inject once via <RfcShell /> at the top of PageLayout.
 */
export default function RfcShell() {
  return (
    <style>{`
      :root {
        --rfc-paper: hsl(48 25% 92%);
        --rfc-white: hsl(50 25% 96%);
        --rfc-ink: hsl(60 8% 6%);
        --rfc-dim: hsl(50 8% 35%);
        --rfc-rule: hsl(45 12% 76%);
        --rfc-human: hsl(140 50% 32%);
        --rfc-uncertain: hsl(45 55% 35%);
        --rfc-bot: hsl(0 50% 32%);
        --rfc-mono: 'JetBrains Mono', 'Courier Prime', 'Courier New', monospace;
        --rfc-serif: 'Tinos', Georgia, serif;
      }
      .dark {
        --rfc-paper: hsl(40 8% 10%);
        --rfc-white: hsl(40 8% 14%);
        --rfc-ink: hsl(48 20% 92%);
        --rfc-dim: hsl(48 8% 60%);
        --rfc-rule: hsl(40 6% 24%);
      }

      /* Apply RFC paper background + serif text to whole app */
      body, .min-h-screen.bg-background {
        background: var(--rfc-paper) !important;
        color: var(--rfc-ink) !important;
        font-family: var(--rfc-serif) !important;
      }

      /* Subtle noise overlay */
      body::before {
        content: '';
        position: fixed;
        inset: 0;
        z-index: 0;
        opacity: 0.025;
        pointer-events: none;
        background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
        background-size: 128px;
      }

      /* ── Page sections ── */
      .rfc-section { margin-bottom: 36px; position: relative; z-index: 1; }
      .rfc-section-num {
        font-family: var(--rfc-mono);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.15em;
        text-transform: uppercase;
        color: var(--rfc-dim);
        margin-bottom: 6px;
      }
      .rfc-section h1, .rfc-section h2 {
        font-family: var(--rfc-serif);
        font-weight: 700;
        color: var(--rfc-ink);
        margin-bottom: 14px;
        border-bottom: 1px solid var(--rfc-rule);
        padding-bottom: 8px;
      }
      .rfc-section h1 { font-size: 22px; }
      .rfc-section h2 { font-size: 18px; }
      .rfc-section p {
        font-size: 14.5px;
        color: var(--rfc-ink);
        margin-bottom: 12px;
        max-width: 60ch;
        line-height: 1.6;
      }

      /* ── Title block (centered RFC header for content) ── */
      .rfc-title-block { text-align: center; margin-bottom: 32px; position: relative; z-index: 1; }
      .rfc-title-block h1 {
        font-family: var(--rfc-mono);
        font-size: 15px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--rfc-ink);
        margin-bottom: 8px;
      }
      .rfc-title-block .rfc-subtitle {
        font-family: var(--rfc-serif);
        font-style: italic;
        font-size: 13px;
        color: var(--rfc-dim);
      }

      /* ── Header strip (top of unified PageLayout) ── */
      .rfc-page-header {
        background: hsl(var(--rfc-paper) / 0.92) !important;
        backdrop-filter: blur(12px);
        border-bottom: 1px solid var(--rfc-rule) !important;
      }
      .rfc-page-header h1 {
        font-family: var(--rfc-mono) !important;
        font-size: 12px !important;
        letter-spacing: 0.15em !important;
        text-transform: uppercase;
        color: var(--rfc-ink) !important;
        font-weight: 700 !important;
      }

      /* ── Cards / panels — RFC paper look ── */
      .rfc-page [class*="bg-card"],
      .rfc-page .bank-card,
      .rfc-page .bank-card-elevated {
        background: var(--rfc-white) !important;
        border: 1px solid var(--rfc-rule) !important;
        border-radius: 0 !important;
        box-shadow: none !important;
      }
      .rfc-page .rounded-2xl,
      .rfc-page .rounded-xl,
      .rfc-page .rounded-lg { border-radius: 2px !important; }

      /* ── Buttons — RFC mono style ── */
      .rfc-btn {
        font-family: var(--rfc-mono);
        font-size: 11px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        padding: 9px 18px;
        border: 1px solid var(--rfc-ink);
        background: transparent;
        color: var(--rfc-ink);
        cursor: pointer;
        transition: all 0.15s;
        white-space: nowrap;
      }
      .rfc-btn:hover:not(:disabled) { background: var(--rfc-ink); color: var(--rfc-paper); }
      .rfc-btn:disabled { opacity: 0.35; cursor: not-allowed; }
      .rfc-btn.primary { background: var(--rfc-ink); color: var(--rfc-paper); }

      /* ── Inputs ── */
      .rfc-page input[type="text"],
      .rfc-page input[type="email"],
      .rfc-page input[type="password"],
      .rfc-page input[type="number"],
      .rfc-page input[type="search"],
      .rfc-page textarea,
      .rfc-page select {
        font-family: var(--rfc-mono) !important;
        font-size: 13px !important;
        background: var(--rfc-white) !important;
        border: 1px solid var(--rfc-rule) !important;
        border-radius: 0 !important;
        color: var(--rfc-ink) !important;
      }

      /* ── Mono / monospace utilities ── */
      .rfc-page .font-mono,
      .rfc-page code,
      .rfc-page pre { font-family: var(--rfc-mono) !important; }

      /* ── Section heading helper ── */
      .rfc-h-rule {
        font-family: var(--rfc-mono);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.15em;
        text-transform: uppercase;
        color: var(--rfc-dim);
        border-bottom: 1px solid var(--rfc-rule);
        padding-bottom: 6px;
        margin-bottom: 14px;
      }

      /* ── Footer ── */
      footer.glass, footer {
        background: hsl(var(--rfc-paper) / 0.92) !important;
        backdrop-filter: blur(12px);
        border-top: 1px solid var(--rfc-rule) !important;
        font-family: var(--rfc-mono) !important;
        color: var(--rfc-dim) !important;
      }
    `}</style>
  );
}
