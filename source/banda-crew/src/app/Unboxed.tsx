import { clip } from '../assets'
import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Ticket } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { artistById, crewOf, getUser, presaleClick, useMe } from '../lib/store'
import { ai } from '../lib/ai'
import { EVENTS } from '../data/catalog'
import { useT } from '../lib/i18n'
import { Avatar, BrandLogo, toast } from '../components/ui'
import { toMin } from '../lib/clock'
import { festNow } from '../lib/store'

/** Unboxed in 60 seconds: a 5-card AI story of your night ending in next year's presale. */
export default function Unboxed() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const [i, setI] = useState(0)
  const e = EVENTS[w.eventId]
  const data = useMemo(() => {
    if (!me) return null
    const now = festNow(w)
    const sets = e.sets.filter((s) => me.likes.includes(s.artist) && toMin(s.start) <= now)
    const met = w.met.filter((m) => m.a === me.id || m.b === me.id)
    const drops = w.drops.filter((d) => d.user === me.id)
    const crew = crewOf(me.id, w)
    const headlineDrop = drops[0] ? e.sets.find((s) => s.id === drops[0].setId) : undefined
    const headline = headlineDrop ? `${artistById(headlineDrop.artist)?.name} · ${drops[0].festTime}` : sets[0] ? artistById(sets[0].artist)?.name : undefined
    const story = ai.nightStory({ sets: Math.max(sets.length, 1), drops: drops.length, met: met.length, crew: crew?.name, headline }, t.lang)
    return { sets, met, drops, crew, story }
  }, [me?.id, t.lang])

  useEffect(() => {
    if (i >= 4) return
    const id = setTimeout(() => setI((x) => x + 1), 4200)
    return () => clearTimeout(id)
  }, [i])

  if (!me || !data) return null
  const bgs = e.skin === 'bp' ? [clip('bp', 1), clip('bp', 2), clip('bp', 3), clip('bp', 6), e.hero] : [clip('nb', 1), clip('nb', 4), clip('nb', 5), clip('nb', 3), e.hero]

  return (
    <div className="relative h-full min-h-full bg-black" onClick={(ev) => setI((x) => Math.min(4, x + ((ev.clientX ?? 0) > 120 ? 1 : -1)))}>
      <div className="absolute inset-x-3 top-2 z-20 flex gap-1">
        {[0, 1, 2, 3, 4].map((k) => (
          <div key={k} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
            <motion.div className="h-full bg-white" initial={{ width: 0 }} animate={{ width: k < i ? '100%' : k === i ? '100%' : '0%' }} transition={{ duration: k === i ? 4.2 : 0, ease: 'linear' }} key={k + '-' + i} />
          </div>
        ))}
      </div>
      <button
        className="btn btn-glass btn-icon absolute right-3 top-6 z-20 !h-9 !w-9"
        onClick={(ev) => {
          ev.stopPropagation()
          nav('/app/home')
        }}
      >
        <X size={16} />
      </button>
      <AnimatePresence mode="wait">
        <motion.div key={i} className="absolute inset-0" initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
          <img src={bgs[i]} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/20" />
          <div className="absolute inset-x-5 bottom-24">
            <div className="eyebrow !text-white/80">
              {t('Your night', 'Noaptea ta')} · {i + 1}/5
            </div>
            <div className="h-display mt-2 text-[44px]">{data.story[i]}</div>
            {i === 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {data.sets.slice(0, 5).map((s) => (
                  <span key={s.id} className="pill bg-black/60">
                    {artistById(s.artist)?.name} · {s.start}
                  </span>
                ))}
              </div>
            )}
            {i === 1 && (
              <div className="mt-3 flex -space-x-3">
                {data.met.slice(0, 6).map((m) => (
                  <Avatar key={m.id} user={getUser(m.a === me.id ? m.b : m.a, w)} size={48} className="rounded-full ring-2 ring-black" />
                ))}
              </div>
            )}
            {i === 3 && data.crew && (
              <div className="mt-3 flex -space-x-3">
                {data.crew.members.map((id) => (
                  <Avatar key={id} user={getUser(id, w)} size={48} className="rounded-full ring-2 ring-black" />
                ))}
              </div>
            )}
            {i === 4 && (
              <div className="mt-5" onClick={(ev) => ev.stopPropagation()}>
                <div className="card-accent rounded-card p-4">
                  <BrandLogo size={34} />
                  <div className="mt-2 text-[15px] font-bold">{t.l(e.presale)}</div>
                  <div className="text-[12px] label2">
                    {e.presale.price} · {t('crew presale: 24h before everyone else', 'presale crew: cu 24h înaintea tuturor')}
                  </div>
                  <button
                    className="btn btn-primary mt-3 w-full"
                    onClick={() => {
                      presaleClick(me.id)
                      toast(t('Presale spot saved for your crew ✓', 'Loc la presale salvat pentru crew ✓'), 'ok')
                    }}
                  >
                    <Ticket size={16} /> {t('Lock my presale spot', 'Rezervă-mi locul la presale')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
