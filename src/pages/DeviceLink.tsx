import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { EDNA_MCP_URL } from '@/lib/config'
import { hasLoginKey, signBytes } from '@/lib/deviceLoginKey'
import { receive, transmit } from '@/lib/audioModem'

// One-button pairing by sound: both devices are logged in with their own
// EDNA ID, both press "Pair device", the two accounts become one.
type Dev = { handle: string; label: string; since?: string; main: boolean }
const hexOf = (b: Uint8Array) => Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('')
const post = async (path: string, body: unknown) => {
  const r = await fetch(`${EDNA_MCP_URL}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'Request failed.')
  return d
}

export function DeviceLinkPanel({ embedded = false }: { embedded?: boolean }) {
  const handle = (localStorage.getItem('ednaHandle') || '').trim()
  const [devices, setDevices] = useState<Dev[]>([])
  const [peerHeard, setPeerHeard] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const stopRef = useRef<() => void>(() => {})

  const loadDevices = useCallback(async () => {
    if (!handle) return []
    const ts = Math.floor(Date.now() / 1000)
    const sig = await signBytes(handle, `openos-devices|${handle.toLowerCase()}|${ts}`)
    if (!sig) return []
    const d = await post('/device/list', { handle, ts, signature: hexOf(sig) }).catch(() => ({ devices: [] }))
    setDevices(d.devices || [])
    if (d.pending?.[0]) setPeerHeard(String(d.pending[0]))
    return (d.devices || []) as Dev[]
  }, [handle])

  useEffect(() => { loadDevices(); const iv = setInterval(loadDevices, 5000); return () => { clearInterval(iv); stopRef.current() } }, [loadDevices])

  const pair = async () => {
    setError(''); setDone('')
    if (!handle || !(await hasLoginKey(handle))) { setError('Please log in on this device with its own EDNA ID first.'); return }
    try {
      const before = devices.length
      const ts = Math.floor(Date.now() / 1000)
      const sig = await signBytes(handle, `openos-pair|${handle.toLowerCase()}|${ts}`)
      if (!sig) throw new Error('This device could not sign.')
      const hb = new TextEncoder().encode(handle.toLowerCase())
      const payload = new Uint8Array(68 + hb.length)
      payload.set(sig); new DataView(payload.buffer).setUint32(64, ts); payload.set(hb, 68)
      setBusy('Pairing… keep both devices next to each other (volume up, microphone allowed).')
      // Strict half-duplex: play our frame once, then stay silent and LISTEN for
      // a random window (longer than one frame), so each device hears the other.
      let stopped = false, stopCur = () => {}
      stopRef.current = () => { stopped = true; stopCur() }
      const deadline = Date.now() + 240000
      let submitted = false, heard = false
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
      while (!stopped && Date.now() < deadline) {
        // TALK once
        const tx = transmit(payload, () => 9999)
        stopCur = tx.stop
        await wait((tx.seconds + 0.3) * 1000)
        tx.stop()
        if (stopped) break
        let receiving = false
        // LISTEN (random 16–28 s; extended while a frame is being received)
        const rx = await receive((st) => { if (st.startsWith('Signal')) { receiving = true; setBusy('Signal from the other device — receiving…') } })
        stopCur = rx.stop
        const until = Date.now() + 16000 + Math.random() * 12000
        const got = await Promise.race([rx.promise, (async () => {
          while (!stopped && (Date.now() < until || (receiving && Date.now() < until + 20000))) await wait(250)
          return null
        })()])
        rx.stop()
        if (got && got.length > 68) {
          const peer = new TextDecoder().decode(got.slice(68))
          if (peer && peer !== handle.toLowerCase() && !heard) {
            heard = true
            setPeerHeard(peer)
            const peerTs = new DataView(got.buffer, got.byteOffset + 64, 4).getUint32(0)
            const r = await post('/device/pair', { handle, ts, signature: hexOf(sig), peer_handle: peer, peer_ts: peerTs, peer_signature: hexOf(got.slice(0, 64)), label: navigator.platform || 'Device' })
            submitted = true
            if (r.paired) break
          }
        }
        setBusy(heard ? 'Heard the other device ✓ — sending this device so it hears us too…' : 'Pairing… keep both devices next to each other (volume up, microphone allowed).')
        if (!submitted) {
          const c = await post('/device/pair/confirm', { handle, ts, signature: hexOf(sig), label: navigator.platform || 'Device' }).catch(() => null)
          if (c?.paired) { submitted = true; break }
        }
        if (submitted) { const list = await loadDevices(); if (list.length > before) break }
      }
      stopRef.current(); setBusy('')
      const list = await loadDevices()
      if (list.length > before || submitted) setDone('Devices paired — both EDNA IDs are now one account.')
      else if (!stopped) setError('No other device heard — press Pair device on both devices again.')
    } catch (e: any) { stopRef.current(); setBusy(''); setError(e?.message || 'Pairing failed.') }
  }

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-7 text-slate-200">
      <h1 className="text-xl font-semibold">Pair device</h1>
      <p className="mt-2 text-xs leading-relaxed text-slate-400">Log in on both devices with their own EDNA ID, put them next to each other at home, and press <b>Pair device</b> on both. The two accounts become one.</p>
      {handle && <p className="mt-3 text-xs text-slate-500">This device: <span className="font-mono text-cyan-300">{handle}</span></p>}
      {!busy && <button className="mt-5 w-full rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-3.5 text-sm font-semibold text-white hover:brightness-110" onClick={pair}>Pair device</button>}
      {busy && <>
        <p className="mt-5 rounded-lg border border-cyan-900 bg-cyan-950/40 p-3 text-xs text-cyan-200">{busy}</p>
        <button className="mt-2 w-full text-xs text-slate-500 underline" onClick={() => { stopRef.current(); setBusy('') }}>Cancel</button>
      </>}
      {error && <p className="mt-4 text-xs text-rose-300">{error}</p>}
      {done && <p className="mt-4 text-sm text-emerald-300">{done}</p>}
      <div className="mt-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Connected devices</p>
        {(() => {
          const list = [...devices]
          if (handle && !list.some((d) => d.handle.toLowerCase() === handle.toLowerCase())) list.unshift({ handle, label: 'This device', since: '', main: false } as Dev)
          if (peerHeard && !list.some((d) => d.handle.toLowerCase() === peerHeard)) list.push({ handle: peerHeard, label: busy ? 'Pairing…' : 'Heard', since: '', main: false } as Dev)
          return list
        })().length === 0 ? <p className="mt-2 text-xs text-slate-500">Only this device.</p> : (
          <ul className="mt-2 space-y-2">
            {(() => {
              const list = [...devices]
              if (handle && !list.some((d) => d.handle.toLowerCase() === handle.toLowerCase())) list.unshift({ handle, label: 'This device', since: '', main: false } as Dev)
              if (peerHeard && !list.some((d) => d.handle.toLowerCase() === peerHeard)) list.push({ handle: peerHeard, label: busy ? 'Pairing…' : 'Heard', since: '', main: false } as Dev)
              return list
            })().map((d, i) => (
              <li key={i} className="flex items-center justify-between rounded-lg border border-slate-800 px-3 py-2 text-xs">
                <span><span className="font-mono text-cyan-300">{d.handle || '—'}</span> <span className="text-slate-500">· {d.label}</span></span>
                <span className="text-slate-500">{d.handle.toLowerCase() === handle.toLowerCase() ? 'this device' : d.since ? new Date(d.since).toLocaleDateString() : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!embedded && <p className="mt-8 text-center text-[11px] text-slate-600"><Link to="/developers/login" className="underline">Back to login</Link></p>}
    </div>
  )
}

export default function DeviceLink() {
  return <main className="min-h-screen bg-slate-950 px-4 py-10"><DeviceLinkPanel /></main>
}
