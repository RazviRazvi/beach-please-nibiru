import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import clsx from 'clsx'
import { QRCodeSVG } from 'qrcode.react'
import { ShieldCheck, X, ChevronLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { EVENTS, type Artist, type EventId } from '../data/catalog'
import { hash, world, type User } from '../lib/store'
import { BRAND } from '../assets'

export const cx = clsx

/* ------------------------------------------------------------------ Logo */
export function NibiruWordmark({ className = '' }: { className?: string }) {
  return <img src={BRAND.nibiruWordmark} alt="NIBIRU" className={cx('h-5 w-auto', className)} style={{ filter: 'brightness(0) invert(1)' }} />
}
export function BrandLogo({ event, size = 34 }: { event?: EventId; size?: number }) {
  const w = world.use()
  const id = event ?? w.eventId
  if (EVENTS[id].skin === 'nibiru')
    return (
      <span className="flex items-center gap-2">
        <img src={BRAND.nibiruPlanet} alt="" style={{ width: size * 0.8, height: size * 0.8 }} className="rounded-full" />
        <NibiruWordmark className="h-[18px]" />
      </span>
    )
  return <img src={BRAND.bpLogo} alt="Beach, Please!" style={{ height: size, width: 'auto', maxWidth: 'none' }} className="shrink-0 object-contain" />
}
export function AppMark({ small }: { small?: boolean }) {
  return (
    <span className={cx('h-display inline-block whitespace-nowrap', small ? 'text-[18px]' : 'text-[28px]')}>
      Crew<span className="hl">,</span> Please<span className="hl">!</span>
    </span>
  )
}

/* ---------------------------------------------------------------- Aurora */
export function Aurora({ cols = 14 }: { cols?: number }) {
  const spans = useMemo(
    () =>
      Array.from({ length: cols }, (_, i) => {
        const t = i / (cols - 1)
        const c = t < 0.5 ? `rgba(${Math.round(247 - t * 150)},${Math.round(120)},${Math.round(193 + t * 46)},0.85)` : `rgba(${Math.round(172 - (t - 0.5) * 118)},${Math.round(120 + (t - 0.5) * 74)},${Math.round(216 + (t - 0.5) * 74)},0.85)`
        return { left: `${t * 92}%`, c, d: `${1.8 + hash('a' + i) * 4}s`, dl: `${-hash('b' + i) * 4}s` }
      }),
    [cols],
  )
  return (
    <div className="aurora" aria-hidden>
      {spans.map((s, i) => (
        <span key={i} style={{ left: s.left, ['--c' as any]: s.c, ['--d' as any]: s.d, ['--dl' as any]: s.dl }} />
      ))}
    </div>
  )
}

/* --------------------------------------------------------------- Marquee */
export function Marquee({ items, className = '' }: { items: string[]; className?: string }) {
  const row = (
    <div className="flex shrink-0 items-center gap-5 pr-5">
      {items.map((t, i) => (
        <React.Fragment key={i}>
          <span className="h-display whitespace-nowrap text-[30px]">{t}</span>
          <span className="tri" style={{ width: 16, height: 14 }} />
        </React.Fragment>
      ))}
    </div>
  )
  return (
    <div className={cx('fade-x overflow-hidden border-y py-3 hair', className)}>
      <div className="marquee-track flex w-max">
        {row}
        {row}
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- Avatar */
const initials = (n: string) =>
  n
    .split(' ')
    .map((x) => x[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
export function Avatar({ user, size = 44, ring, className = '' }: { user?: Pick<User, 'id' | 'name' | 'photo' | 'band'>; size?: number; ring?: boolean; className?: string }) {
  if (!user) return <div className={cx('rounded-full bg-surface2', className)} style={{ width: size, height: size }} />
  const hue = Math.floor(hash(user.id) * 360)
  return (
    <div className={cx('relative shrink-0', className)} style={{ width: size, height: size }}>
      {user.photo ? (
        <img src={user.photo} alt={user.name} className={cx('h-full w-full rounded-full object-cover', ring && 'ring-2 ring-accent ring-offset-2 ring-offset-bg')} />
      ) : (
        <div
          className={cx('flex h-full w-full items-center justify-center rounded-full font-extrabold text-black', ring && 'ring-2 ring-accent ring-offset-2 ring-offset-bg')}
          style={{ background: `linear-gradient(135deg, hsl(${hue} 90% 72%), hsl(${(hue + 60) % 360} 90% 60%))`, fontSize: size * 0.36 }}
        >
          {initials(user.name)}
        </div>
      )}
      {user.band === 'minor' && (
        <span className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full bg-accent3 text-black" style={{ width: size * 0.38, height: size * 0.38 }} title="Under 18 · protected">
          <ShieldCheck size={size * 0.24} />
        </span>
      )}
    </div>
  )
}

/* ------------------------------------------------------------ Artist art */
/** Generated typographic artist art: no photos or likenesses of real artists. */
export function ArtistArt({ artist, className = '', big, showStage = true, hideName }: { artist: Artist; className?: string; big?: boolean; showStage?: boolean; hideName?: boolean }) {
  const w = world.use()
  const e = EVENTS[w.eventId]
  const skin = e.skin
  const stage = Object.values(EVENTS)
    .flatMap((x) => x.stages)
    .find((s) => s.id === artist.stage)
  const h = artist.hue
  const words = artist.name.split(' ')
  const bg =
    skin === 'bp'
      ? `radial-gradient(120% 80% at 20% 10%, hsl(${h} 95% 55% / .95), transparent 60%), radial-gradient(90% 70% at 90% 90%, hsl(${(h + 70) % 360} 95% 45% / .9), transparent 60%), #0a0a0a`
      : `radial-gradient(110% 80% at 80% 0%, hsl(${h} 90% 75% / .95), transparent 60%), radial-gradient(90% 80% at 0% 100%, hsl(${(h + 300) % 360} 80% 60% / .85), transparent 60%), #0a0610`
  return (
    <div className={cx('overflow-hidden', !/\babsolute\b/.test(className) && 'relative', className)} style={{ background: bg }}>
      <div className="absolute inset-0 opacity-[.18]" style={{ background: `url(${BRAND.bpGrain}) 0 0 / 128px repeat`, mixBlendMode: 'overlay' }} />
      {skin === 'bp' ? (
        <div className="absolute -right-[18%] -top-[10%] h-[70%] w-[90%] opacity-40" style={{ background: 'rgb(var(--accent))', clipPath: 'polygon(0 0,100% 0,50% 100%)', mixBlendMode: 'overlay' }} />
      ) : (
        <div className="absolute -right-[20%] -top-[16%] aspect-square w-[80%] rounded-full opacity-60" style={{ background: `radial-gradient(circle at 35% 35%, #fff8, hsl(${h} 90% 75%) 40%, hsl(${(h + 40) % 360} 70% 40%) 100%)` }} />
      )}
      <div className={cx('absolute inset-x-0 bottom-0 p-3', big && 'p-5', hideName && 'hidden')}>
        {showStage && stage && <div className={cx('mb-1 font-extrabold uppercase tracking-[.14em] text-white/70', big ? 'text-[11px]' : 'text-[8px]')}>{stage.name}</div>}
        <div className={cx('h-display break-words text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.5)]', big ? 'text-[44px]' : 'text-[19px]')}>
          {words.map((wd, i) => (
            <div key={i}>{wd}</div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* --------------------------------------------------------------- Portal */
/** Renders overlays into the phone root, so they cover the phone viewport regardless of scroll. */
export function PhonePortal({ children }: { children: React.ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  useEffect(() => setEl(document.getElementById('phone-root') ?? document.body), [])
  return el ? createPortal(children, el) : null
}

/* ---------------------------------------------------------------- Sheet */
export function Sheet({ open, onClose, children, title, full }: { open: boolean; onClose: () => void; children: React.ReactNode; title?: React.ReactNode; full?: boolean }) {
  return (
    <PhonePortal>
    <AnimatePresence>
      {open && (
        <motion.div className="absolute inset-0 z-[80] flex flex-col justify-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
          <motion.div
            className={cx('relative max-h-[92%] overflow-y-auto rounded-t-[28px] bg-surface pb-[max(20px,env(safe-area-inset-bottom))] shadow-[0_-20px_60px_rgba(0,0,0,.6)]', full && 'h-[92%]')}
            style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,.12)' }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between bg-surface/95 px-5 pb-2 pt-3 backdrop-blur">
              <div className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-white/20" />
              <div className="mt-3 text-[15px] font-bold">{title}</div>
              <button className="btn btn-quiet btn-icon mt-2 !h-8 !w-8" onClick={onClose} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="px-5 pt-1">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </PhonePortal>
  )
}

/* ---------------------------------------------------------------- Toasts */
interface ToastItem {
  id: number
  text: string
  tone?: 'ok' | 'warn' | 'info'
}
let toastItems: ToastItem[] = []
const toastListeners = new Set<() => void>()
const setToasts = (fn: (s: ToastItem[]) => ToastItem[]) => {
  toastItems = fn(toastItems)
  toastListeners.forEach((l) => l())
}
export function toast(text: string, tone: ToastItem['tone'] = 'info') {
  const id = Date.now() + Math.random()
  setToasts((s) => [...s, { id, text, tone }])
  setTimeout(() => setToasts((s) => s.filter((x) => x.id !== id)), 2800)
}
export function Toasts() {
  const items = React.useSyncExternalStore(
    (l) => {
      toastListeners.add(l)
      return () => toastListeners.delete(l)
    },
    () => toastItems,
  )
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[58px] z-[95] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            initial={{ y: -20, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -10, opacity: 0 }}
            className={cx('glass rounded-full px-4 py-2.5 text-[13px] font-semibold shadow-xl', t.tone === 'ok' && 'text-accent', t.tone === 'warn' && 'text-gold')}
            style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.12), 0 12px 30px rgba(0,0,0,.5)' }}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

/* ------------------------------------------------------------------- QR */
export function QR({ value, size = 200, color }: { value: string; size?: number; color?: string }) {
  return (
    <div className="rounded-[22px] bg-white p-3" style={{ width: size + 24 }}>
      <QRCodeSVG value={value} size={size} bgColor="#ffffff" fgColor={color ?? '#000000'} level="M" />
    </div>
  )
}

/* --------------------------------------------------------------- TopBar */
export function TopBar({ title, back, right, sub }: { title?: React.ReactNode; back?: boolean | string; right?: React.ReactNode; sub?: React.ReactNode }) {
  const nav = useNavigate()
  return (
    <div className="glass sticky top-0 z-40 flex h-[52px] items-center gap-2 px-3" style={{ boxShadow: 'inset 0 -1px 0 rgba(255,255,255,.06)' }}>
      {back && (
        <button className="btn btn-quiet btn-icon !h-9 !w-9" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} aria-label="Back">
          <ChevronLeft size={18} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-bold">{title}</div>
        {sub && <div className="truncate text-[11px] label3">{sub}</div>}
      </div>
      {right}
    </div>
  )
}

export function Section({ title, action, children, className = '' }: { title: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx('mt-7', className)}>
      <div className="mb-3 flex items-end justify-between gap-3 px-4">
        <h2 className="h-display text-[26px]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="card p-3">
      <div className="eyebrow !text-[9px]">{label}</div>
      <div className="h-display mt-1 text-[26px]">{value}</div>
      {sub && <div className="text-[11px] label3">{sub}</div>}
    </div>
  )
}

/* ---------------------------------------------- tilt hook for foil cards */
export function useTilt(max = 14) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0
    const apply = (px: number, py: number) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        el.style.transform = `perspective(700px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg)`
        el.style.setProperty('--mx', `${px * 100}%`)
        el.style.setProperty('--my', `${py * 100}%`)
        el.style.setProperty('--hx', `${px * 100}%`)
        el.style.setProperty('--hy', `${py * 100}%`)
      })
    }
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      apply((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
    }
    const onLeave = () => {
      el.style.transform = ''
    }
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      apply(Math.min(1, Math.max(0, 0.5 + e.gamma / 60)), Math.min(1, Math.max(0, 0.5 + (e.beta - 45) / 60)))
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    window.addEventListener('deviceorientation', onOrient)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('deviceorientation', onOrient)
    }
  }, [max])
  return ref
}

export function useNow(ms = 1000) {
  const [n, setN] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setN(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return n
}

export function Empty({ icon, title, sub, action }: { icon: React.ReactNode; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-14 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface2 text-accent">{icon}</div>
      <div className="h-display text-[24px]">{title}</div>
      {sub && <p className="mt-2 text-[14px] label2">{sub}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
