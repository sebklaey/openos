import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { EDNA_MCP_URL } from '@/lib/config'
import { useEdna } from '@/hooks/useEdna'
import { aliasLoginKey, hasLoginKey, linkMessage, loginPublicJwk, mergeMessage, signBytes } from '@/lib/deviceLoginKey'
import { b64u, compareCode, receive, transmit } from '@/lib/audioModem'

// Offline device linking by sound. 1 device = 1 own non-copyable key; all
// linked devices belong to the same EDNA ID. Needs physical proximity and a
// quiet room — no QR code, no network during pairing.
type Role = 'pick' | 'new' | 'trusted'
const PENDING = 'ednaPendingDeviceLink'

async function submitPending() {
  const raw = localStorage.getItem(PENDING)
  if (!raw) return null
  const res = await fetch(`${EDNA_MCP_URL}/device/link`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw })
  const d = await res.json().catch(() => ({}))
  if (res.ok && d.linked) {
    const b = JSON.parse(raw)
    if (b.own_handle) await aliasLoginKey(b.own_handle, b.handle)
    localStorage.removeItem(PENDING); return 'ok'
  }
  if (res.status >= 400 && res.status < 500) { localStorage.removeItem(PENDING); throw new Error(d.error || 'Link rejected.') }
  return null
}

export function DeviceLinkPanel({ embedded = false }: { embedded?: boolean }) {
  const [role, setRole] = useState<Role>('pick')
  const [handle, setHandle] = useState(() => localStorage.getItem('ednaHandle') || '')
  const [ownHandle, setOwnHandle] = useState('')
  const [step, setStep] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [quiet, setQuiet] = useState(false)
  const stopRef = useRef<() => void>(() => {})
  const confirmRef = useRef<(ok: boolean) => void>(() => {})
  const [awaitConfirm, setAwaitConfirm] = useState(false)
  const proof = useEdna(1000)
  const proofRef = useRef(proof)
  useEffect(() => { proofRef.current = proof }, [proof])

  useEffect(() => {
    submitPending().then((r) => r && setDone('This device is now linked to your EDNA ID.')).catch((e) => setError(e.message))
    const on = () => submitPending().then((r) => r && setDone('This device is now linked to your EDNA ID.')).catch((e) => setError(e.message))
    window.addEventListener('online', on)
    return () => { window.removeEventListener('online', on); stopRef.current() }
  }, [])

  const reset = () => { stopRef.current(); setStep(''); setCode(''); setAwaitConfirm(false) }

  // NEW device: create own key → send public key by sound → receive endorsement.
  const runNew = async () => {
    const h = handle.trim()
    if (!h) { setError('Enter your EDNA ID handle.'); return }
    if (!quiet) { setError('Please confirm you are at home in a quiet room.'); return }
    setError(''); setDone('')
    const own = ownHandle.trim()
    if (!own) { setError('Enter the EDNA ID of THIS device (do Genesis on it first).'); return }
    if (own.toLowerCase() === h.toLowerCase()) { setError('Each device has its own EDNA ID — enter this device\'s handle, not the main account.'); return }
    try {
      if (await hasLoginKey(h)) { setError('This device is already paired with this account.'); return }
      const jwk = await loginPublicJwk(own)
      if (!jwk?.x || !jwk.y) { setError('This device has no EDNA ID key for "' + own + '". Do Genesis on this device first, then pair.'); return }
      const pub = new Uint8Array([...b64u.dec(jwk.x!), ...b64u.dec(jwk.y!)])
      setCode(await compareCode(pub))
      setStep('Sending this device\'s key by sound… Hold it next to your trusted device.')
      const tx = transmit(pub)
      const rx = await receive((s) => setStep(s))
      stopRef.current = () => { tx.stop(); rx.stop() }
      const reply = await rx.promise
      tx.stop()
      if (reply.length !== 68) throw new Error('Unexpected reply — start again.')
      const sig = reply.slice(0, 64)
      const ts = new DataView(reply.buffer, reply.byteOffset + 64, 4).getUint32(0)
      const msig = await signBytes(own, mergeMessage(own, h, ts))
      if (!msig) throw new Error('This device could not sign the pairing.')
      const body = JSON.stringify({ handle: h, own_handle: own, merge_signature: Array.from(msig).map((b) => b.toString(16).padStart(2, '0')).join(''), x: jwk.x, y: jwk.y, ts, signature: Array.from(sig).map((b) => b.toString(16).padStart(2, '0')).join(''), label: navigator.platform || 'Linked device' })
      localStorage.setItem(PENDING, body)
      setStep('')
      const r = await submitPending().catch((e) => { throw e })
      setDone(r ? 'Both EDNA IDs are now joined in one account. Log in on this device with either handle.' : 'Paired offline. The link is saved as soon as this device is online.')
    } catch (e: any) { setStep(''); setError(e?.message || 'Pairing failed.') }
  }

  // TRUSTED device: receive new key → user compares code → human check → sign → send by sound.
  const runTrusted = async () => {
    const h = handle.trim()
    if (!h) { setError('Enter your EDNA ID handle.'); return }
    if (!quiet) { setError('Please confirm you are at home in a quiet room.'); return }
    setError(''); setDone('')
    try {
      if (!(await hasLoginKey(h))) { setError('This device has no key for this EDNA ID. Use the device where you did Genesis (or one already linked).'); return }
      setStep('Listening… Start "Add this new device" on the other device.')
      const rx = await receive((s) => setStep(s))
      stopRef.current = rx.stop
      const pub = await rx.promise
      if (pub.length !== 64) throw new Error('Unexpected signal — start again.')
      setCode(await compareCode(pub))
      setStep('')
      setAwaitConfirm(true)
      const ok = await new Promise<boolean>((r) => { confirmRef.current = r })
      setAwaitConfirm(false)
      if (!ok) { setCode(''); setError('Pairing cancelled — the codes did not match.'); return }
      setStep('Move the mouse / touch the screen until you are verified as human…')
      const t0 = Date.now()
      while (proofRef.current?.classification !== 'human_verified' && Date.now() - t0 < 60000) await new Promise((r) => setTimeout(r, 250))
      if (proofRef.current?.classification !== 'human_verified') throw new Error('No live human detected — try again.')
      const ts = Math.floor(Date.now() / 1000)
      const sig = await signBytes(h, linkMessage(h, b64u.enc(pub.slice(0, 32)), b64u.enc(pub.slice(32)), ts))
      if (!sig || sig.length !== 64) throw new Error('This device could not sign.')
      const reply = new Uint8Array(68); reply.set(sig); new DataView(reply.buffer).setUint32(64, ts)
      setStep('Sending approval by sound… keep the devices together.')
      const tx = transmit(reply)
      stopRef.current = tx.stop
      await new Promise((r) => setTimeout(r, (tx.seconds + 1.2) * 3000))
      tx.stop(); setStep('')
      setDone('Approval sent. The new device should now show "linked".')
    } catch (e: any) { setStep(''); setError(e?.message || 'Pairing failed.') }
  }

  const btn = 'w-full rounded-xl bg-cyan-500/90 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-40'
  return (
      <div className="mx-auto max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-7 text-slate-200">
        <h1 className="text-xl font-semibold">Link another device</h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">1 device = 1 user = 1 EDNA ID. Pairing joins the two EDNA IDs into one account. Each device keeps its own key that can never be copied. The devices pair <b>offline by sound</b> and only work when they are right next to each other. Do this <b>at home, in a quiet room</b> — never in public.</p>

        <label className="mt-6 block text-xs text-slate-400">{role === 'new' ? 'Main account EDNA ID (on the trusted device)' : 'EDNA ID handle'}
          <input value={handle} onChange={(e) => setHandle(e.target.value)} disabled={!!step} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
        </label>
        {role === 'new' && (
          <label className="mt-3 block text-xs text-slate-400">This device's own EDNA ID (from Genesis on this device)
            <input value={ownHandle} onChange={(e) => setOwnHandle(e.target.value)} disabled={!!step} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          </label>
        )}
        <label className="mt-3 flex items-start gap-2 text-xs text-slate-400">
          <input type="checkbox" checked={quiet} onChange={(e) => setQuiet(e.target.checked)} className="mt-0.5" />
          I am at home, alone, in a quiet room, and both devices are mine.
        </label>

        {role === 'pick' && (
          <div className="mt-6 space-y-3">
            <button className={btn} onClick={() => { setRole('trusted'); setError('') }}>This is my trusted device (already has my EDNA ID)</button>
            <button className="w-full rounded-xl border border-slate-700 px-4 py-3 text-sm hover:bg-slate-800" onClick={() => { setRole('new'); setError('') }}>Add this new device</button>
          </div>
        )}

        {role !== 'pick' && (
          <div className="mt-6 space-y-3">
            <p className="text-xs text-slate-400">{role === 'trusted' ? 'Trusted device: it listens, you compare the code, then it approves.' : 'New device: it sends its key by sound and waits for the approval.'} Turn the volume up and allow the microphone.</p>
            {!step && !awaitConfirm && !done && <button className={btn} onClick={role === 'trusted' ? runTrusted : runNew}>Start pairing</button>}
            {step && <p className="rounded-lg border border-cyan-900 bg-cyan-950/40 p-3 text-xs text-cyan-200">{step}</p>}
            {code && <div className="text-center"><p className="text-[11px] text-slate-500">Comparison code — must be identical on both devices</p><p className="mt-1 font-mono text-3xl tracking-[0.3em] text-cyan-300">{code}</p></div>}
            {awaitConfirm && (
              <div className="flex gap-2">
                <button className={btn} onClick={() => confirmRef.current(true)}>Codes match</button>
                <button className="w-full rounded-xl border border-rose-800 px-4 py-3 text-sm text-rose-300" onClick={() => confirmRef.current(false)}>Different</button>
              </div>
            )}
            {(step || done) && <button className="w-full text-xs text-slate-500 underline" onClick={() => { reset(); setDone(''); setRole('pick') }}>{done ? 'Back' : 'Cancel'}</button>}
          </div>
        )}
        {error && <p className="mt-4 text-xs text-rose-300">{error}</p>}
        {done && <p className="mt-4 text-sm text-emerald-300">{done}</p>}
        {!embedded && <p className="mt-8 text-center text-[11px] text-slate-600"><Link to="/developers/login" className="underline">Back to login</Link></p>}
      </div>
  )
}

export default function DeviceLink() {
  return <main className="min-h-screen bg-slate-950 px-4 py-10"><DeviceLinkPanel /></main>
}
