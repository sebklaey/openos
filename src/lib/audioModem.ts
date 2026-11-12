// Offline sound modem for device linking: 16-tone FSK (4 bits per tone).
// Works only in physical proximity (speaker → microphone), no network.
// Frame: start tone · gap · [len][payload][crc16] as nibbles.
const SYM = 0.08, GAP = 0.04, MARK = 0.4, MARK_F = 6200
const toneF = (i: number) => 1600 + i * 250

function crc16(d: Uint8Array) {
  let c = 0xffff
  for (const b of d) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff }
  return c
}
function frame(payload: Uint8Array) {
  const f = new Uint8Array(payload.length + 3)
  f[0] = payload.length; f.set(payload, 1)
  const c = crc16(payload); f[f.length - 2] = c >> 8; f[f.length - 1] = c & 255
  return f
}

/** Plays the payload repeatedly until stop() is called. */
export function transmit(payload: Uint8Array, gap: () => number = () => 1.2) {
  const ctx = new AudioContext()
  const f = frame(payload)
  const nibbles: number[] = []
  for (const b of f) nibbles.push(b >> 4, b & 15)
  const dur = MARK + GAP + nibbles.length * SYM
  let stopped = false
  const playOnce = (t0: number) => {
    const osc = ctx.createOscillator(), g = ctx.createGain()
    osc.type = 'sine'; osc.connect(g); g.connect(ctx.destination)
    g.gain.setValueAtTime(0, t0)
    g.gain.linearRampToValueAtTime(0.5, t0 + 0.01)
    osc.frequency.setValueAtTime(MARK_F, t0)
    g.gain.setValueAtTime(0.5, t0 + MARK - 0.01)
    g.gain.linearRampToValueAtTime(0, t0 + MARK)
    nibbles.forEach((n, k) => {
      const t = t0 + MARK + GAP + k * SYM
      osc.frequency.setValueAtTime(toneF(n), t)
      g.gain.setValueAtTime(0.0, t)
      g.gain.linearRampToValueAtTime(0.5, t + 0.005)
      g.gain.setValueAtTime(0.5, t + SYM - 0.005)
      g.gain.linearRampToValueAtTime(0, t + SYM)
    })
    osc.start(t0); osc.stop(t0 + dur)
  }
  ;(async () => {
    await ctx.resume()
    while (!stopped) {
      playOnce(ctx.currentTime + 0.05)
      await new Promise((r) => setTimeout(r, (dur + gap()) * 1000))
    }
  })()
  return { seconds: dur, stop: () => { stopped = true; ctx.close().catch(() => {}) } }
}

function goertzel(buf: Float32Array, start: number, len: number, f: number, sr: number) {
  const w = (2 * Math.PI * f) / sr, c = 2 * Math.cos(w)
  let s1 = 0, s2 = 0
  for (let i = 0; i < len; i++) { const s = buf[start + i] + c * s1 - s2; s2 = s1; s1 = s }
  return s1 * s1 + s2 * s2 - c * s1 * s2
}

/** Listens on the microphone until a frame with a valid checksum arrives. */
export async function receive(onStatus?: (s: string) => void): Promise<{ promise: Promise<Uint8Array>; stop: () => void }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
  const ctx = new AudioContext()
  await ctx.resume()
  const sr = ctx.sampleRate
  const src = ctx.createMediaStreamSource(stream)
  const proc = ctx.createScriptProcessor(4096, 1, 1)
  const maxLen = Math.floor(sr * 40)
  const buf = new Float32Array(maxLen)
  let n = 0
  let stopped = false
  const stop = () => { stopped = true; proc.disconnect(); src.disconnect(); stream.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {}) }
  const promise = new Promise<Uint8Array>((resolve, reject) => {
    const win = Math.floor(sr * 0.02)
    let scan = 0
    proc.onaudioprocess = (e) => {
      if (stopped) return
      const d = e.inputBuffer.getChannelData(0)
      if (n + d.length > maxLen) { // drop oldest half
        const keep = Math.floor(maxLen / 2), shift = n - keep
        buf.copyWithin(0, shift, n); n = keep; scan = Math.max(0, scan - shift)
      }
      buf.set(d, n); n += d.length
      try { tryDecode() } catch (err) { stop(); reject(err) }
    }
    const markerAt = (i: number) => {
      const m = goertzel(buf, i, win, MARK_F, sr)
      let other = 0
      for (let t = 0; t < 16; t += 3) other += goertzel(buf, i, win, toneF(t), sr)
      const energy = buf.subarray(i, i + win).reduce((a, v) => a + v * v, 0)
      return energy > win * 1e-6 && m > other * 4
    }
    const tryDecode = () => {
      while (scan + win < n) {
        if (!markerAt(scan)) { scan += win; continue }
        // find end of the marker
        let end = scan, run = 0
        while (end + win < n && markerAt(end)) { end += Math.floor(win / 4); run++ }
        if (end + win >= n) return // marker still playing
        if (run < 30) { scan = end; continue } // too short to be our marker (~400ms)
        onStatus?.('Signal found — receiving…')
        const symLen = Math.floor(SYM * sr)
        const base = end + Math.floor(GAP * sr)
        const nib = (k: number) => {
          const s = base + k * symLen + Math.floor(symLen * 0.2), l = Math.floor(symLen * 0.6)
          let best = 0, bp = -1
          for (let t = 0; t < 16; t++) { const p = goertzel(buf, s, l, toneF(t), sr); if (p > bp) { bp = p; best = t } }
          return best
        }
        if (base + 2 * symLen > n) return
        const len = (nib(0) << 4) | nib(1)
        const total = (len + 3) * 2
        if (len === 0 || len > 200) { scan = end; continue }
        if (base + total * symLen > n) return // wait for more audio
        const out = new Uint8Array(len + 3)
        for (let i = 0; i < out.length; i++) out[i] = (nib(2 * i) << 4) | nib(2 * i + 1)
        const payload = out.slice(1, 1 + len)
        const c = (out[len + 1] << 8) | out[len + 2]
        if (crc16(payload) === c) { stop(); resolve(payload); return }
        onStatus?.('Unclear signal — waiting for the next repeat…')
        scan = base + total * symLen
      }
    }
    src.connect(proc); proc.connect(ctx.destination)
  })
  return { promise, stop }
}

export const b64u = {
  enc: (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0)),
}

/** 6-digit comparison code both screens show — stops a stranger's device from sneaking in. */
export async function compareCode(bytes: Uint8Array) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource))
  return String(((h[0] << 16) | (h[1] << 8) | h[2]) % 1000000).padStart(6, '0')
}
