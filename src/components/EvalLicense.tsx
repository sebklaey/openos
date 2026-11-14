import { useState } from 'react'

const MCP_BASE = (typeof window !== 'undefined' ? window.location.origin : 'https://openos.space') + '/v1'

const Code = ({ title, children }: { title: string; children: string }) => (
  <div className="overflow-hidden rounded-2xl border border-slate-200">
    <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{title}</div>
    <pre className="overflow-x-auto bg-[#0b0e17] p-4 text-[12.5px] leading-relaxed text-slate-200"><code>{children}</code></pre>
  </div>
)

/** Self-service 30-day evaluation license (CNSA 2.0, ECDSA P-384, server-signed). */
export default function EvalLicense() {
  const [domain, setDomain] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ token: string; embed: string; expires_at: string } | null>(null)
  const [error, setError] = useState('')

  const mint = async () => {
    const d = domain.trim().toLowerCase()
    if (!d) { setError('Enter the domain the engine should run on.'); return }
    setBusy(true); setError(''); setResult(null)
    try {
      const res = await fetch(`${MCP_BASE}/login/eval_license`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: d }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'License issuance failed.')
      setResult(data)
    } catch (e: any) {
      setError(e?.message || 'License issuance failed. Try again.')
    } finally { setBusy(false) }
  }

  return (
    <div className="mt-5 rounded-3xl border border-slate-200 bg-slate-50 p-4 sm:p-6">
      {result ? (
        <div>
          <p className="text-sm font-semibold text-emerald-600">✓ Evaluation license issued (valid until {new Date(result.expires_at).toLocaleDateString()})</p>
          <Code title="html · embed this">{result.embed}</Code>
          <p className="mt-3 text-xs text-slate-500">Locked to your domain. The token verifies fully offline against the public key embedded in the engine build.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={domain}
            onChange={(e) => setDomain(e.target.value.slice(0, 100))}
            onKeyDown={(e) => { if (e.key === 'Enter' && !busy) mint() }}
            placeholder="app.yourdomain.com"
            className="min-w-0 flex-1 rounded-2xl border border-slate-300 bg-white px-4 py-3 font-mono text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
          />
          <button
            onClick={mint}
            disabled={busy || !domain.trim()}
            className="rounded-2xl bg-[#0b0e17] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-px disabled:opacity-40"
          >
            {busy ? 'Signing…' : 'Get 30-day token'}
          </button>
        </div>
      )}
      {error && <p className="mt-2.5 text-[13px] leading-snug text-rose-600">{error}</p>}
    </div>
  )
}
