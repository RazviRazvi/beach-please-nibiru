import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Gift, MapPin, Music2, Sparkles } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { artistById, computeTwin, device, saveTwin, swipePerson, useMe, canConnect } from '../lib/store'
import { EVENTS } from '../data/catalog'
import { useT } from '../lib/i18n'
import { Avatar, cx, toast } from '../components/ui'
import { blip, haptic } from '../lib/audio'

export default function TwinReveal() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const e = EVENTS[w.eventId]
  const res = useMemo(() => (me ? computeTwin(me, w) : null), [me?.id, me?.likes.length])
  const [flipped, setFlipped] = useState(false)

  if (!me) return null
  const twin = res?.twin
  const minor = me.band === 'minor'
  const connectable = twin ? canConnect(me, twin, w) : false

  const flip = () => {
    if (flipped || !res) return
    haptic([20, 50, 60])
    blip(660, 0.1)
    setTimeout(() => blip(990, 0.2), 120)
    setFlipped(true)
    saveTwin(me.id, res.twin.id, res.gift, res.sharedSet?.id)
  }
  const finish = (say: boolean) => {
    device.patch({ seenTwin: true })
    if (say && twin && connectable) {
      // A wave, not an open door: the chat only exists once the twin waves back.
      const m = swipePerson(me.id, twin.id, 'like')
      if (m) return nav(`/app/chat/${m.id}`)
      toast(`${t('Wave sent to', 'Salut trimis către')} ${twin.name}. ${t('Chat opens if they wave back.', 'Chat-ul se deschide dacă îți răspunde.')}`, 'info')
    }
    nav('/app/home')
  }
  const stage = res?.sharedSet ? e.stages.find((s) => s.id === res.sharedSet!.stage) : undefined

  return (
    <div className="flex min-h-full flex-col items-center px-5 pb-8 pt-3">
      <p className="eyebrow">{t('Step 2 of 2 · Twin Reveal', 'Pasul 2 din 2 · Twin Reveal')}</p>
      <h1 className="h-display mt-1 text-center text-[38px]">
        {t('Your festival', 'Geamănul tău de')} <em className="hl">{t('twin', 'festival')}</em>
      </h1>
      <p className="mt-1 text-center text-[13px] label2">{t('Not a swipe deck. One person, sealed until you flip.', 'Nu e un deck de swipe. O singură persoană, sigilată până întorci cartea.')}</p>

      <div className="mt-6 w-full max-w-[320px]" style={{ perspective: 1200 }}>
        <motion.div className="relative h-[430px] w-full" style={{ transformStyle: 'preserve-3d' }} animate={{ rotateY: flipped ? 180 : 0 }} transition={{ duration: 0.9, ease: [0.23, 1, 0.32, 1] }} onClick={flip}>
          {/* Sealed side */}
          <div className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[26px] bg-surface" style={{ backfaceVisibility: 'hidden', boxShadow: 'inset 0 0 0 1px rgb(var(--accent) / .5), 0 30px 60px -20px rgb(var(--accent) / .35)' }}>
            <div className="holo" />
            <div className="holo-sparkle" />
            <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.8 }} className="relative flex h-28 w-28 items-center justify-center rounded-full bg-accent text-accentfg">
              <Sparkles size={48} />
            </motion.div>
            <div className="h-display relative mt-6 text-[30px]">{t('Sealed', 'Sigilat')}</div>
            <div className="relative mt-1 text-[13px] label2">{t('Tap to flip', 'Atinge ca să întorci')}</div>
            <div className="absolute bottom-5 font-mono text-[10px] label3">MATCHED ON {me.likes.length} ARTISTS · {Object.keys(w.users).length + 16} PEOPLE SCANNED</div>
          </div>

          {/* Revealed side */}
          <div className="card-accent absolute inset-0 overflow-hidden rounded-[26px] p-5" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
            {twin ? (
              <div className="flex h-full flex-col">
                <div className="flex items-center gap-3">
                  <Avatar user={twin} size={68} ring />
                  <div className="min-w-0">
                    <div className="h-display text-[34px]">{twin.name}</div>
                    <div className="text-[12px] label2">
                      {twin.age} · {twin.from}
                    </div>
                  </div>
                  <div className="ml-auto text-right">
                    <div className="h-display text-[34px] text-accent">{res!.score}%</div>
                    <div className="text-[10px] font-bold uppercase label3">twin</div>
                  </div>
                </div>
                <div className="mt-4 eyebrow">{t('Shared artists', 'Artiști comuni')}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {res!.shared.length ? res!.shared.map((a) => <span key={a} className="pill pill-outline">{artistById(a)?.name}</span>) : <span className="text-[12px] label3">{t('Different taste: opposites attract', 'Gusturi diferite: contrastele se atrag')}</span>}
                </div>
                {res!.sharedSet && (
                  <div className="mt-4 flex items-start gap-2 rounded-2xl bg-black/30 p-3">
                    <MapPin size={16} className="mt-0.5 text-accent" />
                    <div className="text-[13px]">
                      <div className="font-bold">
                        {t('Shared set', 'Set comun')}: {artistById(res!.sharedSet.artist)?.name}
                      </div>
                      <div className="label3">
                        {stage?.name} · {res!.sharedSet.start}
                      </div>
                    </div>
                  </div>
                )}
                {res!.gift && (
                  <div className="mt-3 flex items-start gap-2 rounded-2xl bg-black/30 p-3">
                    <Gift size={16} className="mt-0.5 text-accent" />
                    <div className="text-[13px]">
                      <div className="font-bold">{t('Gift song from', 'Piesă cadou de la')} {twin.name}</div>
                      <div className="label2">
                        <Music2 size={12} className="mr-1 inline" />“{res!.gift.song}” · {artistById(res!.gift.artist)?.name}
                      </div>
                      <div className="text-[11px] label3">{t('They picked it. You didn’t. Yet.', 'Ei au ales-o. Tu nu. Încă.')}</div>
                    </div>
                  </div>
                )}
                {minor && !connectable && <div className="mt-auto rounded-xl bg-accent3/15 p-3 text-[12px] text-accent3">{t('Under-18 mode: to chat, scan each other in person first.', 'Mod sub 18: ca să vorbiți, scanați-vă întâi în persoană.')}</div>}
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="h-display text-[30px]">{t('Twin incoming', 'Geamănul vine')}</div>
                <p className="mt-2 text-[13px] label2">{t('Not enough people in your age band yet. We will ping you.', 'Încă nu sunt destui oameni de vârsta ta. Te anunțăm.')}</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      <div className={cx('mt-6 flex w-full max-w-[320px] flex-col gap-2 transition-opacity', flipped ? 'opacity-100' : 'pointer-events-none opacity-0')}>
        {connectable && (
          <button className="btn btn-primary btn-l w-full" onClick={() => finish(true)}>
            {t('Say hi to', 'Salută-l pe')} {twin?.name}
          </button>
        )}
        <button className="btn btn-quiet w-full" onClick={() => finish(false)}>
          {t('Go to tonight', 'Mergi la diseară')}
        </button>
      </div>
    </div>
  )
}
