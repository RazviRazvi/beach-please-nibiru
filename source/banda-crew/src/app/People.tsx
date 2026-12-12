import { useMemo, useState } from 'react'
import { motion, AnimatePresence, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { Heart, X, Users, User as UserIcon, ShieldCheck, Sparkles, MessageCircle, ScanLine } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { artistById, discover, getUser, matchesOf, messagesOf, otherOf, swipePerson, useMe, type Match, type User } from '../lib/store'
import { ai } from '../lib/ai'
import { useT } from '../lib/i18n'
import { Avatar, cx, Empty, Sheet, TopBar } from '../components/ui'
import { haptic, blip } from '../lib/audio'

function PersonCard({ p, shared, top, onDone, crewMode }: { p: User; shared: string[]; top: boolean; onDone: (like: boolean) => void; crewMode: boolean }) {
  const x = useMotionValue(0)
  const rot = useTransform(x, [-220, 220], [-12, 12])
  const t = useT()
  const { me, w } = useMe()
  const cg = useMemo(() => (me ? ai.commonGround(me, p, w, t.lang) : null), [me?.id, p.id, t.lang])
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
      onDragEnd={end}
      initial={{ scale: 0.95, y: 12 }}
      animate={{ scale: top ? 1 : 0.95, y: top ? 0 : 12 }}
      exit={{ x: x.get() >= 0 ? 420 : -420, opacity: 0, transition: { duration: 0.25 } }}
    >
      <div className="relative h-full overflow-hidden rounded-[26px] bg-surface" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1)' }}>
        {p.photo ? (
          <img src={p.photo} alt={p.name} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-surface2">
            <Avatar user={p} size={140} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="pill bg-black/55 backdrop-blur">
            <ShieldCheck size={12} className="text-accent" /> {t('Wristband verified', 'Brățară verificată')}
          </span>
          {crewMode && p.crew && (
            <span className="pill pill-accent">
              <Users size={11} /> {p.crew.name} · {p.crew.size}
            </span>
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0 p-4">
          <div className="flex items-baseline gap-2">
            <span className="h-display text-[38px]">{p.name}</span>
            <span className="text-[20px] font-semibold text-white/80">{p.age}</span>
          </div>
          <div className="text-[12px] label2">
            {p.from} · {t.l(p.bio)}
          </div>
          {cg && (
            <div className="mt-3 rounded-2xl bg-black/55 p-3 backdrop-blur">
              <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[.12em] text-accent">
                <Sparkles size={12} /> {t('AI: what you have in common', 'AI: ce aveți în comun')} · {cg.score}%
              </div>
              <ul className="space-y-1 text-[12px] leading-snug">
                {cg.bullets.slice(0, 3).map((b) => (
                  <li key={b} className="flex gap-1.5">
                    <span className="tri mt-1 shrink-0" style={{ width: 8, height: 7 }} />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-1">
            {shared.slice(0, 4).map((a) => (
              <span key={a} className="pill !h-6 !text-[10px]">
                {artistById(a)?.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export default function People() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const [tab, setTab] = useState<'discover' | 'chats'>('discover')
  const [crewMode, setCrewMode] = useState(false)
  const [matched, setMatched] = useState<{ m: Match; p: User } | null>(null)
  if (!me) return null
  const all = discover(me, w)
  const list = crewMode ? all.filter((x) => x.p.crew) : all
  const matches = matchesOf(me.id, w)

  const decide = (like: boolean) => {
    const cur = list[0]
    if (!cur) return
    haptic(like ? 18 : 8)
    const m = swipePerson(me.id, cur.p.id, like ? 'like' : 'pass')
    if (m) {
      blip(880, 0.1)
      setTimeout(() => blip(1320, 0.15), 100)
      setMatched({ m, p: cur.p })
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <TopBar
        title={<span className="h-display text-[22px]">{t('Meet', 'Oameni')}</span>}
        right={
          <div className="flex rounded-full bg-surface2 p-1">
            {(['discover', 'chats'] as const).map((k) => (
              <button key={k} onClick={() => setTab(k)} className={cx('h-7 rounded-full px-3 text-[11px] font-extrabold', tab === k ? 'bg-accent text-accentfg' : 'label2')}>
                {k === 'discover' ? t('Discover', 'Descoperă') : `${t('Chats', 'Chat')} ${matches.length || ''}`}
              </button>
            ))}
          </div>
        }
      />

      {tab === 'discover' ? (
        <div className="flex flex-1 flex-col px-4 pb-4">
          <div className="mt-3 flex items-center gap-2">
            <button onClick={() => setCrewMode(false)} className={cx('pill !h-8 !px-3', !crewMode && 'pill-accent')}>
              <UserIcon size={12} /> Solo
            </button>
            <button onClick={() => setCrewMode(true)} className={cx('pill !h-8 !px-3', crewMode && 'pill-accent')}>
              <Users size={12} /> {t('Crews', 'Crew-uri')}
            </button>
            <span className="ml-auto text-[11px] label3">
              {list.length} {t('going to your sets', 'merg la seturile tale')}
            </span>
          </div>

          {me.band === 'minor' && (
            <div className="mt-3 flex gap-2 rounded-2xl p-3 text-[12px]" style={{ background: 'rgb(var(--accent3) / .12)', color: 'rgb(var(--accent3))' }}>
              <ShieldCheck size={16} className="shrink-0" />
              {t('Under-18 mode: you only see people your age you’ve met face to face. Adults can’t see or message you.', 'Mod sub 18: vezi doar oameni de vârsta ta pe care i-ai cunoscut față în față. Adulții nu te pot vedea sau contacta.')}
            </div>
          )}

          <div className="relative mt-3 flex-1" style={{ minHeight: 470 }}>
            <AnimatePresence>
              {list
                .slice(0, 2)
                .reverse()
                .map((x, idx, arr) => (
                  <PersonCard key={x.p.id} p={x.p} shared={x.shared} crewMode={crewMode} top={idx === arr.length - 1} onDone={decide} />
                ))}
            </AnimatePresence>
            {!list.length && (
              <Empty
                icon={me.band === 'minor' ? <ScanLine /> : <Users />}
                title={me.band === 'minor' ? t('Meet in person first', 'Întâi în persoană') : t('You’ve seen everyone', 'I-ai văzut pe toți')}
                sub={me.band === 'minor' ? t('Scan a friend’s code face to face to connect.', 'Scanează codul unui prieten față în față ca să vă conectați.') : t('More people arrive every hour. Try Crews or swipe more artists.', 'Vin oameni noi în fiecare oră. Încearcă Crew-uri sau mai mulți artiști.')}
                action={
                  <button className="btn btn-primary" onClick={() => nav('/app/scan')}>
                    <ScanLine size={16} /> {t('Scan someone', 'Scanează pe cineva')}
                  </button>
                }
              />
            )}
          </div>
          {!!list.length && (
            <div className="mt-4 flex items-center justify-center gap-6">
              <button className="btn btn-quiet !h-14 !w-14 !p-0" onClick={() => decide(false)} aria-label="Pass">
                <X size={24} />
              </button>
              <button className="btn btn-primary !h-16 !w-16 !p-0" onClick={() => decide(true)} aria-label="Like">
                <Heart size={28} fill="currentColor" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <ChatList matches={matches} />
      )}

      <Sheet open={!!matched} onClose={() => setMatched(null)}>
        {matched && (
          <div className="pb-4 text-center">
            <div className="h-display text-[44px]">
              {t('It’s a', 'E un')} <em className="hl">match</em>
            </div>
            <div className="mt-4 flex justify-center -space-x-4">
              <Avatar user={me} size={84} ring />
              <Avatar user={matched.p} size={84} ring />
            </div>
            <p className="mt-3 text-[14px] label2">
              {t('You and', 'Tu și')} {matched.p.name} {t('are going to the same sets. AI has an opener and a public meetup ready.', 'mergeți la aceleași seturi. AI-ul are deja un mesaj de început și o întâlnire în public.')}
            </p>
            <button className="btn btn-primary btn-l mt-5 w-full" onClick={() => nav(`/app/chat/${matched.m.id}`)}>
              <MessageCircle size={18} /> {t('Open chat', 'Deschide chat-ul')}
            </button>
            <button className="btn btn-quiet mt-2 w-full" onClick={() => setMatched(null)}>
              {t('Keep swiping', 'Continuă')}
            </button>
          </div>
        )}
      </Sheet>
    </div>
  )
}

export function ChatList({ matches }: { matches: Match[] }) {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  if (!me) return null
  if (!matches.length) return <Empty icon={<MessageCircle />} title={t('No chats yet', 'Încă nu ai chat-uri')} sub={t('Match with someone or scan a friend in person.', 'Fă match sau scanează un prieten în persoană.')} />
  return (
    <div className="divide-y divide-white/5 px-2 pt-2">
      {matches.map((m) => {
        const o = getUser(otherOf(m, me.id), w)
        const msgs = messagesOf(m.id, w)
        const last = msgs[msgs.length - 1]
        const mu = w.meetups.find((x) => x.matchId === m.id)
        return (
          <button key={m.id} onClick={() => nav(`/app/chat/${m.id}`)} className="flex w-full items-center gap-3 px-2 py-3 text-left">
            <Avatar user={o} size={52} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-bold">{o?.name}</span>
                {m.source === 'met' && <span className="pill !h-5 !text-[9px]">🤝 {t('met for real', 'cunoscut pe bune')}</span>}
                {m.source === 'twin' && <span className="pill !h-5 !text-[9px]">✦ twin</span>}
              </div>
              <div className="truncate text-[13px] label3">{last ? (last.kind === 'meetup' ? '📍 ' + t('Meetup proposal', 'Propunere de întâlnire') : last.text) : t('Say hi, AI has an opener ready', 'Salută, AI-ul are un mesaj pregătit')}</div>
            </div>
            {mu && <span className="pill pill-outline !h-6 !text-[10px]">#{mu.totem}</span>}
          </button>
        )
      })}
    </div>
  )
}
