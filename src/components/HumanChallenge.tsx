import { useEffect, useRef, useState } from 'react'
import { getEdna } from '@/hooks/useEdna'

type ChType = 'rhythm' | 'hold' | 'move'
type ChState = 'idle' | 'active' | 'passed' | 'failed'

const MAX_CHALLENGES = 3

// Gentle, non-blocking micro-tasks that feed the engine's challenge channel.
// human_verified requires >= 2 passed challenges (trust >= 0.6): this component
// is what makes the top trust label reachable — and what keeps scripted input
// from ever earning it.
export default function HumanChallenge() {
  const [state, setState] = useState<ChState>('idle')
  const [type, setType] = useState<ChType>('rhythm')
  const [result, setResult] = useState<string | null>(null)
  const [ring, setRing] = useState<{ x: number; y: number } | null>(null)
  const ref = useRef({ activeId: null as string | null, completed: 0, stopped: false, nextAt: 0, lastCount: 0, lastChange: 0 })

  useEffect(() => {
    const timer = setInterval(() => {
      const engine = getEdna() as any
      if (!engine || typeof engine.getHumanProof !== 'function') return
      const proof = engine.getHumanProof()
      const s = ref.current

      // Done: verified, or enough challenges played, or nothing to prove.
      if (s.stopped || proof.classification === 'human_verified') { setState('idle'); s.stopped = true; return }
      if (s.completed >= MAX_CHALLENGES) { s.stopped = true; setState('idle'); return }

      // Only offer a challenge while the human is actively interacting —
      // a missed challenge must never punish an idle user.
      if (proof.eventCount !== s.lastCount) { s.lastCount = proof.eventCount; s.lastChange = Date.now() }
      const interacting = s.lastChange > 0 && Date.now() - s.lastChange < 6000
      if (s.activeId === null && proof.eventCount > 25 && interacting && Date.now() >= s.nextAt) {
        const kinds: ChType[] = ['rhythm', 'hold', 'move']
        const kind = kinds[(s.completed + Math.floor(Math.random() * 2)) % kinds.length]
        const isMove = kind === 'move'
        const target = isMove
          ? {
              x: Math.round(window.innerWidth * (0.25 + Math.random() * 0.5)),
              y: Math.round(window.innerHeight * (0.25 + Math.random() * 0.4)),
            }
          : null
        setType(kind)
        setRing(target)
        setResult(null)
        setState('active')

        s.activeId = engine.startChallenge({
          type: kind,
          targetMs: kind === 'hold' ? 1200 : 1000,
          targetX: target?.x ?? null,
          targetY: target?.y ?? null,
          radius: 80,
          windowMs: isMove ? 8000 : 6000,
        }, (res: any) => {
          s.activeId = null
          s.completed += 1
          s.nextAt = Date.now() + 30000
          const ok = res && res.score >= 1
          setState(ok ? 'passed' : 'failed')
          setResult(ok ? null : (res?.reasons || []).join(', '))
          setRing(null)
          setTimeout(() => setState('idle'), 2200)
        })
      }
    }, 3000)
    return () => clearInterval(timer)
  }, [])

  if (state === 'idle') return null

  return (
    <>
      {state === 'active' && type === 'move' && ring && (
        <div
          className="pointer-events-none fixed z-40 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-dashed border-blue-500/80 bg-blue-500/10"
          style={{ left: ring.x, top: ring.y }}
        />
      )}
      <div
        className={`fixed bottom-5 right-5 z-40 w-64 select-none rounded-2xl border p-4 shadow-xl backdrop-blur-md transition ${
          state === 'passed'
            ? 'border-emerald-300 bg-emerald-50/95'
            : state === 'failed'
              ? 'border-amber-300 bg-amber-50/95'
              : 'border-slate-300 bg-white/95 ' + (type === 'move' ? '' : 'cursor-pointer')
        }`}
      >
        {state === 'active' && (
          <>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Quick human check</p>
            {type === 'rhythm' && (
              <p className="mt-2 text-sm font-medium text-slate-800">Tap anywhere here twice — about one second apart.</p>
            )}
            {type === 'hold' && (
              <p className="mt-2 text-sm font-medium text-slate-800">Press and hold for about one second.</p>
            )}
            {type === 'move' && (
              <p className="mt-2 text-sm font-medium text-slate-800">Move your pointer into the dashed ring.</p>
            )}
          </>
        )}
        {state === 'passed' && (
          <p className="text-sm font-semibold text-emerald-800">✓ Human timing confirmed.</p>
        )}
        {state === 'failed' && (
          <p className="text-sm font-semibold text-amber-800">
            ✗ Missed — no problem, another one comes later.
            {result && <span className="mt-1 block text-[11px] font-normal text-amber-700">{result}</span>}
          </p>
        )}
      </div>
    </>
  )
}
