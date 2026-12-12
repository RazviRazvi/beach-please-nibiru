import { useState } from 'react'
import { motion } from 'framer-motion'
import { Lightbulb, MapPin, ShieldCheck, ScanLine, CheckCircle2 } from 'lucide-react'
import { getUser, otherOf, totemCheckIn, useMe } from '../lib/store'
import { EVENTS } from '../data/catalog'
import { useT } from '../lib/i18n'
import { Avatar, cx, Sheet, TopBar, toast, PhonePortal } from '../components/ui'
import { blip, haptic } from '../lib/audio'

/** Meet at the Light: numbered, lit, staffed/sponsored totems. Check-in via totem QR = zero GPS. */
export default function Totems() {
  const t = useT()
  const { me, w } = useMe()
  const [beacon, setBeacon] = useState<string | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  if (!me) return null
  const e = EVENTS[w.eventId]
  const myMeetups = w.meetups.filter((m) => {
    const match = w.matches.find((x) => x.id === m.matchId)
    return match && (match.a === me.id || match.b === me.id)
  })
  const active = myMeetups.filter((m) => m.status !== 'met')
  const totem = e.totems.find((x) => x.id === sel)

  const checkIn = (n: number) => {
    const mu = totemCheckIn(me.id, n)
    haptic([30, 30, 30])
    blip(880, 0.15)
    if (mu?.status === 'met') toast(t('You found each other ✓ Met for real + bonus pack', 'V-ați găsit ✓ Cunoscuți pe bune + pachet bonus'), 'ok')
    else toast(`${t("I'm here", 'Sunt aici')} · #${n}`, 'ok')
    setSel(null)
  }

  return (
    <div>
      <TopBar back title={<span className="h-display text-[22px]">{t('Meet at the Light', 'Ne vedem la Lumină')}</span>} />
      {/* Map */}
      <div className="relative mx-4 mt-4 aspect-[4/5] overflow-hidden rounded-card bg-surface" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
        <div className="absolute inset-0 opacity-25" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
        {/* sea */}
        <div className="absolute inset-y-0 left-0 w-[14%]" style={{ background: 'linear-gradient(90deg, rgba(0,120,255,.35), transparent)' }} />
        <div className="absolute left-2 top-1/2 -rotate-90 text-[9px] font-black tracking-[.3em] text-white/40">BLACK SEA</div>
        {/* stages */}
        {e.stages.map((s, i) => {
          const pos = [
            { x: 50, y: 8 },
            { x: 22, y: 30 },
            { x: 80, y: 28 },
          ][i]
          return (
            <div key={s.id} className="absolute -translate-x-1/2 rounded-lg bg-white/10 px-2 py-1 text-[9px] font-black uppercase tracking-[.1em]" style={{ left: `${pos.x}%`, top: `${pos.y}%` }}>
              {s.name}
            </div>
          )
        })}
        {e.totems.map((x) => {
          const mu = active.find((m) => m.totem === x.id)
          return (
            <button key={x.id} onClick={() => setSel(x.id)} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x.x}%`, top: `${x.y}%` }}>
              {mu && <motion.span className="absolute inset-0 -m-3 rounded-full" style={{ background: mu.color }} animate={{ scale: [1, 1.8], opacity: [0.7, 0] }} transition={{ repeat: Infinity, duration: 1.4 }} />}
              <span className={cx('relative flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-black', mu ? 'text-black' : 'bg-surface3 text-white')} style={mu ? { background: mu.color, boxShadow: `0 0 20px ${mu.color}` } : { boxShadow: '0 0 0 2px rgb(var(--accent) / .7), 0 0 14px rgb(var(--accent) / .5)' }}>
                {x.id}
              </span>
            </button>
          )
        })}
        <div className="absolute bottom-2 right-3 text-[9px] label3">{t('No GPS: check in by scanning the totem', 'Fără GPS: check-in prin scanarea totemului')}</div>
      </div>

      {/* Active meetups */}
      <div className="mt-5 px-4">
        <div className="eyebrow mb-2">{t('Your meetups', 'Întâlnirile tale')}</div>
        {myMeetups.length === 0 && <div className="card p-4 text-[13px] label2">{t('Match with someone and the AI picks a totem, a minute and a shared colour for you both.', 'Fă match și AI-ul alege un totem, un minut și o culoare comună pentru amândoi.')}</div>}
        <div className="space-y-2">
          {myMeetups.map((m) => {
            const match = w.matches.find((x) => x.id === m.matchId)!
            const other = getUser(otherOf(match, me.id), w)
            const tt = e.totems.find((x) => x.id === m.totem)
            return (
              <div key={m.id} className="card overflow-hidden">
                <div className="flex items-center gap-3 p-3" style={{ background: `linear-gradient(90deg, ${m.color}26, transparent)` }}>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full text-[16px] font-black text-black" style={{ background: m.color, boxShadow: `0 0 20px ${m.color}` }}>
                    {m.totem}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">
                      {tt?.name} · {m.minute}
                    </div>
                    <div className="flex items-center gap-1.5 text-[12px] label3">
                      <Avatar user={other} size={16} /> {other?.name} · {m.status === 'met' ? '✓ ' + t('met', 'întâlniți') : m.arrivals[me.id] ? t('you’re here, waiting', 'ești aici, aștepți') : m.status}
                    </div>
                  </div>
                  {m.status === 'met' ? (
                    <CheckCircle2 className="text-accent" />
                  ) : (
                    <button className="btn btn-primary btn-s" onClick={() => setBeacon(m.color)}>
                      <Lightbulb size={13} /> {t('Beacon', 'Far')}
                    </button>
                  )}
                </div>
                {m.status !== 'met' && (
                  <div className="flex gap-2 px-3 pb-3">
                    <button className="btn btn-quiet btn-s flex-1" onClick={() => checkIn(m.totem)}>
                      <ScanLine size={13} /> {t("Scan totem · I'm here", 'Scanează totemul · Sunt aici')}
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Totem list */}
      <div className="mt-5 px-4 pb-6">
        <div className="eyebrow mb-2">{t('All totems', 'Toate totemurile')}</div>
        <div className="space-y-1.5">
          {e.totems.map((x) => (
            <button key={x.id} onClick={() => setSel(x.id)} className="card flex w-full items-center gap-3 p-3 text-left">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface3 text-[12px] font-black">{x.id}</span>
              <div className="flex-1">
                <div className="text-[14px] font-bold">{x.name}</div>
                <div className="text-[11px] label3">
                  {e.stages.find((s) => s.id === x.near)?.name} · {x.staffed ? t('staffed', 'cu staff') : t('lit', 'luminat')}
                  {x.sponsor ? ` · ${x.sponsor}` : ''}
                </div>
              </div>
              {x.staffed && <ShieldCheck size={16} className="text-accent" />}
            </button>
          ))}
        </div>
      </div>

      <Sheet open={!!totem} onClose={() => setSel(null)} title={`Totem #${totem?.id}`}>
        {totem && (
          <div className="pb-4">
            <div className="h-display text-[30px]">{totem.name}</div>
            <div className="mt-1 text-[13px] label2">
              <MapPin size={13} className="mr-1 inline" />
              {e.stages.find((s) => s.id === totem.near)?.name} · {totem.staffed ? t('Staffed by festival safety team', 'Cu staff de siguranță') : t('Lit public meeting point', 'Punct de întâlnire public, luminat')}
            </div>
            {totem.sponsor && <div className="mt-3 pill">{t('Lit by', 'Luminat de')} {totem.sponsor}</div>}
            <button className="btn btn-primary btn-l mt-5 w-full" onClick={() => checkIn(totem.id)}>
              <ScanLine size={18} /> {t("Scan totem QR · I'm here", 'Scanează QR · Sunt aici')}
            </button>
          </div>
        )}
      </Sheet>

      {/* Beacon: full-screen shared colour to find each other in the crowd */}
      <PhonePortal>
      {beacon && (
        <motion.button className="absolute inset-0 z-[90] flex flex-col items-center justify-center" style={{ background: beacon }} initial={{ opacity: 0 }} animate={{ opacity: [1, 0.75, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} onClick={() => setBeacon(null)}>
          <div className="h-display text-[48px] text-black">{t('Hold it up', 'Ridică-l sus')}</div>
          <div className="mt-2 text-[14px] font-bold text-black/70">{t('They see the same colour. Tap to close.', 'Ei văd aceeași culoare. Atinge ca să închizi.')}</div>
        </motion.button>
      )}
      </PhonePortal>
    </div>
  )
}
