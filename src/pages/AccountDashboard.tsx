import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { OpenOSCard, OpenOSPage, openosGhostBtn, openosPrimaryBtn } from '@/components/openos/OpenOSCard'
import { DeviceLinkPanel } from './DeviceLink'

const CLIENT_ID = 'ocl_d430bb6ee1f563c5d1f00a67'
const REDIRECT = 'https://openos.space/developers/login'
type Tab = 'genesis' | 'login' | 'account' | 'devices'

export default function AccountDashboard() {
  const [params] = useSearchParams()
  const handle = localStorage.getItem('ednaHandle') || ''
  const signedIn = !!params.get('code') || !!handle
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || (signedIn ? 'account' : 'login'))
  const authUrl = `${window.location.origin}/auth/authorize?client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT)}&scope=profile&state=live`
  const tabs: [Tab, string][] = [['genesis', 'Genesis'], ['login', 'Login'], ['account', 'Account'], ['devices', 'Devices']]

  return (
    <OpenOSPage>
      <OpenOSCard subtitle="EDNA ID account">
        <div className="mt-7 grid grid-cols-4 gap-1 rounded-2xl border border-slate-800 bg-slate-950/60 p-1">
          {tabs.map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-xl py-2 text-xs font-semibold transition ${tab === k ? 'bg-gradient-to-r from-indigo-500/80 to-cyan-500/80 text-white' : 'text-slate-400 hover:text-slate-200'}`}>{l}</button>
          ))}
        </div>

        {tab === 'genesis' && <div className="mt-7">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Create your <span className="bg-gradient-to-r from-indigo-300 to-cyan-300 bg-clip-text text-transparent">EDNA ID</span></h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">Genesis records how you move — about 60 seconds, on your own device. Free. No password, no key.</p>
          <a href={`${authUrl}&mode=genesis`} className={`mt-6 ${openosPrimaryBtn}`}>Start Genesis</a>
        </div>}

        {tab === 'login' && <div className="mt-7">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Sign in to <span className="bg-gradient-to-r from-indigo-300 to-cyan-300 bg-clip-text text-transparent">OpenOS</span></h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">with your EDNA ID. Your handle and your live behavior are the login.</p>
          <a href={authUrl} className={`mt-6 ${openosPrimaryBtn}`}>Log in to OpenOS</a>
        </div>}

        {tab === 'account' && <div className="mt-7">
          {signedIn ? <>
            <p className="text-sm font-semibold text-emerald-300">✓ Identified as Human</p>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">EDNA ID handle</p>
            <p className="mt-2 rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3 font-mono text-cyan-300">{handle || '—'}</p>
            <div className="mt-6 space-y-3">
              <button onClick={() => setTab('devices')} className={openosPrimaryBtn}>Pair device</button>
              <button onClick={() => { localStorage.removeItem('ednaHandle'); location.href = '/account' }} className={openosGhostBtn}>Log out</button>
            </div>
          </> : <>
            <p className="text-sm text-slate-400">You are not signed in on this device.</p>
            <button onClick={() => setTab('login')} className={`mt-6 ${openosPrimaryBtn}`}>Log in</button>
          </>}
        </div>}

        {tab === 'devices' && <div className="mt-5 [&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0">
          {signedIn ? <DeviceLinkPanel embedded /> : <p className="mt-2 text-sm text-slate-400">Log in first to pair a device.</p>}
        </div>}

        <div className="mt-8 border-t border-slate-800 pt-5 text-center text-xs text-slate-500">
          OpenOS SDK · <a href="/developers/login" className="text-cyan-300 underline">Developers</a>
        </div>
      </OpenOSCard>
    </OpenOSPage>
  )
}
