import { clip } from '../assets'
import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Zap, Camera, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { addClip, artistById, catchDrop, festTime, useMe, world, allPeople, DEVICE, hash } from '../lib/store'
import { EVENTS } from '../data/catalog'
import { useT } from '../lib/i18n'
import { Avatar, cx } from '../components/ui'
import { playBeat, haptic, type BeatHandle } from '../lib/audio'

/**
 * Drop Sync: for one song per set, every phone becomes a pixel. All phones read the
 * same `startAt` timestamp from the realtime backend and render a deterministic
 * pattern f(t, seat). The seat is derived from the user id (in production, from the
 * stage-screen QR section + accelerometer), so the crowd forms waves with zero LED
 * hardware. At the drop, the shutter fires and saves the clip to the camera roll.
 */
const PALETTES = {
  bp: ['#00FF00', '#FFFFFF', '#E24CF8', '#00E5FF', '#FFC94D'],
  nibiru: ['#FFA0D1', '#C1A5FC', '#BCE7FF', '#FFFFFF', '#F4C85D'],
}

export default function DropOverlay() {
  const { me, w } = useMe()
  const t = useT()
  const nav = useNavigate()
  const drop = w.drop
  const [phase, setPhase] = useState<'idle' | 'count' | 'show' | 'card'>('idle')
  const [color, setColor] = useState('#000')
  const [count, setCount] = useState(3)
  const [caughtAt, setCaughtAt] = useState('')
  const [shutter, setShutter] = useState(false)
  const beatRef = useRef<BeatHandle | null>(null)
  const raf = useRef(0)
  const handled = useRef<string | null>(null)
  const e = EVENTS[w.eventId]
  const set = drop ? e.sets.find((s) => s.id === drop.setId) : undefined
  const artist = set ? artistById(set.artist) : undefined

  useEffect(() => {
    if (!drop || !me) return
    const key = drop.setId + drop.startAt
    if (handled.current === key) return
    handled.current = key
    const pal = PALETTES[e.skin]
    const seat = hash(me.id + DEVICE) // position in the crowd
    const row = Math.floor(seat * 8)
    const beatMs = 60000 / drop.bpm
    const dropAt = beatMs * 16
    setPhase('count')
    const tick = () => {
      const now = Date.now()
      const el = now - drop.startAt
      if (el < 0) {
        setCount(Math.ceil(-el / 1000))
        raf.current = requestAnimationFrame(tick)
        return
      }
      if (el > drop.durationMs) {
        beatRef.current?.stop()
        setPhase('card')
        return
      }
      if (phaseRef.current !== 'show') {
        phaseRef.current = 'show'
        setPhase('show')
        // only one demo phone plays audio, to avoid echo
        if (DEVICE === 'A' || window.self === window.top) beatRef.current = playBeat(drop.bpm, drop.durationMs, dropAt, { volume: 0.45 })
      }
      const beat = el / beatMs
      const b = Math.floor(beat)
      const frac = beat - b
      let c: string
      if (el < dropAt) {
        // build-up: a slow wave travels across rows, getting faster
        const wave = Math.sin((beat * 0.5 - row * 0.35) * Math.PI)
        const on = wave > 0.6 - (el / dropAt) * 0.8
        c = on ? pal[0] : '#050505'
        if (el > dropAt - beatMs * 4 && frac < 0.25) c = '#ffffff'
      } else {
        // after the drop: strobe + per-row colour chase
        const idx = (b + row) % pal.length
        c = frac < 0.55 ? pal[idx] : '#000000'
        if (b === Math.floor(dropAt / beatMs) && frac < 0.4) c = '#ffffff'
      }
      setColor(c)
      if (Math.abs(el - dropAt) < 40 && !shutterFired.current) {
        shutterFired.current = true
        fireShutter()
      }
      raf.current = requestAnimationFrame(tick)
    }
    const phaseRef = { current: 'count' as string }
    const shutterFired = { current: false }
    raf.current = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf.current)
      beatRef.current?.stop()
    }
  }, [drop?.startAt, me?.id])

  const fireShutter = () => {
    if (!me || !drop) return
    const ts = festTime(world.get(), true)
    setCaughtAt(ts)
    haptic([80, 40, 80])
    setShutter(true)
    setTimeout(() => setShutter(false), 180)
    catchDrop(me.id, drop.setId, ts)
    const pre: 'bp' | 'nb' = world.get().eventId === 'bp27' ? 'bp' : 'nb'
    addClip(me.id, { src: clip(pre, e.skin === 'bp' ? 3 : 4), festTime: ts, stage: set?.stage, drop: true, kind: 'drop' })
  }

  const close = () => {
    setPhase('idle')
    beatRef.current?.stop()
  }

  if (!me || phase === 'idle' || !drop) return null
  // people in your age band who caught the same drop
  const catchers = w.drops.filter((d) => d.setId === drop.setId && d.user !== me.id).map((d) => d.user)
  const sameBandPeople = allPeople(w).filter((p) => p.band === me.band && p.id !== me.id && (catchers.includes(p.id) || (p.bot && p.likes.includes(set?.artist ?? ''))))

  return (
    <AnimatePresence>
      <motion.div className="absolute inset-0 z-[100]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        {phase === 'count' && (
          <div className="flex h-full flex-col items-center justify-center bg-black text-center">
            <Zap size={40} className="text-accent" />
            <div className="eyebrow mt-4">Drop Sync</div>
            <div className="h-display mt-2 text-[40px]">{artist?.name}</div>
            {set?.dropSong && <div className="text-[14px] label2">“{set.dropSong}”</div>}
            <div className="h-display mt-8 text-[120px] text-accent">{count}</div>
            <div className="mt-2 text-[13px] label2">{t('Raise your phone. Screen to the stage.', 'Ridică telefonul. Ecranul spre scenă.')}</div>
          </div>
        )}
        {phase === 'show' && (
          <div className="flex h-full items-end justify-center pb-16" style={{ background: color, transition: 'background 40ms linear' }}>
            <div className={cx('rounded-full px-4 py-2 text-[11px] font-black uppercase tracking-[.2em]', color === '#000000' || color === '#050505' ? 'text-white/40' : 'text-black/40')}>
              <Camera size={12} className="mr-1 inline" /> {t('shutter fires on the drop', 'se face poză pe drop')}
            </div>
          </div>
        )}
        {shutter && <div className="absolute inset-0 bg-white" />}
        {phase === 'card' && (
          <div className="flex h-full flex-col bg-black px-5 pb-8 pt-14">
            <button className="btn btn-quiet btn-icon absolute right-4 top-14" onClick={close}>
              <X size={16} />
            </button>
            <motion.div initial={{ scale: 0.9, rotate: -2, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} className="card-accent mt-6 overflow-hidden rounded-[26px]">
              <div className="relative h-[260px]">
                <img src={e.skin === 'bp' ? clip('bp', 3) : clip('nb', 4)} className="h-full w-full object-cover" alt="" />
                <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
                <div className="absolute bottom-4 left-4">
                  <div className="eyebrow !text-white/80">{t('I was there', 'Am fost acolo')}</div>
                  <div className="h-display font-mono text-[52px] tabular-nums">{caughtAt || festTime(w, true)}</div>
                </div>
              </div>
              <div className="p-4">
                <div className="font-bold">
                  {artist?.name} {set?.dropSong ? `· “${set.dropSong}”` : ''}
                </div>
                <div className="text-[12px] label3">
                  {e.stages.find((s) => s.id === set?.stage)?.name} · {e.brand} · {t('saved to your camera roll', 'salvat în galerie')}
                </div>
              </div>
            </motion.div>
            <div className="mt-5 eyebrow">{t('Caught the same drop · your age band', 'Au prins același drop · vârsta ta')}</div>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex -space-x-3">
                {sameBandPeople.slice(0, 6).map((p) => (
                  <Avatar key={p.id} user={p} size={40} className="rounded-full ring-2 ring-black" />
                ))}
              </div>
              <span className="text-[13px] label2">+{1200 + Math.floor(hash(drop.setId) * 3000)}</span>
            </div>
            <div className="mt-auto flex flex-col gap-2">
              <button
                className="btn btn-primary btn-l w-full"
                onClick={() => {
                  close()
                  nav('/app/reel')
                }}
              >
                {t('Put it in a Crew Reel', 'Pune-l într-un Crew Reel')}
              </button>
              <button className="btn btn-quiet w-full" onClick={close}>
                {t('Close', 'Închide')}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  )
}
