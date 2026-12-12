import { Link, useNavigate } from 'react-router-dom'
import { Zap, Users, Lightbulb, Stamp, Sparkles, ChevronRight, Gift, MessageCircleHeart, Moon } from 'lucide-react'
import { artistById, crewOf, festNow, getUser, matchesOf, useMe } from '../lib/store'
import { EVENTS } from '../data/catalog'
import { statusOf, toMin, inMin } from '../lib/clock'
import { useT } from '../lib/i18n'
import { Avatar, BrandLogo, cx, Section, useNow, Aurora } from '../components/ui'

export default function Home() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  useNow(5000)
  if (!me) return null
  const e = EVENTS[w.eventId]
  const now = festNow(w)
  const liked = new Set(me.likes)
  const sets = [...e.sets].sort((a, b) => toMin(a.start) - toMin(b.start))
  const live = sets.filter((s) => statusOf(s.start, s.end, now) === 'live')
  const mine = sets.filter((s) => liked.has(s.artist) && toMin(s.end) > now)
  const twin = w.twins[me.id]
  const twinUser = getUser(twin?.twinId, w)
  const crew = crewOf(me.id, w)
  const matches = matchesOf(me.id, w)
  const packs = w.packs[me.id]?.available ?? 0
  const nextDrop = sets.filter((s) => s.dropAt && toMin(s.dropAt) > now).sort((a, b) => toMin(a.dropAt!) - toMin(b.dropAt!))[0]
  const meetups = w.meetups.filter((m) => m.status !== 'met' && matches.some((x) => x.id === m.matchId))
  const goingCount = (artistId: string) => 1200 + Math.floor(((artistId.charCodeAt(0) * 97 + artistId.length * 331) % 4000) + 0)

  return (
    <div>
      {/* Hero */}
      <div className="relative h-[300px] overflow-hidden">
        <img src={e.hero} className="absolute inset-0 h-full w-full object-cover" alt="" style={{ transform: 'scale(1.08)' }} />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(rgba(5,5,5,.5) 0%, rgba(5,5,5,0) 30%, rgba(5,5,5,.2) 55%, rgb(var(--bg)) 100%)' }} />
        <Aurora />
        <div className="absolute left-4 right-4 top-3 flex items-center justify-between">
          <BrandLogo size={36} />
          <Link to="/app/me">
            <Avatar user={me} size={38} ring />
          </Link>
        </div>
        <div className="absolute bottom-3 left-4 right-4">
          <p className="eyebrow flex items-center gap-2 !text-white/80">
            <span className="tri" /> {t.l(e.day)}
          </p>
          <h1 className="h-display mt-1 text-[46px]">
            {t('Hey', 'Salut')} {me.name}, <em className="hl">{t('tonight', 'diseară')}</em>
          </h1>
        </div>
      </div>

      {/* Live strip */}
      <div className="flex gap-2 overflow-x-auto px-4 pb-1">
        {live.map((s) => {
          const a = artistById(s.artist)!
          const st = e.stages.find((x) => x.id === s.stage)!
          return (
            <div key={s.id} className="card flex shrink-0 items-center gap-2 py-2 pl-3 pr-4">
              <span className="live-dot" />
              <div>
                <div className="text-[13px] font-bold leading-tight">{a.name}</div>
                <div className="text-[10px] label3">
                  {st.name} · {t('live', 'live')}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Primary actions */}
      <div className="mt-4 grid grid-cols-2 gap-2 px-4">
        <button onClick={() => nav('/app/people')} className="card-accent col-span-2 flex items-center gap-3 rounded-card p-4 text-left active:scale-[.99]">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accentfg">
            <Users size={22} />
          </div>
          <div className="flex-1">
            <div className="h-display text-[24px]">{t('Meet people going to your sets', 'Cunoaște oameni care merg la seturile tale')}</div>
            <div className="text-[12px] label2">
              {me.band === 'minor' ? t('Under-18: only people your age you met in person', 'Sub 18: doar oameni de vârsta ta cunoscuți în persoană') : t('Solo or with your crew · AI breaks the ice', 'Solo sau cu crew-ul · AI-ul sparge gheața')}
            </div>
          </div>
          <ChevronRight className="text-accent" />
        </button>
        <Link to="/app/packs" className="card flex flex-col gap-2 p-4">
          <Gift className="text-accent" size={20} />
          <div className="text-[15px] font-bold leading-tight">{t('Lineup Packs', 'Pachete Line-up')}</div>
          <div className="text-[11px] label3">{packs > 0 ? `${packs} ${t('pack ready to tear', 'pachet de deschis')}` : t('Trade face to face', 'Schimbă față în față')}</div>
        </Link>
        <Link to="/app/totems" className="card flex flex-col gap-2 p-4">
          <Lightbulb className="text-accent" size={20} />
          <div className="text-[15px] font-bold leading-tight">{t('Meet at the Light', 'Ne vedem la Lumină')}</div>
          <div className="text-[11px] label3">{meetups.length ? `${meetups.length} ${t('meetup planned', 'întâlnire planificată')}` : t('8 lit, staffed totems', '8 totemuri luminate')}</div>
        </Link>
        <Link to="/app/passport" className="card flex flex-col gap-2 p-4">
          <Stamp className="text-accent" size={20} />
          <div className="text-[15px] font-bold leading-tight">{t('Season Passport', 'Pașaport de sezon')}</div>
          <div className="text-[11px] label3">
            {(w.stamps[me.id] ?? []).length} {t('stamps', 'ștampile')}
          </div>
        </Link>
        <Link to="/app/unboxed" className="card flex flex-col gap-2 p-4">
          <Moon className="text-accent" size={20} />
          <div className="text-[15px] font-bold leading-tight">{t('Unbox my night', 'Rezumatul nopții')}</div>
          <div className="text-[11px] label3">{t('5-card AI story', 'Poveste AI în 5 cărți')}</div>
        </Link>
      </div>

      {/* Next drop */}
      {nextDrop && (
        <div className="mx-4 mt-3 flex items-center gap-3 rounded-card p-4" style={{ background: 'linear-gradient(90deg, rgb(var(--accent) / .16), transparent)', boxShadow: 'inset 0 0 0 1px rgb(var(--accent) / .3)' }}>
          <Zap className="text-accent" />
          <div className="flex-1 text-[13px]">
            <div className="font-bold">
              {t('Next Drop Sync', 'Următorul Drop Sync')}: {artistById(nextDrop.artist)?.name}
              {nextDrop.dropSong ? ` · “${nextDrop.dropSong}”` : ''}
            </div>
            <div className="label3">
              {nextDrop.dropAt} · {t('in', 'în')} {inMin(nextDrop.dropAt!, now)} min · {t('keep the app open, your phone becomes a pixel', 'ține aplicația deschisă, telefonul tău devine pixel')}
            </div>
          </div>
        </div>
      )}

      {/* Twin */}
      {twinUser && (
        <Section title={t('Your twin', 'Geamănul tău')}>
          <div className="mx-4 card flex items-center gap-3 p-3">
            <Avatar user={twinUser} size={52} />
            <div className="min-w-0 flex-1">
              <div className="font-bold">{twinUser.name}</div>
              <div className="truncate text-[12px] label3">
                {twin?.gift ? `🎁 “${twin.gift.song}” · ${artistById(twin.gift.artist)?.name}` : twinUser.from}
              </div>
            </div>
            {matches.find((m) => m.a === twinUser.id || m.b === twinUser.id) ? (
              <button className="btn btn-quiet btn-s" onClick={() => nav(`/app/chat/${matches.find((m) => m.a === twinUser.id || m.b === twinUser.id)!.id}`)}>
                <MessageCircleHeart size={14} /> Chat
              </button>
            ) : (
              <span className="pill">{t('twin', 'geamăn')}</span>
            )}
          </div>
        </Section>
      )}

      {/* My timetable */}
      <Section title={t('Your sets', 'Seturile tale')} action={<span className="text-[12px] label3">{mine.length}</span>}>
        <div className="space-y-2 px-4">
          {mine.slice(0, 6).map((s) => {
            const a = artistById(s.artist)!
            const st = e.stages.find((x) => x.id === s.stage)!
            const status = statusOf(s.start, s.end, now)
            return (
              <div key={s.id} className={cx('card flex items-center gap-3 p-3', status === 'live' && 'card-accent')}>
                <div className="w-12 text-center">
                  <div className="h-display text-[20px]">{s.start}</div>
                  <div className="text-[9px] font-bold uppercase label3">{st.short}</div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold">{a.name}</div>
                  <div className="text-[11px] label3">
                    {goingCount(a.id).toLocaleString()} {t('going', 'merg')} · {me.band === 'minor' ? '' : `${3 + (a.name.length % 6)} ${t('matches going', 'match-uri merg')}`}
                  </div>
                </div>
                {status === 'live' ? <span className="pill pill-accent">Live</span> : <span className="text-[11px] font-bold label2">{inMin(s.start, now)}′</span>}
              </div>
            )
          })}
          {!mine.length && <div className="card p-4 text-[13px] label2">{t('Swipe more artists to build your timetable.', 'Dă swipe la mai mulți artiști ca să-ți faci programul.')}</div>}
        </div>
      </Section>

      {/* Crew */}
      <Section title={t('Your crew', 'Crew-ul tău')}>
        <Link to="/app/reel" className="mx-4 card flex items-center gap-3 p-4">
          {crew ? (
            <>
              <div className="flex -space-x-3">
                {crew.members.slice(0, 4).map((id) => (
                  <Avatar key={id} user={getUser(id, w)} size={40} className="ring-2 ring-bg rounded-full" />
                ))}
              </div>
              <div className="flex-1">
                <div className="font-bold">{crew.name}</div>
                <div className="text-[12px] label3">
                  {crew.members.length} {t('members · make tonight’s Crew Reel', 'membri · faceți Crew Reel-ul de diseară')}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface3">
                <Sparkles size={18} className="text-accent" />
              </div>
              <div className="flex-1">
                <div className="font-bold">{t('Form a crew by touch', 'Formează un crew prin atingere')}</div>
                <div className="text-[12px] label3">{t('Phone to wristband → same colour → crew', 'Telefon la brățară → aceeași culoare → crew')}</div>
              </div>
            </>
          )}
          <ChevronRight size={18} className="label3" />
        </Link>
      </Section>

      <Link to="/app/dedicatie" className="mx-4 mb-4 mt-6 flex items-center justify-between rounded-card border border-dashed p-4 text-[12px] hair label2">
        <span>
          <b className="text-white">Dedicație</b> · {t('Labs · Plan B', 'Labs · Plan B')}
        </span>
        <ChevronRight size={16} />
      </Link>
    </div>
  )
}
