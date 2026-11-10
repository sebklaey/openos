import { useEffect, useState } from 'react'
import type { HumanProof } from '@/engine/edna'

const EDNA = () => (window as any).EDNA

// One engine instance feeds the whole page — nav chip, hero gauge,
// live console and the footer seal all read from the same session.
let engine: any | null = null

export function getEdna(): any {
  if (!engine) {
    const EdnaConstructor = EDNA()
    if (!EdnaConstructor) throw new Error('EDNA engine script is not loaded.')
    engine = new EdnaConstructor()
    engine.observe(document)
  }
  return engine
}

export function useEdna(pollMs = 500): HumanProof | null {
  const [proof, setProof] = useState<HumanProof | null>(null)

  useEffect(() => {
    const e = getEdna()
    const tick = () => setProof(e.getHumanProof())
    tick()
    const id = window.setInterval(tick, pollMs)
    return () => window.clearInterval(id)
  }, [pollMs])

  return proof
}
