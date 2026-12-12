import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Hand, MapPin, MessageCircle, PenLine, ScanLine, ShieldCheck, Users } from 'lucide-react'
import { addShout, artistById, canConnect, canWave, festNow, getUser, hash, incomingWaves, likeArtist, matchesOf, swipePerson, toggleJoin, track, useMe, wavePolicyOf, type User } from '../lib/store'
import { EVENTS, type SetSlot, type Totem } from '../data/catalog'
import { fmt, statusOf, toMin } from '../lib/clock'
import { ai } from '../lib/ai'
import { useT } from '../lib/i18n'
import { Avatar, cx, Empty, Sheet, TopBar, toast } from '../components/ui'
import { haptic } from '../lib/audio'
import PersonSheet, { useWave } from './PersonSheet'
import { ChatList } from './People'
import { buildFeed, type ShoutItem } from './feed'

/**
 * Meet: you find people through what they say and plan, not by judging faces.
 *
 * The feed is made of short notes tied to a set ("shouts"), a solo group for your next
 * set, a poll and a nudge towards a set people near your taste added. Every card has a
 * one-tap answer ("Me too", "Join", a vote) that needs no words, and a Wave for when you
 * want to talk. Posts and joins live in the shared store, so two phones see each other
 * live. Age rules are unchanged: you only ever see people `canConnect` allows.
 * The original swipe deck is still at /app/people-classic.
 */

const QUICK = [
  { en: 'Anyone else going solo?', ro: 'Mai merge cineva singur?' },
  { en: 'We’re left of the sound tower. Come say hi.', ro: 'Suntem în stânga turnului de sunet. Veniți să ne salutați.' },
  { en: 'First time seeing them live. Where’s the best spot?', ro: 'Prima dată live. Care e cel mai bun loc?' },
]

const going = (artistId: string) => 1200 + ((artistId.charCodeAt(0) * 97 + artistId.length * 331) % 4000)

function Faces({ users, onOpen }: { users: User[]; onOpen: (id: string) => void }) {
  if (!users.length) return null
  return (
    <span className="flex -space-x-2">
      {users.slice(0, 4).map((u) => (
        <button key={u.id} onClick={() => onOpen(u.id)} className="rounded-full ring-2 ring-bg" aria-label={u.name}>
          <Avatar user={u} size={28} />
        </button>
      ))}
    </span>
  )
}

export default function Meet() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const wave = useWave()
  const [tab, setTab] = useState<'feed' | 'chats'>('feed')
  const [filter, setFilter] = useState<string>('all') // 'all' or a set id
  const [open, setOpen] = useState<string | null>(null)
  const [writing, setWriting] = useState(false)
  const [draft, setDraft] = useState('')
  const [draftSet, setDraftSet] = useState<string | undefined>(undefined)
  const [blocked, setBlocked] = useState<string | null>(null)
  if (!me) return null

  const e = EVENTS[w.eventId]
  const now = festNow(w)
  const minor = me.band === 'minor'
  const matches = matchesOf(me.id, w)
  const matchWith = (id: string) => matches.find((m) => m.a === id || m.b === id)
  const joins = w.joins ?? {}
  const joined = (key: string) => (joins[key] ?? []).includes(me.id)
  const joiners = (key: string) => (joins[key] ?? []).map((id) => getUser(id, w)).filter((u): u is User => !!u && (u.id === me.id || canConnect(me, u, w)))

  const { goingTo, shouts, myLikes, mySets } = buildFeed(me, w, t)

  /* -------------------------------------------------------- solo group */
  const filterSet = filter === 'all' ? undefined : e.sets.find((s) => s.id === filter)
  const soloSet = filterSet ?? mySets[0]
  const soloTotem: Totem | undefined = soloSet ? e.totems.find((x) => x.near === soloSet.stage && x.staffed) ?? e.totems.find((x) => x.near === soloSet.stage) : undefined
  const soloKey = soloSet ? `solo:${soloSet.id}` : ''
  const soloMinute = soloSet ? fmt(statusOf(soloSet.start, soloSet.end, now) === 'live' ? now + 10 : Math.max(now + 5, toMin(soloSet.start) - 10)) : ''
  const soloSeed = soloSet ? goingTo(soloSet.artist).filter((p) => p.bot && !p.crew && hash(p.id + soloSet.id) > 0.35).slice(0, 3) : []
  const soloPeople = soloSet ? [...soloSeed, ...joiners(soloKey).filter((u) => !soloSeed.some((s) => s.id === u.id))] : []

  /* --------------------------------------------------------------- poll */
  const pollPrefix = `poll:closer:${w.eventId}:`
  const closers = e.stages
    .map((st) => e.sets.filter((s) => s.stage === st.id).sort((a, b) => toMin(b.start) - toMin(a.start))[0])
    .filter((s): s is SetSlot => !!s)
  const pollRows = closers.map((s) => ({ s, key: pollPrefix + s.artist, votes: Math.round(going(s.artist) / 40) + (joins[pollPrefix + s.artist] ?? []).length }))
  const pollTotal = pollRows.reduce((n, r) => n + r.votes, 0) || 1
  const myVote = pollRows.find((r) => joined(r.key))

  /* ------------------------------------------------------ suggested set */
  const suggestion = e.sets
    .filter((s) => !myLikes.includes(s.artist) && toMin(s.end) > now)
    .map((s) => ({ s, people: goingTo(s.artist) }))
    .filter((x) => x.people.length >= 2)
    .sort((a, b) => b.people.length - a.people.length)[0]

  // Waves that haven't come back yet.
  const pending: User[] = Object.entries(w.swipes[me.id] ?? {})
    .filter(([id, dir]) => dir === 'like' && !matchWith(id))
    .map(([id]) => getUser(id, w))
    .filter((u): u is User => !!u)
  const waved = (id: string) => w.swipes[me.id]?.[id] === 'like'
  // Waves waiting for your answer. None of these people can write to you yet.
  const incoming = incomingWaves(me, w)

  /* ------------------------------------------------------------ actions */
  const meToo = (key: string) => {
    haptic(12)
    toggleJoin(key, me.id)
  }
  const post = () => {
    const body = draft.trim()
    if (!body) return
    // Guardian reads public notes too: anything it would hold or nudge in a chat is not posted.
    const v = ai.guardian(body, { sender: me, recipient: me, history: [] }, t.lang)
    if (v.action !== 'allow') {
      haptic([10, 30, 10])
      track('guardian_shout_blocked', me.id)
      setBlocked(v.nudge ?? t('Keep it to the set and a public spot. Try saying where you’ll be.', 'Rămâi la set și la un loc public. Spune unde vei fi.'))
      return
    }
    addShout(me.id, body, draftSet)
    setDraft('')
    setBlocked(null)
    setWriting(false)
    setFilter('all')
    toast(t('Posted to the feed', 'Postat în feed'), 'ok')
  }
  const startWriting = () => {
    setDraftSet(filterSet?.id ?? mySets[0]?.id)
    setBlocked(null)
    setWriting(true)
  }

  /* -------------------------------------------------------------- cards */
  const setLine = (s: SetSlot) => `${artistById(s.artist)?.name} · ${statusOf(s.start, s.end, now) === 'live' ? t('live', 'live') : s.start}`

  const shoutCard = (it: ShoutItem) => {
    const mine = it.user.id === me.id
    const others = joiners(it.key).filter((u) => u.id !== me.id)
    const count = it.base + (joins[it.key] ?? []).length
    const m = matchWith(it.user.id)
    return (
      <article key={it.key} className="border-t px-4 py-4 hair">
        <div className="flex items-center gap-3">
          <button onClick={() => !mine && setOpen(it.user.id)} aria-label={it.user.name}>
            <Avatar user={it.user} size={44} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-bold">
              {mine ? t('You', 'Tu') : it.user.name}
              {it.user.crew && <span className="ml-2 text-[11px] font-semibold label3">{it.user.crew.name}</span>}
            </div>
            {it.set && (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold label2">
                <span className="tri" style={{ width: 8, height: 7 }} /> {setLine(it.set)}
              </div>
            )}
          </div>
          <span className="text-[11px] label3">{it.mins < 1 ? t('now', 'acum') : `${it.mins} min`}</span>
        </div>
        <p className="mt-3 text-[19px] font-medium leading-snug">{it.text}</p>
        <div className="mt-3 flex items-center gap-2">
          {!mine && (
            <button onClick={() => meToo(it.key)} className={cx('pill !h-10 !px-4 !text-[12px]', joined(it.key) ? 'pill-accent' : 'pill-outline')}>
              {t('Me too', 'Și eu')}
              {count > 0 ? ` · ${count}` : ''}
            </button>
          )}
          {mine && count > 0 && <span className="pill !h-10 !px-4 !text-[12px]">{count} {t('said me too', 'au zis și eu')}</span>}
          <Faces users={others} onOpen={setOpen} />
          {!mine &&
            (m ? (
              <button className="btn btn-quiet btn-s ml-auto" onClick={() => nav(`/app/chat/${m.id}`)}>
                <MessageCircle size={14} /> Chat
              </button>
            ) : waved(it.user.id) ? (
              <span className="ml-auto text-[11px] font-bold label3">{t('Wave sent', 'Salut trimis')}</span>
            ) : !canWave(me, it.user, w) ? (
              <button className="ml-auto text-right text-[11px] font-bold label3" onClick={() => setOpen(it.user.id)}>
                {wavePolicyOf(it.user) === 'feed' ? t('Say Me too to wave', 'Zi „Și eu” ca să saluți') : wavePolicyOf(it.user) === 'met' ? t('Waves in person only', 'Saluturi doar în persoană') : t('Not taking waves', 'Nu primește saluturi')}
              </button>
            ) : (
              <button className={cx('btn btn-s ml-auto', joined(it.key) ? 'btn-primary' : 'btn-quiet')} onClick={() => wave(it.user)}>
                <Hand size={14} /> {t('Wave', 'Salută')}
              </button>
            ))}
        </div>
      </article>
    )
  }

  const soloCard = soloSet && soloTotem && (
    <section key="solo" className="mx-4 my-4 rounded-card bg-surface2 p-4">
      <p className="eyebrow flex items-center gap-2 !text-accent">
        <Users size={12} /> {t('Solo group', 'Grup de solo')} · {Math.min(6, soloPeople.length)} {t('of', 'din')} 6
      </p>
      <h3 className="h-display mt-1 text-[28px]">
        {artistById(soloSet.artist)?.name} {t('together', 'împreună')}
      </h3>
      <p className="mt-1 flex items-center gap-1.5 text-[13px] label2">
        <MapPin size={13} className="text-accent" /> {soloTotem.name} · {soloMinute}
      </p>
      <div className="mt-3 flex items-center gap-3">
        <Faces users={soloPeople.filter((u) => u.id !== me.id)} onOpen={setOpen} />
        <button className={cx('btn ml-auto', joined(soloKey) ? 'btn-quiet' : 'btn-primary')} onClick={() => { meToo(soloKey); if (!joined(soloKey)) toast(`${t('You’re in. Meet at', 'Ești înscris. Ne vedem la')} ${soloTotem.name} · ${soloMinute}`, 'ok') }}>
          {joined(soloKey) ? t('You’re in ✓', 'Ești înscris ✓') : t('Join', 'Intră')}
        </button>
      </div>
    </section>
  )

  const pollCard = !!pollRows.length && (
    <section key="poll" className="border-t px-4 py-4 hair">
      <p className="eyebrow">{t('Poll', 'Sondaj')} · {pollTotal.toLocaleString()} {t('votes', 'voturi')}</p>
      <h3 className="h-display mt-1 text-[28px]">{t('Who closes your night?', 'Cine îți închide seara?')}</h3>
      <div className="mt-3 space-y-2">
        {pollRows.map((r) => {
          const pct = Math.round((r.votes / pollTotal) * 100)
          const on = joined(r.key)
          return (
            <button key={r.key} onClick={() => { haptic(12); toggleJoin(r.key, me.id, pollPrefix) }} className="relative flex h-11 w-full items-center justify-between overflow-hidden rounded-full bg-surface2 px-4 text-left text-[14px] font-bold">
              {myVote && <span className={cx('absolute inset-y-0 left-0', on ? 'bg-accent/30' : 'bg-white/10')} style={{ width: `${pct}%` }} />}
              <span className="relative">{artistById(r.s.artist)?.name}</span>
              <span className={cx('relative text-[12px]', on ? 'text-accent' : 'label3')}>{myVote ? `${pct}%` : r.s.start}</span>
            </button>
          )
        })}
      </div>
      {myVote &&
        (() => {
          const same = goingTo(myVote.s.artist).slice(0, 3)
          return same.length ? (
            <div className="mt-3 flex items-center gap-2 text-[12px] label2">
              <Faces users={same} onOpen={setOpen} />
              {t('picked the same as you. Tap a face.', 'au ales la fel ca tine. Atinge o față.')}
            </div>
          ) : null
        })()}
    </section>
  )

  const suggestCard = suggestion && (
    <section key="suggest" className="border-t px-4 py-4 hair">
      <p className="eyebrow">{t('Not in your night yet', 'Încă nu e în seara ta')}</p>
      <div className="mt-1 flex items-end justify-between gap-3">
        <h3 className="h-display text-[28px]">{artistById(suggestion.s.artist)?.name}</h3>
        <span className="pb-1 text-[12px] font-semibold label2">{suggestion.s.start}</span>
      </div>
      <div className="mt-3 flex items-center gap-2 text-[12px] label2">
        <Faces users={suggestion.people} onOpen={setOpen} />
        <span className="flex-1">
          {suggestion.people.length} {t('people near your taste are going', 'oameni cu gustul tău merg')}
        </span>
        <button className="btn btn-quiet btn-s" onClick={() => { likeArtist(me.id, suggestion.s.artist, true); haptic(12); toast(`${artistById(suggestion.s.artist)?.name} ${t('is in your night', 'e în seara ta')}`, 'ok') }}>
          {t('Add', 'Adaugă')}
        </button>
      </div>
    </section>
  )

  const visible = filterSet ? shouts.filter((s) => s.set?.id === filterSet.id) : shouts
  const feed = filterSet ? [soloCard, ...visible.map(shoutCard)] : [soloCard, ...visible.slice(0, 2).map(shoutCard), pollCard, ...visible.slice(2, 4).map(shoutCard), suggestCard, ...visible.slice(4).map(shoutCard)]

  return (
    <div className="flex min-h-full flex-col">
      <TopBar
        title={<span className="h-display text-[22px]">{t('Meet', 'Oameni')}</span>}
        right={
          <div className="flex rounded-full bg-surface2 p-1">
            {(['feed', 'chats'] as const).map((k) => (
              <button key={k} onClick={() => setTab(k)} className={cx('h-7 rounded-full px-3 text-[11px] font-extrabold', tab === k ? 'bg-accent text-accentfg' : 'label2')}>
                {k === 'feed' ? 'Feed' : `${t('Chats', 'Chat')} ${matches.length || ''}`}
              </button>
            ))}
          </div>
        }
      />

      {tab === 'feed' ? (
        <div className="flex flex-1 flex-col pb-6">
          {/* Filter by one of your sets */}
          <div className="mt-3 flex gap-2 overflow-x-auto px-4">
            <button onClick={() => setFilter('all')} className={cx('pill !h-9 shrink-0 !px-4 !text-[12px]', filter === 'all' && 'pill-accent')}>
              {t('Everything', 'Tot')}
            </button>
            {mySets.map((s) => (
              <button key={s.id} onClick={() => setFilter(s.id)} className={cx('pill !h-9 shrink-0 !px-4 !text-[12px]', filter === s.id && 'pill-accent')}>
                {artistById(s.artist)?.name}
              </button>
            ))}
          </div>

          {minor && (
            <div className="mx-4 mt-3 flex gap-2 rounded-2xl p-3 text-[12px]" style={{ background: 'rgb(var(--accent3) / .12)', color: 'rgb(var(--accent3))' }}>
              <ShieldCheck size={16} className="shrink-0" />
              {t('Under-18 mode: your feed only has people your age you’ve met face to face. Adults can’t see or message you.', 'Mod sub 18: în feed apar doar oameni de vârsta ta cunoscuți față în față. Adulții nu te pot vedea sau contacta.')}
            </div>
          )}

          {/* Waves for you: a request, not a conversation */}
          {!!incoming.length && (
            <section className="mx-4 mt-3 rounded-card bg-surface2 px-4 pb-1 pt-4">
              <p className="eyebrow flex items-center gap-2 !text-accent">
                <Hand size={12} /> {t('Waves for you', 'Saluturi pentru tine')} · {incoming.length}
              </p>
              <p className="mt-1 text-[12px] label2">{t('They can’t message you unless you wave back. Saying not now is silent.', 'Nu îți pot scrie decât dacă îi saluți înapoi. „Nu acum” e discret.')}</p>
              <div className="mt-2">
                {incoming.map((u) => (
                  <div key={u.id} className="flex items-center gap-3 border-t py-3 hair">
                    <button onClick={() => setOpen(u.id)} aria-label={u.name}>
                      <Avatar user={u} size={44} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-bold">
                        {u.name}, {u.age}
                      </div>
                      <div className="text-[11px] label3">
                        {u.likes.filter((a) => myLikes.includes(a)).length} {t('shared', 'comune')}
                      </div>
                    </div>
                    <button className="px-2 text-[12px] font-bold label2" onClick={() => swipePerson(me.id, u.id, 'pass')}>
                      {t('Not now', 'Nu acum')}
                    </button>
                    <button className="btn btn-primary btn-s" onClick={() => wave(u)}>
                      <Hand size={14} /> {t('Wave back', 'Salută')}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Say something */}
          <button onClick={startWriting} className="mx-4 mt-3 flex items-center gap-3 rounded-full bg-surface2 py-2 pl-2 pr-4 text-left">
            <Avatar user={me} size={36} />
            <span className="flex-1 text-[14px] label2">{t('Say where you’ll be…', 'Spune unde vei fi…')}</span>
            <PenLine size={16} className="text-accent" />
          </button>

          {filterSet && (
            <div className="mt-4 flex items-center gap-3 px-4 text-[12px] label2">
              <Faces users={goingTo(filterSet.artist)} onOpen={setOpen} />
              {goingTo(filterSet.artist).length} {t('near your taste are going', 'cu gustul tău merg')}
            </div>
          )}

          <div className="mt-2">{feed}</div>

          {!!pending.length && (
            <section className="mx-4 mt-2 border-t pt-4 hair">
              <p className="eyebrow">{t('Waves sent, waiting', 'Saluturi trimise, în așteptare')}</p>
              <div className="mt-2 flex gap-2 overflow-x-auto">
                {pending.map((u) => (
                  <button key={u.id} onClick={() => setOpen(u.id)} aria-label={u.name}>
                    <Avatar user={u} size={44} />
                  </button>
                ))}
              </div>
            </section>
          )}

          {!shouts.length && (
            <Empty
              icon={minor ? <ScanLine /> : <Users />}
              title={minor ? t('Meet in person first', 'Întâi în persoană') : t('Quiet for now', 'E liniște deocamdată')}
              sub={minor ? t('Scan a friend’s code face to face and their notes show up here.', 'Scanează codul unui prieten față în față și notele lui apar aici.') : t('Keep more artists or be the first to say where you’ll be.', 'Păstrează mai mulți artiști sau fii primul care spune unde va fi.')}
              action={
                <button className="btn btn-primary" onClick={() => nav('/app/scan')}>
                  <ScanLine size={16} /> {t('Scan someone', 'Scanează pe cineva')}
                </button>
              }
            />
          )}

          {!minor && (
            <Link to="/app/me" className="mx-4 mt-8 text-center text-[12px] label2">
              {t('Who can wave at you', 'Cine te poate saluta')}: <span className="font-bold text-white">{{ sets: t('anyone going to your sets', 'oricine merge la seturile tale'), feed: t('people you’ve said Me too with', 'oameni cu care ai zis „Și eu”'), met: t('only people you’ve met', 'doar oameni cunoscuți'), nobody: t('nobody for now', 'nimeni deocamdată') }[wavePolicyOf(me)]}</span> · <span className="underline">{t('Change', 'Schimbă')}</span>
            </Link>
          )}
          <Link to="/app/people-classic" className="mx-4 mt-3 text-center text-[11px] label3 underline">
            {t('Original swipe view', 'Varianta originală cu swipe')}
          </Link>
        </div>
      ) : (
        <ChatList matches={matches} />
      )}

      <Sheet open={writing} onClose={() => setWriting(false)} title={t('Say where you’ll be', 'Spune unde vei fi')}>
        <div className="pb-4">
          {!!mySets.length && (
            <div className="flex gap-2 overflow-x-auto">
              {mySets.map((s) => (
                <button key={s.id} onClick={() => setDraftSet(s.id)} className={cx('pill !h-9 shrink-0 !px-4 !text-[12px]', draftSet === s.id && 'pill-accent')}>
                  {artistById(s.artist)?.name} · {s.start}
                </button>
              ))}
            </div>
          )}
          <label htmlFor="shout-text" className="sr-only">
            {t('Your note', 'Nota ta')}
          </label>
          <textarea id="shout-text" className="input mt-3 !h-24 w-full resize-none py-3" maxLength={140} placeholder={t('We’re by the left speakers', 'Suntem lângă boxele din stânga')} value={draft} onChange={(ev) => { setDraft(ev.target.value); setBlocked(null) }} />
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button key={q.en} onClick={() => { setDraft(t.l(q)); setBlocked(null) }} className="pill !h-8 !text-[11px]">
                {t.l(q)}
              </button>
            ))}
          </div>
          {blocked && (
            <p className="mt-3 flex gap-2 rounded-2xl p-3 text-[12px]" style={{ background: 'rgb(var(--accent3) / .12)', color: 'rgb(var(--accent3))' }}>
              <ShieldCheck size={16} className="shrink-0" /> {blocked}
            </p>
          )}
          <button className="btn btn-primary btn-l mt-4 w-full" onClick={post} disabled={!draft.trim()}>
            {t('Post to the feed', 'Postează în feed')}
          </button>
          <p className="mt-2 text-center text-[11px] label3">{minor ? t('Only friends you met in person can see this.', 'Doar prietenii cunoscuți în persoană văd asta.') : t('Visible to adults going to your sets. Guardian is on.', 'Vizibil adulților care merg la seturile tale. Guardian e activ.')}</p>
        </div>
      </Sheet>

      <PersonSheet person={getUser(open, w)} onClose={() => setOpen(null)} />
    </div>
  )
}
