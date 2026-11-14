import { useEffect, useMemo, useState } from 'react'
import { useEdna } from '@/hooks/useEdna'
import { EDNA_MCP_URL, SUPABASE_URL, LICENSE_TIERS } from '@/lib/config'
import { serviceStatus } from '@/lib/ednaApi'

interface LicenseInfo {
  tier: string
  domains: string[]
  issued: string
  expires: string
  daysLeft: number
}

function readLicense(): LicenseInfo | null {
  try {
    const raw = document.querySelector('meta[name="edna-license"]')?.getAttribute('content') || ''
    const payload = raw.replace(/^edl1_/, '').split('.')[0]
    if (!payload) return null
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    const expMs = (json.exp || 0) * 1000
    return {
      tier: String(json.tier || 'unknown'),
      domains: Array.isArray(json.domains) ? json.domains : [],
      issued: new Date((json.iat || 0) * 1000).toLocaleDateString('de-CH'),
      expires: new Date(expMs).toLocaleDateString('de-CH'),
      daysLeft: Math.max(0, Math.round((expMs - Date.now()) / 86400000)),
    }
  } catch { return null }
}

const TIER_NAMES: Record<string, string> = Object.fromEntries(LICENSE_TIERS.map(t => [t.tier, t.name]))

function Row({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className="shrink-0 text-[12px] font-medium text-slate-500">{label}</span>
      <span className={`min-w-0 truncate text-right text-[13px] font-semibold text-slate-900 ${mono ? 'font-mono text-[12px]' : ''}`}>{value}</span>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-4">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{title}</p>
      <div className="divide-y divide-slate-200/60">{children}</div>
    </section>
  )
}

export default function AboutOpenOS({ open, onClose }: { open: boolean; onClose: () => void }) {
  const proof = useEdna(open ? 1000 : 60000)
  const [backend, setBackend] = useState('Checking …')
  const license = useMemo(readLicense, [open])
  const handle = localStorage.getItem('ednaHandle') || '—'
  const sessionId = localStorage.getItem('ednaSessionId') || '—'
  const engineVersion = useMemo(() => { try { return (window as any).EDNA?.VERSION || '—' } catch { return '—' } }, [open])
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true
  const platform = (navigator as any).userAgentData?.platform || navigator.platform || '—'

  useEffect(() => {
    if (!open) return
    setBackend('Checking …')
    serviceStatus().then(r => setBackend(r.status.replaceAll('_', ' '))).catch(() => setBackend('unreachable'))
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Über OpenOS">
      <button aria-label="Schliessen" onClick={onClose} className="absolute inset-0 cursor-default bg-slate-900/45 backdrop-blur-sm" />
      <div className="relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Kopf */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 p-6 pb-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 font-display text-base font-bold text-white">E</span>
            <div className="leading-tight">
              <p className="font-display text-lg font-bold tracking-tight">OpenOS</p>
              <p className="text-[12px] font-medium text-slate-500">EDNA · Human Sensoric for AI</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">Esc</button>
        </div>

        <div className="space-y-4 p-6 pt-5">
          {/* Produkt */}
          <Section title="Produkt">
            <Row label="Engine" value={`EDNA-1 · v${engineVersion}`} mono />
            <Row label="Klassifikation" value={proof?.classification || 'gathering_data'} />
            <Row label="Human-Confidence" value={`${Math.round((proof?.confidence ?? 0) * 100)} %`} />
            <Row label="Signalkanäle" value="16 lokale Sensorkanäle" />
            <Row label="Session" value={sessionId} mono />
            <Row label="Lokale Events" value={proof?.eventCount ?? 0} />
          </Section>

          {/* Lizenz */}
          <Section title="Lizenz (EPCAL-1.0)">
            <Row label="Stufe" value={license ? (TIER_NAMES[license.tier] || license.tier) : 'Evaluation'} />
            <Row label="Domains" value={license?.domains.join(', ') || '—'} mono />
            <Row label="Ausgestellt" value={license?.issued || '—'} />
            <Row label="Gültig bis" value={license ? <>{license.expires} ({license.daysLeft} <span>Tage</span>)</> : '—'} />
          </Section>

          {/* Identität */}
          <Section title="EDNA ID">
            <Row label="Handle" value={handle} mono />
            <Row label="Anmeldeart" value="Passwortlos · Genesis-Chain" />
            <Row label="Datenhoheit" value="Rohdaten verlassen dieses Gerät nie" />
          </Section>

          {/* Backend */}
          <Section title="Backend · OpenOS Cloud (EU)">
            <Row label="Status" value={backend} />
            <Row label="MCP-Endpunkt" value={EDNA_MCP_URL.replace('https://', '')} mono />
            <Row label="Datenbank" value={SUPABASE_URL.replace('https://', '')} mono />
          </Section>

          {/* Gerät */}
          <Section title="Gerät & Laufzeit">
            <Row label="Plattform" value={platform} />
            <Row label="Modus" value={standalone ? 'Installierte App (PWA)' : 'Browser-Tab'} />
            <Row label="Sprache" value={navigator.language} />
            <Row label="Bildschirm" value={`${window.screen.width} × ${window.screen.height}`} mono />
          </Section>

          {/* Rechtliches */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-4 text-[12px] leading-relaxed text-slate-600">
            <p><strong className="text-slate-900">© Sebklaey</strong> — OpenOS &amp; EDNA Engine. Alle Rechte vorbehalten. Lizenziert unter <a className="font-semibold text-blue-700 underline underline-offset-2" href="/EPCAL-1.0.txt" target="_blank" rel="noopener noreferrer">EPCAL-1.0</a>. Kein Open Source; Vervielfältigung der Engine ist lizenzrechtlich und technisch ausgeschlossen.</p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-semibold">
              <a className="text-blue-700 underline underline-offset-2" href="https://openos.space" target="_blank" rel="noopener noreferrer">openos.space</a>
              <a className="text-blue-700 underline underline-offset-2" href="/operations.md" target="_blank" rel="noopener noreferrer">Support &amp; Sicherheit</a>
              <a className="text-blue-700 underline underline-offset-2" href="/developers/login">Login with OpenOS SDK</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
