import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { LayoutGrid, MapPin, MessageCircle, ScanLine, ShieldCheck, Zap } from 'lucide-react'
import { artistById, canConnect, discover, festNow, getUser, hash, incomingWaves, likeArtist, matchesOf, otherOf, toggleJoin, totemCheckIn, useMe, type Match, type Meetup, type User } from '../lib/store'
import { EVENTS, type FestEvent, type SetSlot, type Stage, type Totem } from '../data/catalog'
import { fmt, toMin } from '../lib/clock'
import { useT } from '../lib/i18n'
import { ArtistArt, Avatar, BrandLogo, cx, Sheet, toast, useNow } from '../components/ui'
import { blip, haptic } from '../lib/audio'
import PersonSheet, { planOf } from './PersonSheet'
import { buildFeed } from './feed'

/**
 * Radar home: the festival as a live schematic.
 * Stages are circles sized by crowd, totems are numbered diamonds, and the people you
 * know sit where they plan to be. Positions come from plans (liked sets) and totem
 * meetups, never from GPS. The scrubber replays the same picture for later tonight.
 */

const MAP_H = 430
const STAGE_POS = [
  { x: 0.5, y: 0.22 },
  { x: 0.22, y: 0.63 },
  { x: 0.78, y: 0.63 },
]
const SPRING = { type: 'spring' as const, damping: 26, stiffness: 190 }

// Same demo formula as the classic home, so "going" numbers agree across screens.
const going = (artistId: string) => 1200 + ((artistId.charCodeAt(0) * 97 + artistId.length * 331) % 4000)

function slotAt(e: FestEvent, stageId: string, at: number) {
  const sets = e.sets.filter((s) => s.stage === stageId).sort((a, b) => toMin(a.start) - toMin(b.start))
  const live = sets.find((s) => toMin(s.start) <= at && at < toMin(s.end))
  const next = sets.find((s) => toMin(s.start) > at)
  return { live, next, sets }
}

function crowdAt(e: FestEvent, stageId: string, at: number) {
  const { live, next } = slotAt(e, stageId, at)
  if (live) return going(live.artist)
  if (next) {
    const mins = toMin(next.start) - at
    if (mins <= 45) return Math.round(going(next.artist) * Math.max(0.2, 1 - mins / 60))
    return 180 + Math.round(hash(stageId + 'idle') * 220)
  }
  return 90
}

const diam = (crowd: number) => Math.max(68, Math.min(172, 56 + Math.sqrt(crowd) * 1.6))

interface Circle {
  stage: Stage
  cx: number
  cy: number
  d: number
  crowd: number
  slot?: SetSlot
  live: boolean
}

function placeTotem(t: Totem, circles: Circle[], W: number) {
  let x = (t.x / 100) * W
  let y = (t.y / 100) * MAP_H
  for (const c of circles) {
    const dx = x - c.cx
    const dy = y - c.cy
    const dist = Math.hypot(dx, dy)
    const min = c.d / 2 + 20
    if (dist < min) {
      // A totem that sits on a stage is pushed to its edge, towards the middle of the map when it is near the centre.
      const ang = dist < (c.d / 2) * 0.6 ? Math.atan2(MAP_H / 2 - c.cy, W / 2 - c.cx) : Math.atan2(dy, dx)
      x = c.cx + Math.cos(ang) * min
      y = c.cy + Math.sin(ang) * min
    }
  }
  return { x: Math.max(18, Math.min(W - 18, x)), y: Math.max(18, Math.min(MAP_H - 18, y)) }
}

type Sel = { k: 'stage'; id: string } | { k: 'person'; id: string } | { k: 'totem'; id: number } | null

export default function Radar() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  useNow(5000)
  const mapRef = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(358)
  const [pick, setPick] = useState<number | null>(null) // scrubbed festival minute, null = live
  const [sel, setSel] = useState<Sel>(null)

  useLayoutEffect(() => {
    const el = mapRef.current
    if (!el) return
    const read = () => setW(el.clientWidth || 358)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  if (!me) return null
  const e = EVENTS[w.eventId]
  const now = festNow(w)
  const at = pick ?? now
  const minor = me.band === 'minor'

  /* ------------------------------------------------------------ people */
  const matches = matchesOf(me.id, w)
  const matchOf = (id: string): Match | undefined => matches.find((m) => m.a === id || m.b === id)
  const twin = w.twins[me.id]
  const twinUser = getUser(twin?.twinId, w)
  const known: User[] = []
  for (const m of matches) {
    const o = getUser(otherOf(m, me.id), w)
    if (o && !known.some((k) => k.id === o.id)) known.push(o)
  }
  if (twinUser && canConnect(me, twinUser, w) && !known.some((k) => k.id === twinUser.id)) known.push(twinUser)
  const meetups: Meetup[] = w.meetups.filter((mu) => mu.status !== 'met' && mu.event === w.eventId && matches.some((m) => m.id === mu.matchId))
  const meetupWith = (id: string) => meetups.find((mu) => matchOf(id)?.id === mu.matchId)

  /* ------------------------------------------------------------ layout */
  const circles: Circle[] = e.stages.slice(0, 3).map((stage, i) => {
    const { live, next } = slotAt(e, stage.id, at)
    const crowd = crowdAt(e, stage.id, at)
    const d = diam(crowd)
    // Keep the whole circle inside the map, however big the crowd gets.
    const cx = Math.max(d / 2 + 6, Math.min(W - d / 2 - 6, STAGE_POS[i].x * W))
    const cy = Math.max(d / 2 + 6, Math.min(MAP_H - d / 2 - 6, STAGE_POS[i].y * MAP_H))
    return { stage, cx, cy, d, crowd, slot: live ?? next, live: !!live }
  })
  // Angle from a stage towards the middle of the map: "You" sits there, friends fan out around the rest of the edge.
  const inward = (c: Circle) => (Math.atan2(MAP_H / 2 - c.cy, W / 2 - c.cx) * 180) / Math.PI
  const clampPt = (x: number, y: number) => ({ x: Math.max(22, Math.min(W - 22, x)), y: Math.max(22, Math.min(MAP_H - 22, y)) })
  const circleOf = (stageId: string) => circles.find((c) => c.stage.id === stageId)
  const totems = e.totems.map((tt) => ({ tt, ...placeTotem(tt, circles, W), meetup: meetups.find((mu) => mu.totem === tt.id) }))
  // Two totems pushed off neighbouring stages can land on each other: nudge them apart.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < totems.length; i++) {
      for (let j = i + 1; j < totems.length; j++) {
        const a = totems[i]
        const b = totems[j]
        const dist = Math.hypot(b.x - a.x, b.y - a.y)
        if (dist < 34) {
          const ang = dist < 1 ? Math.PI / 2 : Math.atan2(b.y - a.y, b.x - a.x)
          const push = (34 - dist) / 2
          a.x -= Math.cos(ang) * push
          a.y -= Math.sin(ang) * push
          b.x += Math.cos(ang) * push
          b.y += Math.sin(ang) * push
        }
      }
    }
  }
  const myPlan = planOf(me, e, at)

  /* -------------------------------------------------------------- notes */
  // Feed notes about the set each stage is showing at the scrubbed time.
  const feed = buildFeed(me, w, t)
  const notesFor = (c: Circle) => (c.slot ? feed.shouts.filter((n) => n.set?.id === c.slot!.id) : [])
  const joins = w.joins ?? {}

  const placed = known
    .map((p) => {
      const mu = meetupWith(p.id)
      if (mu && at <= toMin(mu.minute) + 10) return { p, totem: mu.totem, plan: undefined as SetSlot | undefined }
      return { p, totem: undefined as number | undefined, plan: planOf(p, e, at) }
    })
    .filter((x) => x.totem !== undefined || x.plan)
  const dots = placed.map((x) => {
    if (x.totem !== undefined) {
      const tp = totems.find((q) => q.tt.id === x.totem)!
      return { ...x, x: tp.x - 24, y: tp.y - 22 }
    }
    const c = circleOf(x.plan!.stage)
    if (!c) return { ...x, x: W / 2, y: MAP_H / 2 }
    const group = placed.filter((q) => q.plan?.stage === c.stage.id)
    const i = group.findIndex((q) => q.p.id === x.p.id)
    const deg = inward(c) + 20 + ((i + 0.5) / group.length) * 260
    const r = c.d / 2
    return { ...x, ...clampPt(c.cx + Math.cos((deg * Math.PI) / 180) * r, c.cy + Math.sin((deg * Math.PI) / 180) * r) }
  })
  const myCircle = myPlan ? circleOf(myPlan.stage) : undefined
  // 40° off the inward line, so "You" clears any totem that was pushed out along it.
  const myDeg = myCircle ? ((inward(myCircle) - 40) * Math.PI) / 180 : 0
  const mePos = myCircle ? { x: myCircle.cx + Math.cos(myDeg) * (myCircle.d / 2), y: myCircle.cy + Math.sin(myDeg) * (myCircle.d / 2) } : { x: W / 2, y: MAP_H * 0.47 }

  /* ----------------------------------------------------------- scrubber */
  const stops: (number | null)[] = [null, ...Array.from(new Set(e.sets.map((s) => toMin(s.start)).filter((m) => m > now))).sort((a, b) => a - b).slice(0, 4)]

  /* ------------------------------------------------------------ caption */
  const biggest = [...circles].sort((a, b) => b.crowd - a.crowd)[0]
  const bigArtist = biggest?.slot ? artistById(biggest.slot.artist)?.name : undefined
  const myArtist = myPlan ? artistById(myPlan.artist)?.name : undefined
  const caption = [
    biggest && bigArtist ? (biggest.live ? `${bigArtist} ${t('is on at', 'cântă la')} ${biggest.stage.name}.` : `${biggest.stage.name} ${t('fills up for', 'se umple pentru')} ${bigArtist}.`) : '',
    myArtist ? `${t('You’re in for', 'Ești la')} ${myArtist}${myPlan?.dropAt && toMin(myPlan.dropAt) > at ? ` · drop ${myPlan.dropAt}` : ''}.` : t('Nothing in your night at this hour.', 'Nimic în seara ta la ora asta.'),
  ]
    .filter(Boolean)
    .join(' ')

  /* ------------------------------------------------------------ signals */
  const signals: { key: string; user?: User; text: string; cta: string; go: () => void }[] = []
  for (const u of incomingWaves(me, w).slice(0, 1)) {
    signals.push({ key: 'wave' + u.id, user: u, text: `${u.name} ${t('waved at you', 'te-a salutat')}`, cta: t('See', 'Vezi'), go: () => setSel({ k: 'person', id: u.id }) })
  }
  for (const mu of meetups) {
    const m = matches.find((x) => x.id === mu.matchId)!
    const o = getUser(otherOf(m, me.id), w)
    signals.push({ key: mu.id, user: o, text: `${o?.name ?? ''} · Totem #${mu.totem} · ${mu.minute}`, cta: t('Open', 'Deschide'), go: () => setSel({ k: 'totem', id: mu.totem }) })
  }
  if (twinUser && canConnect(me, twinUser, w) && !matchOf(twinUser.id)) {
    signals.push({ key: 'twin', user: twinUser, text: `${twinUser.name} ${t('is your festival twin', 'e geamănul tău de festival')}`, cta: t('See', 'Vezi'), go: () => setSel({ k: 'person', id: twinUser.id }) })
  }
  const latest = feed.shouts.find((n) => n.user.id !== me.id && circles.some((c) => c.slot && c.slot.id === n.set?.id))
  if (latest?.set && signals.length < 2) {
    const stageId = latest.set.stage
    signals.push({ key: 'note', user: latest.user, text: `${latest.user.name}: “${latest.text}”`, cta: t('See', 'Vezi'), go: () => setSel({ k: 'stage', id: stageId }) })
  }
  for (const d of dots) {
    if (signals.length >= 2) break
    if (d.plan && !signals.some((s) => s.user?.id === d.p.id)) {
      signals.push({ key: 'p' + d.p.id, user: d.p, text: `${d.p.name} ${t('is heading to', 'merge la')} ${artistById(d.plan.artist)?.name ?? ''}`, cta: t('See', 'Vezi'), go: () => setSel({ k: 'person', id: d.p.id }) })
    }
  }

  /* ------------------------------------------------------------ actions */
  const checkIn = (n: number) => {
    const mu = totemCheckIn(me.id, n)
    haptic([30, 30, 30])
    blip(880, 0.15)
    toast(mu?.status === 'met' ? t('You found each other ✓ Met for real', 'V-ați găsit ✓ Cunoscuți pe bune') : `${t("I'm here", 'Sunt aici')} · #${n}`, 'ok')
    setSel(null)
  }

  /* -------------------------------------------------------------- sheets */
  const selStage = sel?.k === 'stage' ? circleOf(sel.id) : undefined
  const selPerson = sel?.k === 'person' ? getUser(sel.id, w) : undefined
  const selTotem = sel?.k === 'totem' ? totems.find((x) => x.tt.id === sel.id) : undefined

  return (
    <div className="pb-4">
      <div className="flex items-center justify-between px-4 pt-3">
        <BrandLogo size={30} />
        <div className="flex items-center gap-2">
          <Link to="/app/classic" className="btn btn-quiet btn-icon !h-9 !w-9" aria-label={t('All features', 'Toate funcțiile')}>
            <LayoutGrid size={16} />
          </Link>
          <Link to="/app/me" aria-label={t('Profile', 'Profil')}>
            <Avatar user={me} size={36} ring />
          </Link>
        </div>
      </div>
      <div className="flex items-end justify-between px-4 pt-3">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <span className="tri" /> {t.l(e.day)}
          </p>
          <h1 className="h-display mt-1 text-[40px]">{pick === null ? t('Tonight', 'Diseară') : t('Later', 'Mai târziu')}</h1>
        </div>
        <div className={cx('h-display pb-1 text-[26px] tabular-nums', pick === null ? 'text-accent' : 'text-white')}>{fmt(at)}</div>
      </div>

      {/* Map */}
      <div ref={mapRef} className="relative mx-4 mt-3 overflow-hidden rounded-[28px] bg-surface" style={{ height: MAP_H, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
        {[180, 320, 460].map((d) => (
          <span key={d} className="pointer-events-none absolute rounded-full" style={{ width: d, height: d, left: W / 2 - d / 2, top: MAP_H / 2 - d / 2, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.06)' }} />
        ))}

        {circles.map((c) => {
          const a = c.slot ? artistById(c.slot.artist) : undefined
          const mine = !!myPlan && myPlan.stage === c.stage.id
          return (
            <motion.button
              key={c.stage.id}
              onClick={() => setSel({ k: 'stage', id: c.stage.id })}
              className="absolute flex flex-col items-center justify-center overflow-hidden rounded-full text-center"
              style={{ boxShadow: mine ? 'inset 0 0 0 2px rgb(var(--accent))' : 'inset 0 0 0 2px rgba(255,255,255,.45)' }}
              initial={false}
              animate={{ left: c.cx - c.d / 2, top: c.cy - c.d / 2, width: c.d, height: c.d }}
              transition={SPRING}
              aria-label={c.stage.name}
            >
              {a && (
                <div className="absolute inset-0" style={{ opacity: c.live ? 0.5 : 0.28 }}>
                  <ArtistArt artist={a} className="absolute inset-0" hideName showStage={false} />
                </div>
              )}
              <span className="h-display relative" style={{ fontSize: Math.round(c.d * 0.2) }}>
                {c.stage.short}
              </span>
              {a && c.d >= 96 && <span className="relative max-w-[82%] truncate text-[11px] font-bold">{a.name}</span>}
              <span className="h-display relative text-[14px] text-accent">{c.crowd.toLocaleString()}</span>
            </motion.button>
          )
        })}

        {totems.map(({ tt, x, y, meetup }) => (
          <motion.button
            key={tt.id}
            onClick={() => setSel({ k: 'totem', id: tt.id })}
            className="absolute flex h-11 w-11 items-center justify-center"
            initial={false}
            animate={{ left: x - 22, top: y - 22 }}
            transition={SPRING}
            aria-label={`Totem ${tt.id}`}
          >
            {meetup && <motion.span className="absolute h-7 w-7 rounded-md" style={{ background: meetup.color, rotate: 45 }} animate={{ scale: [1, 1.9], opacity: [0.6, 0] }} transition={{ repeat: Infinity, duration: 1.4 }} />}
            <span className="absolute h-[22px] w-[22px] rounded-[5px]" style={{ transform: 'rotate(45deg)', background: meetup ? meetup.color : 'transparent', boxShadow: meetup ? 'none' : 'inset 0 0 0 1.5px rgba(255,255,255,.45)' }} />
            <span className={cx('h-display relative text-[12px]', meetup && 'text-black')}>{tt.id}</span>
          </motion.button>
        ))}

        {dots.map((d) => (
          <motion.button key={d.p.id} onClick={() => setSel({ k: 'person', id: d.p.id })} className="absolute rounded-full ring-2 ring-accent" initial={false} animate={{ left: d.x - 18, top: d.y - 18 }} transition={SPRING} aria-label={d.p.name}>
            <Avatar user={d.p} size={36} />
          </motion.button>
        ))}

        {circles.map((c) => {
          const n = notesFor(c).length
          if (!n) return null
          // A quarter turn away from the inward line: clear of "You" and of most friends.
          const rad = ((inward(c) - 90) * Math.PI) / 180
          const pt = clampPt(c.cx + Math.cos(rad) * (c.d / 2 + 8), c.cy + Math.sin(rad) * (c.d / 2 + 8))
          return (
            <motion.button key={'pin' + c.stage.id} onClick={() => setSel({ k: 'stage', id: c.stage.id })} className="absolute flex h-7 items-center gap-1 rounded-full bg-white px-2 text-[11px] font-black text-black shadow-lg" initial={false} animate={{ left: pt.x - 20, top: pt.y - 14 }} transition={SPRING} aria-label={`${n} ${n === 1 ? t('note about', 'notă despre') : t('notes about', 'note despre')} ${c.stage.name}`}>
              <MessageCircle size={12} strokeWidth={3} /> {n}
            </motion.button>
          )
        })}

        <motion.div className="pointer-events-none absolute flex items-center gap-1.5 text-[11px] font-extrabold" initial={false} animate={{ left: mePos.x - 12, top: mePos.y - 12 }} transition={SPRING}>
          <span className="h-6 w-6 rounded-full bg-white" style={{ boxShadow: '0 0 0 5px rgba(255,255,255,.22)' }} />
          {t('You', 'Tu')}
        </motion.div>

        <div className="pointer-events-none absolute bottom-2.5 right-3.5 text-[10px] label3">{t('Circle size = crowd · plans, not GPS', 'Mărimea = mulțimea · planuri, fără GPS')}</div>
      </div>

      {/* Scrubber */}
      <div className="mt-3 flex gap-2 overflow-x-auto px-4">
        {stops.map((s) => {
          const on = s === pick
          return (
            <button key={s ?? 'now'} onClick={() => setPick(s)} className={cx('h-display flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[17px]', on ? 'bg-accent text-accentfg' : 'bg-surface2 text-white/70')}>
              {s === null && <span className={cx('h-2 w-2 rounded-full', on ? 'bg-accentfg' : 'bg-accent')} />}
              {s === null ? t('Now', 'Acum') : fmt(s)}
            </button>
          )
        })}
      </div>
      <p className="mt-3 px-4 text-[13px] leading-snug label2">{caption}</p>
      {minor && (
        <p className="mx-4 mt-2 flex gap-2 rounded-2xl p-3 text-[12px]" style={{ background: 'rgb(var(--accent3) / .12)', color: 'rgb(var(--accent3))' }}>
          <ShieldCheck size={16} className="shrink-0" />
          {t('Under-18: only friends you met in person appear on your radar. Everyone else is a number.', 'Sub 18: pe radar apar doar prietenii cunoscuți în persoană. Restul sunt doar un număr.')}
        </p>
      )}

      {/* Signals */}
      <div className="mt-3 px-4">
        {signals.slice(0, 2).map((s) => (
          <button key={s.key} onClick={s.go} className="flex w-full items-center gap-3 border-t py-3 text-left hair">
            <Avatar user={s.user} size={36} />
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{s.text}</span>
            <span className="text-[11px] font-black uppercase tracking-[.08em] text-accent">{s.cta}</span>
          </button>
        ))}
        {!signals.length && (
          <div className="border-t py-3 text-[13px] hair label2">{minor ? t('Tap wristbands with a friend to see them here.', 'Atinge brățara unui prieten ca să-l vezi aici.') : t('Tap a stage to see who’s going and wave.', 'Atinge o scenă ca să vezi cine merge și să saluți.')}</div>
        )}
      </div>

      {/* Stage sheet */}
      <Sheet open={!!selStage} onClose={() => setSel(null)} title={selStage?.stage.name}>
        {selStage &&
          (() => {
            const a = selStage.slot ? artistById(selStage.slot.artist) : undefined
            const liked = !!a && me.likes.includes(a.id)
            const taste = a ? discover(me, w).filter((x) => x.p.likes.includes(a.id) && !known.some((k) => k.id === x.p.id)).slice(0, 5) : []
            const friends = a ? known.filter((p) => p.likes.includes(a.id)) : []
            const later = slotAt(e, selStage.stage.id, at).sets.filter((s) => toMin(s.start) > at && s.id !== selStage.slot?.id).slice(0, 3)
            return (
              <div className="pb-4">
                {a && selStage.slot ? (
                  <>
                    <div className="eyebrow flex items-center gap-2">
                      {selStage.live ? <span className="live-dot" /> : <span className="tri" />}
                      {selStage.live ? `${t('Live until', 'Live până la')} ${selStage.slot.end}` : `${selStage.slot.start} · ${t('in', 'în')} ${Math.max(0, Math.round(toMin(selStage.slot.start) - at))} min`}
                    </div>
                    <div className="mt-1 flex items-end justify-between gap-3">
                      <div className="h-display text-[48px]">{a.name}</div>
                      <div className="pb-1 text-right">
                        <div className="h-display text-[24px] text-accent">{selStage.crowd.toLocaleString()}</div>
                        <div className="text-[11px] label3">{t('here or heading', 'aici sau pe drum')}</div>
                      </div>
                    </div>
                    {selStage.slot.dropAt && toMin(selStage.slot.dropAt) > at && (
                      <div className="mt-3 flex items-center gap-2 text-[13px] font-semibold">
                        <Zap size={15} className="text-accent" /> Drop Sync {selStage.slot.dropAt}
                        {selStage.slot.dropSong ? ` · “${selStage.slot.dropSong}”` : ''}
                      </div>
                    )}
                    {!!friends.length && (
                      <>
                        <div className="eyebrow mt-5">{t('People you know', 'Oameni pe care îi știi')}</div>
                        <div className="mt-2 flex gap-2">
                          {friends.map((p) => (
                            <button key={p.id} onClick={() => setSel({ k: 'person', id: p.id })} className="rounded-full ring-2 ring-accent" aria-label={p.name}>
                              <Avatar user={p} size={48} />
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {!!taste.length && (
                      <>
                        <div className="eyebrow mt-5">{t('Closest to your taste', 'Cei mai apropiați de gustul tău')}</div>
                        <div className="mt-2 flex gap-3">
                          {taste.map(({ p, shared }) => (
                            <button key={p.id} onClick={() => setSel({ k: 'person', id: p.id })} className="flex w-[52px] flex-col items-center gap-1">
                              <Avatar user={p} size={52} />
                              <span className="w-full truncate text-center text-[11px] font-semibold">{p.name}</span>
                              <span className="text-[10px] label3">{shared.length} {t('shared', 'comune')}</span>
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {(() => {
                      const notes = notesFor(selStage).slice(0, 3)
                      if (!notes.length) return null
                      return (
                        <>
                          <div className="eyebrow mt-5">{t('Notes about this set', 'Note despre setul ăsta')}</div>
                          <div className="mt-1">
                            {notes.map((n) => {
                              const mine = n.user.id === me.id
                              const on = (joins[n.key] ?? []).includes(me.id)
                              const count = n.base + (joins[n.key] ?? []).length
                              return (
                                <div key={n.key} className="flex items-start gap-3 border-b py-3 hair">
                                  <button onClick={() => !mine && setSel({ k: 'person', id: n.user.id })} aria-label={n.user.name}>
                                    <Avatar user={n.user} size={36} />
                                  </button>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-[12px] font-bold label2">{mine ? t('You', 'Tu') : n.user.name}</div>
                                    <div className="text-[14px] leading-snug">{n.text}</div>
                                  </div>
                                  {!mine && (
                                    <button onClick={() => { haptic(12); toggleJoin(n.key, me.id) }} className={cx('pill !h-9 shrink-0 !px-3', on ? 'pill-accent' : 'pill-outline')}>
                                      {t('Me too', 'Și eu')}
                                      {count > 0 ? ` · ${count}` : ''}
                                    </button>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                          <button className="btn btn-quiet btn-s mt-3" onClick={() => nav('/app/people')}>
                            {t('Open the feed', 'Deschide feed-ul')}
                          </button>
                        </>
                      )
                    })()}
                    <button className={cx('btn btn-l mt-6 w-full', liked ? 'btn-quiet' : 'btn-primary')} onClick={() => { if (!liked) { likeArtist(me.id, a.id, true); haptic(12); toast(`${a.name} ${t('is in your night', 'e în seara ta')}`, 'ok') } }}>
                      {liked ? t('In your night ✓', 'În seara ta ✓') : t("I'm going", 'Merg')}
                    </button>
                  </>
                ) : (
                  <p className="py-6 text-[14px] label2">{t('Nothing more on this stage tonight.', 'Nimic altceva pe scena asta în seara asta.')}</p>
                )}
                {!!later.length && (
                  <>
                    <div className="eyebrow mt-6">{t('Later on this stage', 'Mai târziu pe scena asta')}</div>
                    <div className="mt-1">
                      {later.map((s) => (
                        <div key={s.id} className="flex items-center gap-3 border-b py-2.5 hair">
                          <span className="h-display w-12 text-[18px]">{s.start}</span>
                          <span className="flex-1 text-[14px] font-semibold">{artistById(s.artist)?.name}</span>
                          {me.likes.includes(s.artist) && <span className="tri" />}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )
          })()}
      </Sheet>

      {/* Person sheet (shared with the Meet tab) */}
      <PersonSheet person={selPerson} onClose={() => setSel(null)} at={at} />

      {/* Totem sheet */}
      <Sheet open={!!selTotem} onClose={() => setSel(null)} title={selTotem ? `Totem #${selTotem.tt.id}` : undefined}>
        {selTotem &&
          (() => {
            const { tt, meetup } = selTotem
            const mm = meetup ? matches.find((x) => x.id === meetup.matchId) : undefined
            const other = mm ? getUser(otherOf(mm, me.id), w) : undefined
            return (
              <div className="pb-4">
                {meetup ? (
                  <div className="flex items-end justify-between gap-3">
                    <div className="h-display text-[64px]">{meetup.minute}</div>
                    <div className="h-display pb-2 text-[20px] text-accent">
                      {t('in', 'în')} {Math.max(0, Math.round(toMin(meetup.minute) - now))} min
                    </div>
                  </div>
                ) : (
                  <div className="h-display text-[32px]">{tt.name}</div>
                )}
                <div className="mt-1 text-[13px] label2">
                  <MapPin size={13} className="mr-1 inline" />
                  {meetup ? `${tt.name} · ` : ''}
                  {e.stages.find((s) => s.id === tt.near)?.name} · {tt.staffed ? t('Staffed by festival safety team', 'Cu staff de siguranță') : t('Lit public meeting point', 'Punct de întâlnire public, luminat')}
                </div>
                {tt.sponsor && <div className="pill mt-3">{t('Lit by', 'Luminat de')} {tt.sponsor}</div>}
                {meetup && other && (
                  <div className="mt-4 flex items-center gap-3 border-y py-3 hair">
                    <Avatar user={other} size={44} />
                    <div className="flex-1">
                      <div className="font-bold">
                        {t('With', 'Cu')} {other.name}
                      </div>
                      <div className="text-[12px] label3">{t('Both screens turn this colour', 'Ambele ecrane iau culoarea asta')}</div>
                    </div>
                    <span className="h-7 w-7 rounded-full" style={{ background: meetup.color, boxShadow: `0 0 16px ${meetup.color}` }} />
                  </div>
                )}
                <button className="btn btn-primary btn-l mt-5 w-full" onClick={() => checkIn(tt.id)}>
                  <ScanLine size={18} /> {t("Scan totem QR · I'm here", 'Scanează QR · Sunt aici')}
                </button>
                <Link to="/app/totems" className="btn btn-quiet mt-2 w-full">
                  {t('All totems and beacon', 'Toate totemurile și farul')}
                </Link>
              </div>
            )
          })()}
      </Sheet>
    </div>
  )
}
