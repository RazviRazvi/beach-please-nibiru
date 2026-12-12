/**
 * Synthesised beat engine (Web Audio). Stands in for the licensed artist track
 * that Crew Reel / Drop Sync would use in production. Build-up → drop → groove,
 * so the beat-cut and light-show sync are audible in the demo.
 */
let ctx: AudioContext | null = null
const getCtx = () => {
  if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export interface BeatHandle {
  stop: () => void
  startedAt: number
}

export function audioStreamDest(): MediaStreamAudioDestinationNode {
  return getCtx().createMediaStreamDestination()
}

export function playBeat(bpm: number, durationMs: number, dropAtMs: number, opts: { volume?: number; key?: number; dest?: AudioNode; silent?: boolean } = {}): BeatHandle {
  const ac = getCtx()
  const master = ac.createGain()
  master.gain.value = opts.volume ?? 0.5
  if (!opts.silent) master.connect(ac.destination)
  if (opts.dest) master.connect(opts.dest)
  const t0 = ac.currentTime + 0.05
  const beat = 60 / bpm
  const total = durationMs / 1000
  const drop = dropAtMs / 1000
  const root = opts.key ?? 43.65 // F1

  const kick = (t: number, v = 1) => {
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.frequency.setValueAtTime(150, t)
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12)
    g.gain.setValueAtTime(0.9 * v, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + 0.4)
  }
  const noise = (t: number, len: number, v: number, hp = 7000) => {
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const s = ac.createBufferSource()
    s.buffer = buf
    const f = ac.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = hp
    const g = ac.createGain()
    g.gain.setValueAtTime(v, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + len)
    s.connect(f).connect(g).connect(master)
    s.start(t)
  }
  const bass = (t: number, f: number, len: number, v = 0.35) => {
    const o = ac.createOscillator()
    o.type = 'sawtooth'
    const lp = ac.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 380
    const g = ac.createGain()
    g.gain.setValueAtTime(v, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + len)
    o.frequency.value = f
    o.connect(lp).connect(g).connect(master)
    o.start(t)
    o.stop(t + len + 0.05)
  }
  const stab = (t: number, f: number, v = 0.08) => {
    ;[1, 1.26, 1.5].forEach((m) => {
      const o = ac.createOscillator()
      o.type = 'square'
      const g = ac.createGain()
      g.gain.setValueAtTime(v, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
      o.frequency.value = f * m
      o.connect(g).connect(master)
      o.start(t)
      o.stop(t + 0.2)
    })
  }
  const riser = (from: number, to: number) => {
    const o = ac.createOscillator()
    o.type = 'sawtooth'
    const g = ac.createGain()
    o.frequency.setValueAtTime(200, t0 + from)
    o.frequency.exponentialRampToValueAtTime(2400, t0 + to)
    g.gain.setValueAtTime(0.001, t0 + from)
    g.gain.exponentialRampToValueAtTime(0.06, t0 + to - 0.05)
    g.gain.setValueAtTime(0.0001, t0 + to)
    o.connect(g).connect(master)
    o.start(t0 + from)
    o.stop(t0 + to + 0.05)
  }

  const steps = Math.floor(total / (beat / 2))
  const pattern = [0, 0, 3, 0, 5, 3, 7, 5]
  for (let i = 0; i < steps; i++) {
    const t = t0 + i * (beat / 2)
    const rel = i * (beat / 2)
    const after = rel >= drop
    const onBeat = i % 2 === 0
    if (after) {
      if (onBeat) kick(t)
      if (i % 4 === 2) noise(t, 0.18, 0.35, 1800)
      noise(t, 0.05, 0.12)
      bass(t, root * Math.pow(2, pattern[i % 8] / 12) * 2, beat / 2 - 0.02)
      if (i % 8 === 0) stab(t, 349.2)
    } else {
      // build: kick on quarters getting denser near the drop
      const toDrop = drop - rel
      if (onBeat && i % 4 === 0) kick(t, 0.8)
      if (toDrop < beat * 4 && onBeat) kick(t, 0.6)
      if (toDrop < beat * 2) noise(t, 0.08, 0.25, 3000)
      else if (i % 2 === 1) noise(t, 0.04, 0.06)
      if (i % 8 === 0) stab(t, 261.6, 0.05)
    }
  }
  if (drop > beat * 4) riser(drop - beat * 4, drop)
  // drop impact
  kick(t0 + drop, 1.3)
  noise(t0 + drop, 0.6, 0.3, 400)

  let stopped = false
  return {
    startedAt: performance.now() + 50,
    stop: () => {
      if (stopped) return
      stopped = true
      master.gain.setTargetAtTime(0, ac.currentTime, 0.05)
      setTimeout(() => master.disconnect(), 300)
    },
  }
}

export function blip(freq = 880, len = 0.08, v = 0.15) {
  try {
    const ac = getCtx()
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.frequency.value = freq
    g.gain.setValueAtTime(v, ac.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + len)
    o.connect(g).connect(ac.destination)
    o.start()
    o.stop(ac.currentTime + len + 0.02)
  } catch {
    /* no audio */
  }
}

export const haptic = (p: number | number[] = 12) => {
  try {
    navigator.vibrate?.(p)
  } catch {
    /* ignore */
  }
}
