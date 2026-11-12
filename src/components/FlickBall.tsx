import { useEffect, useRef } from 'react'

// Blue ball the user can grab and flick around inside the field. Pure pointer
// interaction — it feeds the EDNA engine natural mouse/touch movement.
export default function FlickBall() {
  const box = useRef<HTMLDivElement>(null)
  const ball = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current!, b = ball.current!
    const R = 18
    let x = 60, y = 60, vx = 3, vy = 2, drag = false, sx = 0, sy = 0, lx = 0, ly = 0, lt = 0, raf = 0
    const tick = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (!drag) {
        x += vx; y += vy; vx *= 0.992; vy *= 0.992
        if (x < R) { x = R; vx = -vx * 0.85 } else if (x > w - R) { x = w - R; vx = -vx * 0.85 }
        if (y < R) { y = R; vy = -vy * 0.85 } else if (y > h - R) { y = h - R; vy = -vy * 0.85 }
      }
      b.style.transform = `translate(${x - R}px, ${y - R}px)`
      raf = requestAnimationFrame(tick)
    }
    const pos = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    const down = (e: PointerEvent) => { const [px, py] = pos(e); if (Math.hypot(px - x, py - y) > R + 12) return; drag = true; lx = px; ly = py; sx = px; sy = py; lt = performance.now(); el.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => {
      if (!drag) return
      const [px, py] = pos(e), now = performance.now(), dt = Math.max(1, now - lt) / 16
      vx = (px - lx) / dt; vy = (py - ly) / dt
      x = Math.min(el.clientWidth - R, Math.max(R, px)); y = Math.min(el.clientHeight - R, Math.max(R, py))
      lx = px; ly = py; lt = now
    }
    const up = () => {
      if (!drag) return
      drag = false
      // plain click (no drag) → ball shoots off in a random direction
      if (Math.hypot(lx - sx, ly - sy) < 6) { const a = Math.random() * Math.PI * 2, sp = 18 + Math.random() * 14; vx = Math.cos(a) * sp; vy = Math.sin(a) * sp; return }
      vx = Math.max(-40, Math.min(40, vx)); vy = Math.max(-40, Math.min(40, vy)) }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up) }
  }, [])
  return (
    <div ref={box} className="relative mt-4 h-40 touch-none select-none overflow-hidden rounded-2xl border border-slate-700/60 bg-slate-900/50" aria-label="Flick the blue ball">
      <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-[11px] text-slate-500">Grab the ball and flick it around</p>
      <div ref={ball} className="absolute left-0 top-0 h-9 w-9 cursor-grab rounded-full bg-gradient-to-br from-sky-300 to-blue-600 shadow-[0_0_24px_rgba(59,130,246,0.7)] active:cursor-grabbing" />
    </div>
  )
}
