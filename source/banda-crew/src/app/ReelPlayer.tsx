import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { ReelPlan } from '../lib/ai'
import { playBeat, audioStreamDest, type BeatHandle } from '../lib/audio'

export interface ReelClip {
  id: string
  src: string
  isVideo?: boolean
}
export interface ReelOverlay {
  title: string
  sub: string
  crew: string
  accent: string
  brand: string
  time: string
}
export interface ReelPlayerHandle {
  play: () => void
  stop: () => void
  record: () => Promise<Blob | null>
}

const W = 360
const H = 640

export const ReelPlayer = forwardRef<ReelPlayerHandle, { plan: ReelPlan; clips: ReelClip[]; overlay: ReelOverlay; onEnd?: () => void; autoPlay?: boolean }>(function ReelPlayer({ plan, clips, overlay, onEnd, autoPlay }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const media = useRef<Record<string, HTMLImageElement | HTMLVideoElement>>({})
  const raf = useRef(0)
  const beat = useRef<BeatHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)

  // preload
  useEffect(() => {
    let alive = true
    setReady(false)
    Promise.all(
      clips.map(
        (c) =>
          new Promise<void>((res) => {
            if (c.isVideo) {
              const v = document.createElement('video')
              v.src = c.src
              v.muted = true
              v.playsInline = true
              v.loop = true
              v.onloadeddata = () => res()
              v.onerror = () => res()
              media.current[c.id] = v
            } else {
              const i = new Image()
              i.src = c.src
              i.onload = () => res()
              i.onerror = () => res()
              media.current[c.id] = i
            }
          }),
      ),
    ).then(() => {
      if (!alive) return
      setReady(true)
      draw(0)
    })
    return () => {
      alive = false
    }
  }, [clips.map((c) => c.id).join()])

  const draw = (ms: number) => {
    const cv = canvas.current
    if (!cv) return
    const g = cv.getContext('2d')!
    const seg = plan.segments.find((s) => ms >= s.startMs && ms < s.endMs) ?? plan.segments[plan.segments.length - 1]
    if (!seg) return
    const el = media.current[seg.clipId]
    const p = (ms - seg.startMs) / Math.max(1, seg.endMs - seg.startMs)
    const zoom = seg.zoom[0] + (seg.zoom[1] - seg.zoom[0]) * p
    // beat pulse
    const beatPos = (ms % plan.beatMs) / plan.beatMs
    const afterDrop = ms >= plan.dropAtMs
    const pulse = afterDrop ? 1 + (1 - beatPos) * 0.035 : 1
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, H)
    if (el) {
      const iw = (el as HTMLImageElement).naturalWidth || (el as HTMLVideoElement).videoWidth || W
      const ih = (el as HTMLImageElement).naturalHeight || (el as HTMLVideoElement).videoHeight || H
      const scale = Math.max(W / iw, H / ih) * zoom * pulse
      const dw = iw * scale
      const dh = ih * scale
      const dx = (W - dw) / 2 + seg.pan[0] * (dw - W) * 0.4 * p
      const dy = (H - dh) / 2 + seg.pan[1] * (dh - H) * 0.4 * p
      try {
        g.drawImage(el, dx, dy, dw, dh)
      } catch {
        /* not ready */
      }
    }
    // grade + vignette
    const vg = g.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, 'rgba(0,0,0,0.55)')
    g.fillStyle = vg
    g.fillRect(0, 0, W, H)
    // cut flash on segment start
    const sinceCut = ms - seg.startMs
    if (sinceCut < 90) {
      g.fillStyle = `rgba(255,255,255,${(seg.flash ? 0.9 : 0.25) * (1 - sinceCut / 90)})`
      g.fillRect(0, 0, W, H)
    }
    // drop: accent glitch bars
    if (afterDrop && beatPos < 0.12) {
      g.fillStyle = overlay.accent + '55'
      g.fillRect(0, H * ((Math.floor(ms / plan.beatMs) * 37) % 100) / 100, W, 14)
    }
    // overlays
    g.textBaseline = 'top'
    g.fillStyle = 'rgba(0,0,0,.35)'
    g.fillRect(0, 0, W, 64)
    g.fillStyle = '#fff'
    g.font = '800 11px Geist Variable, Inter Tight Variable, sans-serif'
    g.fillText(overlay.brand.toUpperCase() + '  ·  ' + overlay.time, 16, 18)
    g.fillStyle = overlay.accent
    g.font = '800 12px Geist Variable, Inter Tight Variable, sans-serif'
    g.fillText('CREW REEL · ' + overlay.crew.toUpperCase(), 16, 36)
    // title: appears at drop
    const titleA = Math.min(1, Math.max(0, (ms - plan.dropAtMs + 300) / 400))
    if (titleA > 0) {
      g.save()
      g.globalAlpha = titleA
      g.fillStyle = '#fff'
      g.font = '400 54px Anton, Impact, sans-serif'
      const words = overlay.title.toUpperCase().split(' ')
      let y = H - 160 - (words.length - 1) * 50
      for (const wd of words) {
        g.fillText(wd, 16, y)
        y += 50
      }
      g.fillStyle = overlay.accent
      g.font = '700 14px Geist Variable, Inter Tight Variable, sans-serif'
      g.fillText(overlay.sub, 16, H - 92)
      g.restore()
    }
    // beat ticks + progress
    g.fillStyle = 'rgba(255,255,255,.25)'
    g.fillRect(16, H - 30, W - 32, 3)
    g.fillStyle = overlay.accent
    g.fillRect(16, H - 30, (W - 32) * Math.min(1, ms / plan.durationMs), 3)
    plan.segments.forEach((s) => {
      g.fillStyle = s.flash ? overlay.accent : 'rgba(255,255,255,.6)'
      g.fillRect(16 + ((W - 32) * s.startMs) / plan.durationMs, H - 36, 2, s.flash ? 14 : 8)
    })
  }

  const run = (dest?: MediaStreamAudioDestinationNode, silent = false) =>
    new Promise<void>((resolve) => {
      cancelAnimationFrame(raf.current)
      beat.current?.stop()
      Object.values(media.current).forEach((m) => m instanceof HTMLVideoElement && m.play().catch(() => {}))
      beat.current = playBeat(plan.bpm, plan.durationMs, plan.dropAtMs, { volume: 0.5, dest, silent })
      const t0 = performance.now() + 50
      setPlaying(true)
      const loop = () => {
        const ms = performance.now() - t0
        if (ms >= plan.durationMs) {
          draw(plan.durationMs - 1)
          setPlaying(false)
          setProgress(1)
          beat.current?.stop()
          onEnd?.()
          resolve()
          return
        }
        draw(Math.max(0, ms))
        setProgress(ms / plan.durationMs)
        raf.current = requestAnimationFrame(loop)
      }
      raf.current = requestAnimationFrame(loop)
    })

  useImperativeHandle(ref, () => ({
    play: () => void run(),
    stop: () => {
      cancelAnimationFrame(raf.current)
      beat.current?.stop()
      setPlaying(false)
    },
    record: async () => {
      const cv = canvas.current
      if (!cv || typeof MediaRecorder === 'undefined') return null
      const dest = audioStreamDest()
      const stream = new MediaStream([...cv.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()])
      const type = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((x) => MediaRecorder.isTypeSupported(x)) ?? ''
      const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 4_000_000 } : undefined)
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      const done = new Promise<Blob>((res) => (rec.onstop = () => res(new Blob(chunks, { type: type || 'video/webm' }))))
      rec.start(200)
      await run(dest, false)
      rec.stop()
      return done
    },
  }))

  useEffect(() => {
    if (ready && autoPlay) run()
    return () => {
      cancelAnimationFrame(raf.current)
      beat.current?.stop()
    }
  }, [ready])

  return (
    <div className="relative overflow-hidden rounded-[22px] bg-black" style={{ aspectRatio: '9/16', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1), 0 30px 60px -30px rgba(0,0,0,.9)' }}>
      <canvas ref={canvas} width={W} height={H} className="h-full w-full" onClick={() => (playing ? undefined : run())} />
      {!playing && ready && (
        <button onClick={() => run()} className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accentfg shadow-[0_0_40px_rgb(var(--accent)/.6)]">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 4v16l13-8z" />
            </svg>
          </span>
        </button>
      )}
      {!ready && <div className="absolute inset-0 flex items-center justify-center text-[12px] label3">Loading clips…</div>}
      <div className="sr-only">{Math.round(progress * 100)}%</div>
    </div>
  )
})
