import { useNavigate } from 'react-router-dom'
import { Hand, Lock, MapPin, MessageCircle, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { artistById, canWave, festNow, incomingWaves, matchesOf, swipePerson, useMe, wavePolicyOf, type Match, type User } from '../lib/store'
import { EVENTS, type FestEvent, type SetSlot } from '../data/catalog'
import { toMin } from '../lib/clock'
import { ai } from '../lib/ai'
import { useT } from '../lib/i18n'
import { Avatar, Sheet, toast } from '../components/ui'
import { blip, haptic } from '../lib/audio'

/** The set a person plans to be at around `at`: one they liked that is on, or starts within 40 minutes. */
export function planOf(p: Pick<User, 'likes'>, e: FestEvent, at: number): SetSlot | undefined {
  return e.sets
    .filter((s) => p.likes.includes(s.artist) && at < toMin(s.end) && toMin(s.start) - at <= 40)
    .sort((a, b) => toMin(a.start) - toMin(b.start))[0]
}

/**
 * Wave: the one way to reach out to someone, and only ever a request. No chat exists and
 * no message can be sent until the other person waves back, your twin included
 * (see `swipePerson`). The seeded demo profiles answer straight away; real people choose.
 */
export function useWave() {
  const t = useT()
  const { me, w } = useMe()
  return (p: User): Match | null => {
    if (!me) return null
    haptic(18)
    const m = swipePerson(me.id, p.id, 'like')
    if (m) {
      blip(880, 0.1)
      setTimeout(() => blip(1320, 0.15), 100)
      toast(`${p.name} ${t('waved back. Chat is open.', 'ți-a răspuns. Chat-ul e deschis.')}`, 'ok')
    } else toast(`${t('Wave sent to', 'Salut trimis către')} ${p.name}. ${t('Chat opens if they wave back.', 'Chat-ul se deschide dacă îți răspunde.')}`, 'info')
    return m
  }
}

/** Bottom sheet for one person: who they are, what you share, where they're heading, and Wave or Open chat. */
export default function PersonSheet({ person, onClose, at }: { person?: User; onClose: () => void; at?: number }) {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const wave = useWave()
  if (!me) return null
  const e = EVENTS[w.eventId]
  const when = at ?? festNow(w)
  const isTwin = !!person && w.twins[me.id]?.twinId === person.id
  return (
    <Sheet open={!!person} onClose={onClose} title={isTwin ? t('Your festival twin', 'Geamănul tău de festival') : t('Going to your sets', 'Merge la seturile tale')}>
      {person &&
        (() => {
          const p = person
          const m = matchesOf(me.id, w).find((x) => x.a === p.id || x.b === p.id)
          const cg = ai.commonGround(me, p, w, t.lang)
          const plan = planOf(p, e, when)
          const mu = m ? w.meetups.find((x) => x.matchId === m.id && x.status !== 'met' && x.event === w.eventId) : undefined
          const waved = w.swipes[me.id]?.[p.id] === 'like'
          const wavedAtMe = !m && incomingWaves(me, w).some((u) => u.id === p.id)
          const allowed = canWave(me, p, w)
          const policy = wavePolicyOf(p)
          return (
            <div className="pb-4">
              <div className="flex gap-4">
                {p.photo ? <img src={p.photo} alt={p.name} className="h-[132px] w-[104px] shrink-0 rounded-[20px] object-cover" /> : <Avatar user={p} size={104} />}
                <div className="min-w-0 flex-1">
                  <div className="h-display text-[42px]">
                    {p.name}, {p.age}
                  </div>
                  <div className="mt-1 text-[12px] label2">{p.from}</div>
                  <div className="mt-2 flex items-center gap-1.5 text-[12px] text-accent">
                    <ShieldCheck size={14} /> {t('Wristband verified', 'Brățară verificată')}
                  </div>
                  {p.crew && (
                    <span className="pill mt-2">
                      <Users size={11} /> {p.crew.name} · {p.crew.size}
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-3 text-[14px] label2">{t.l(p.bio)}</p>
              <div className="mt-4 rounded-2xl bg-surface2 p-3">
                <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[.12em] text-accent">
                  <Sparkles size={12} /> {t('What you have in common', 'Ce aveți în comun')} · {cg.score}%
                </div>
                <ul className="space-y-1 text-[13px] leading-snug">
                  {cg.bullets.slice(0, 3).map((b) => (
                    <li key={b} className="flex gap-1.5">
                      <span className="tri mt-1 shrink-0" style={{ width: 8, height: 7 }} />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-4 flex items-center gap-2 text-[13px] font-semibold">
                <MapPin size={15} className="text-accent" />
                {mu ? `Totem #${mu.totem} · ${mu.minute}` : plan ? `${t('Heading to', 'Merge la')} ${artistById(plan.artist)?.name} · ${plan.start}` : t('No set planned at this hour', 'Niciun set planificat la ora asta')}
              </div>
              {m ? (
                <button className="btn btn-primary btn-l mt-5 w-full" onClick={() => nav(`/app/chat/${m.id}`)}>
                  <MessageCircle size={18} /> {t('Open chat', 'Deschide chat-ul')}
                </button>
              ) : waved ? (
                <button className="btn btn-quiet btn-l mt-5 w-full" disabled>
                  {t('Wave sent', 'Salut trimis')}
                </button>
              ) : wavedAtMe ? (
                <>
                  <p className="mt-5 text-[13px] font-bold text-accent">
                    {p.name} {t('waved at you', 'te-a salutat')}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button className="btn btn-primary btn-l flex-[2]" onClick={() => wave(p)}>
                      <Hand size={18} /> {t('Wave back', 'Salută înapoi')}
                    </button>
                    <button className="btn btn-quiet btn-l flex-1" onClick={() => { swipePerson(me.id, p.id, 'pass'); onClose() }}>
                      {t('Not now', 'Nu acum')}
                    </button>
                  </div>
                </>
              ) : !allowed ? (
                <>
                  <p className="mt-5 flex gap-2 rounded-2xl bg-surface2 p-3 text-[13px] label2">
                    <Lock size={16} className="mt-0.5 shrink-0 text-accent" />
                    {policy === 'met'
                      ? `${p.name} ${t('only takes waves from people they’ve met. Tap wristbands when you see them.', 'primește saluturi doar de la oameni cunoscuți. Atingeți brățările când vă vedeți.')}`
                      : policy === 'feed'
                        ? `${p.name} ${t('takes waves from people they’ve said Me too with. Answer one of their notes first.', 'primește saluturi de la oameni cu care a zis „Și eu”. Răspunde întâi la o notă de-a lor.')}`
                        : `${p.name} ${t('isn’t taking waves right now.', 'nu primește saluturi acum.')}`}
                  </p>
                  {policy !== 'nobody' && (
                    <button className="btn btn-quiet btn-l mt-3 w-full" onClick={() => { onClose(); nav(policy === 'met' ? '/app/scan' : '/app/people') }}>
                      {policy === 'met' ? t('Tap a wristband', 'Atinge o brățară') : t('Open the feed', 'Deschide feed-ul')}
                    </button>
                  )}
                </>
              ) : (
                <button className="btn btn-primary btn-l mt-5 w-full" onClick={() => wave(p)}>
                  <Hand size={18} /> {t('Wave', 'Salută')}
                </button>
              )}
              {!m && <p className="mt-3 text-center text-[11px] label3">{t('Nobody can message you until you have both waved.', 'Nimeni nu îți poate scrie până nu v-ați salutat amândoi.')}</p>}
            </div>
          )
        })()}
    </Sheet>
  )
}
