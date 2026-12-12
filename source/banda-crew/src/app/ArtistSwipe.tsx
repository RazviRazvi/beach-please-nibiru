import { useEffect, useMemo, useState } from 'react'
import { motion, useMotionValue, useTransform, AnimatePresence, type PanInfo } from 'framer-motion'
import { Heart, X, Music2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { device, likeArtist, useMe } from '../lib/store'
import { EVENTS, type Artist } from '../data/catalog'
import { useT } from '../lib/i18n'
import { ArtistArt, cx } from '../components/ui'
import { haptic } from '../lib/audio'

const NEED = 5

function SwipeCard({ artist, onDone, top }: { artist: Artist; onDone: (like: boolean) => void; top: boolean }) {
  const x = useMotionValue(0)
  const rot = useTransform(x, [-220, 220], [-14, 14])
  const likeO = useTransform(x, [30, 120], [0, 1])
  const nopeO = useTransform(x, [-120, -30], [1, 0])
  const t = useT()
  const { w } = useMe()
  const e = EVENTS[w.eventId]
  const set = e.sets.find((s) => s.artist === artist.id)
  const stage = e.stages.find((s) => s.id === artist.stage)
  const end = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 110 || info.velocity.x > 600) onDone(true)
    else if (info.offset.x < -110 || info.velocity.x < -600) onDone(false)
  }
  return (
    <motion.div
      className="absolute inset-0"
      style={{ x, rotate: rot, zIndex: top ? 2 : 1 }}
      drag={top ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={end}
      initial={{ scale: top ? 1 : 0.94, y: top ? 0 : 14, opacity: 1 }}
      animate={{ scale: top ? 1 : 0.94, y: top ? 0 : 14 }}
      exit={{ x: x.get() >= 0 ? 420 : -420, opacity: 0, transition: { duration: 0.28 } }}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[26px] shadow-[0_30px_60px_-30px_rgba(0,0,0,.9)]" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1)' }}>
        <ArtistArt artist={artist} big hideName className="h-full w-full" />
        <div className="absolute left-4 top-4 flex gap-2">
          {artist.rare && <span className="pill pill-accent">★ Headliner</span>}
          <span className="pill bg-black/50 backdrop-blur">{artist.genre}</span>
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-5 pt-24">
          <div className="mb-1 text-[11px] font-extrabold uppercase tracking-[.14em] text-white/70">{stage?.name}</div>
          <div className="h-display mb-3 text-[52px] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.5)]">{artist.name}</div>
          <div className="flex items-center gap-2 text-[13px] font-semibold text-white/85">
            <Music2 size={14} className="text-accent" /> {artist.songs.slice(0, 2).join(' · ') || t('Live set', 'Set live')}
          </div>
          {set && (
            <div className="mt-1 text-[12px] label3">
              {stage?.name} · {set.start}–{set.end}
            </div>
          )}
        </div>
        <motion.div style={{ opacity: likeO }} className="absolute right-5 top-16 rotate-12 rounded-xl border-4 border-accent px-3 py-1 text-[28px] font-black uppercase text-accent">
          {t('Going', 'Merg')}
        </motion.div>
        <motion.div style={{ opacity: nopeO }} className="absolute left-5 top-16 -rotate-12 rounded-xl border-4 border-white/80 px-3 py-1 text-[28px] font-black uppercase text-white/80">
          {t('Skip', 'Sar')}
        </motion.div>
      </div>
    </motion.div>
  )
}

export default function ArtistSwipe() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const e = EVENTS[w.eventId]
  const deck = useMemo(() => [...e.artists].sort((a, b) => Number(!!b.rare) - Number(!!a.rare) || a.name.localeCompare(b.name)), [e.id])
  const [i, setI] = useState(0)
  const likes = me ? me.likes.filter((a) => e.artists.some((x) => x.id === a)).length : 0
  useEffect(() => setI(0), [e.id])

  const decide = (like: boolean) => {
    if (!me) return
    haptic(like ? 18 : 8)
    likeArtist(me.id, deck[i].id, like)
    setI((x) => x + 1)
  }
  const done = likes >= NEED || i >= deck.length
  const finish = () => {
    device.patch({ onboarded: true })
    nav('/app/twin')
  }

  return (
    <div className="flex min-h-full flex-col px-4 pb-6">
      <div className="pt-3">
        <p className="eyebrow">
          {e.brand} · {t('Step 1 of 2 · Artists first', 'Pasul 1 din 2 · Întâi artiștii')}
        </p>
        <h1 className="h-display mt-1 text-[38px]">
          {t('Who are you', 'Pe cine')} <em className="hl">{t('going to see?', 'mergi să vezi?')}</em>
        </h1>
        <div className="mt-3 flex gap-1.5">
          {Array.from({ length: NEED }).map((_, k) => (
            <div key={k} className={cx('h-1.5 flex-1 rounded-full transition-colors', k < likes ? 'bg-accent' : 'bg-white/12')} style={k >= likes ? { background: 'rgba(255,255,255,.12)' } : undefined} />
          ))}
        </div>
        <p className="mt-2 text-[12px] label3">
          {Math.min(likes, NEED)}/{NEED} {t('liked · swipe right on 5 to unlock your festival twin', 'apreciați · swipe dreapta pe 5 ca să-ți descoperi geamănul de festival')}
        </p>
      </div>

      <div className="relative mx-auto mt-4 w-full flex-1" style={{ minHeight: 440, maxHeight: 520 }}>
        <AnimatePresence>
          {!done &&
            deck
              .slice(i, i + 2)
              .reverse()
              .map((a) => <SwipeCard key={a.id} artist={a} top={a.id === deck[i].id} onDone={decide} />)}
        </AnimatePresence>
        {done && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="card-accent absolute inset-0 flex flex-col items-center justify-center rounded-[26px] p-6 text-center">
            <div className="text-[64px]">✦</div>
            <div className="h-display text-[40px]">{t('Your twin is sealed.', 'Geamănul tău e sigilat.')}</div>
            <p className="mt-2 text-[14px] label2">{t('Out of everyone here, one person picked the closest line-up to yours.', 'Dintre toți cei de aici, o singură persoană a ales cel mai apropiat line-up de al tău.')}</p>
            <button className="btn btn-primary btn-l mt-6" onClick={finish}>
              {t('Reveal my festival twin', 'Descoperă-mi geamănul')}
            </button>
          </motion.div>
        )}
      </div>

      {!done && (
        <div className="mt-6 flex items-center justify-center gap-6">
          <button className="btn btn-quiet !h-16 !w-16 !p-0" onClick={() => decide(false)} aria-label="Skip">
            <X size={28} />
          </button>
          <button className="btn btn-primary !h-20 !w-20 !p-0" onClick={() => decide(true)} aria-label="Going">
            <Heart size={32} fill="currentColor" />
          </button>
        </div>
      )}
    </div>
  )
}
