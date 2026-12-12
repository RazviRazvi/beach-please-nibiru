import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Sparkles, MapPin, ShieldCheck, ShieldAlert, Lightbulb, ChevronDown, Music2, Flag as FlagIcon } from 'lucide-react'
import { acceptMeetup, addFlag, artistById, canConnect, createMeetup, getUser, messagesOf, otherOf, sendMessage, useMe, metInPerson, updateFlag, track, world, type Message } from '../lib/store'
import { ai, type GuardianVerdict } from '../lib/ai'
import { EVENTS, LYRICS } from '../data/catalog'
import { useT } from '../lib/i18n'
import { Avatar, cx, TopBar, toast } from '../components/ui'
import { blip, haptic } from '../lib/audio'

const BOT_REPLIES = {
  en: ['haha yes!! 🙌', 'ok that’s actually perfect', 'I’m in. See you there?', 'wait you like them too?? finally someone', 'deal. I’ll be the one with the glitter'],
  ro: ['haha da!! 🙌', 'ok, chiar e perfect', 'Sunt în. Ne vedem acolo?', 'stai, și ție îți plac?? în sfârșit cineva', 's-a făcut. eu sunt aia cu sclipici'],
}

export default function Chat() {
  const { id } = useParams()
  const nav = useNavigate()
  const t = useT()
  const { me, w } = useMe()
  const m = w.matches.find((x) => x.id === id)
  const other = m && me ? getUser(otherOf(m, me.id), w) : undefined
  const msgs = m ? messagesOf(m.id, w) : []
  const [text, setText] = useState('')
  const [verdict, setVerdict] = useState<GuardianVerdict | null>(null)
  const [aiOpen, setAiOpen] = useState(true)
  const [typing, setTyping] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const e = EVENTS[w.eventId]

  const cg = useMemo(() => (me && other ? ai.commonGround(me, other, w, t.lang) : null), [me?.id, other?.id, t.lang])
  const openers = useMemo(() => (me && other && cg ? ai.firstMessages(me, other, cg, t.lang) : []), [cg, t.lang])
  const plan = useMemo(() => (me && other ? ai.planMeetup(me, other, w, t.lang) : null), [me?.id, other?.id, t.lang, Math.floor(w.clock.festMin)])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs.length, typing, verdict])

  if (!m || !me || !other) return <div className="p-6">Chat not found</div>
  const allowed = canConnect(me, other, w)

  const botReply = (delay = 1400) => {
    if (!other.bot) return
    setTyping(true)
    setTimeout(() => {
      setTyping(false)
      const pool = BOT_REPLIES[t.lang]
      sendMessage({ matchId: m.id, from: other.id, text: pool[(msgs.length + 1) % pool.length] })
      blip(740, 0.06)
    }, delay)
  }

  const send = (raw?: string, force = false) => {
    const body = (raw ?? text).trim()
    if (!body) return
    const history = msgs.filter((x) => x.from === me.id).map((x) => x.text)
    const v = ai.guardian(body, { sender: me, recipient: other, history }, t.lang)
    if (!force && v.action !== 'allow') {
      setVerdict(v)
      haptic([10, 30, 10])
      addFlag({ from: me.id, to: other.id, matchId: m.id, categories: v.categories, score: v.score, excerpt: body.slice(0, 140), action: v.action === 'hold' ? 'held' : 'nudged' })
      return
    }
    sendMessage({ matchId: m.id, from: me.id, text: body })
    setText('')
    setVerdict(null)
    botReply()
  }

  const proposeMeetup = (fromNudge = false) => {
    if (!plan) return
    const mu = createMeetup({ matchId: m.id, totem: plan.totem.id, minute: plan.minute, color: plan.color.hex, reason: plan.reason })
    sendMessage({ matchId: m.id, from: me.id, text: `${plan.totem.name} · ${plan.minute}`, kind: 'meetup', meetupId: mu.id })
    if (fromNudge) {
      const f = world.get().flags.find((x) => x.matchId === m.id && x.from === me.id)
      if (f) updateFlag(f.id, { nudgeAccepted: true })
      track('guardian_nudge_accepted', me.id)
    }
    setVerdict(null)
    setText('')
    if (other.bot) {
      setTimeout(() => {
        acceptMeetup(mu.id, other.id)
        sendMessage({ matchId: m.id, from: other.id, text: t('Totem it is. I’ll turn my screen ', 'Bine, la totem. Îmi fac ecranul ') + plan.color.name + ' 💡' })
      }, 1600)
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <TopBar
        back="/app/people"
        title={
          <span className="flex items-center gap-2">
            <Avatar user={other} size={30} /> {other.name}
            {metInPerson(me.id, other.id, w) && <span className="pill !h-5 !text-[9px]">🤝 met</span>}
          </span>
        }
        sub={
          <span className="flex items-center gap-1">
            <ShieldCheck size={11} className="text-accent" /> {t('Guardian on · public meetups only', 'Guardian activ · doar întâlniri publice')}
          </span>
        }
      />

      {/* AI common ground panel */}
      {cg && (
        <div className="mx-3 mt-3 overflow-hidden rounded-card" style={{ background: 'linear-gradient(180deg, rgb(var(--accent) / .1), rgb(var(--accent) / .02))', boxShadow: 'inset 0 0 0 1px rgb(var(--accent) / .3)' }}>
          <button className="flex w-full items-center gap-2 px-4 py-3 text-left" onClick={() => setAiOpen((x) => !x)}>
            <Sparkles size={15} className="text-accent" />
            <span className="flex-1 text-[11px] font-black uppercase tracking-[.12em] text-accent">{t('AI · common ground', 'AI · ce aveți în comun')}</span>
            <span className="text-[12px] font-bold">{cg.score}%</span>
            <ChevronDown size={16} className={cx('transition', aiOpen && 'rotate-180')} />
          </button>
          <AnimatePresence initial={false}>
            {aiOpen && (
              <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                <ul className="space-y-1.5 px-4 text-[13px]">
                  {cg.bullets.map((b) => (
                    <li key={b} className="flex gap-2">
                      <span className="tri mt-1.5 shrink-0" style={{ width: 8, height: 7 }} />
                      {b}
                    </li>
                  ))}
                </ul>
                {plan && (
                  <div className="mx-3 my-3 rounded-2xl bg-black/35 p-3">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-full" style={{ background: plan.color.hex, boxShadow: `0 0 18px ${plan.color.hex}` }} />
                      <div className="flex-1">
                        <div className="text-[13px] font-bold">
                          {t('Meet at', 'Ne vedem la')} {plan.totem.name} · {plan.minute}
                        </div>
                        <div className="text-[11px] label3">
                          {t('Shared screen colour', 'Culoare comună pe ecran')}: {plan.color.name}
                          {plan.totem.sponsor ? ` · ${plan.totem.sponsor}` : ''}
                        </div>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] label2">{plan.reason}</p>
                    <button className="btn btn-primary btn-s mt-2 w-full" onClick={() => proposeMeetup()} disabled={!allowed}>
                      <MapPin size={14} /> {t('Propose this meetup', 'Propune întâlnirea')}
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 space-y-2 px-3 py-4">
        {msgs.map((x) => (
          <Bubble key={x.id} msg={x} mine={x.from === me.id} />
        ))}
        {typing && (
          <div className="flex items-center gap-2">
            <Avatar user={other} size={26} />
            <div className="rounded-2xl bg-surface2 px-4 py-3">
              <motion.div className="flex gap-1" initial="a" animate="b">
                {[0, 1, 2].map((i) => (
                  <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-white/60" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.12 }} />
                ))}
              </motion.div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Guardian intervention */}
      <AnimatePresence>
        {verdict && (
          <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} className="mx-3 mb-2 rounded-card p-4" style={{ background: 'rgb(var(--surface2))', boxShadow: `inset 0 0 0 1px ${verdict.action === 'hold' ? 'rgb(var(--danger) / .6)' : 'rgb(var(--gold) / .6)'}` }}>
            <div className="flex items-start gap-3">
              <div className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', verdict.action === 'hold' ? 'bg-danger/20 text-danger' : 'bg-gold/20 text-gold')}>
                {verdict.action === 'hold' ? <ShieldAlert size={20} /> : <Lightbulb size={20} />}
              </div>
              <div className="flex-1">
                <div className="text-[14px] font-bold">{verdict.action === 'hold' ? t('Guardian held this message', 'Guardian a oprit mesajul') : t('Quick idea from Guardian', 'O idee de la Guardian')}</div>
                <p className="mt-0.5 text-[13px] label2">{verdict.action === 'hold' ? t('It looks like it pushes for a private meetup. Festival rule: first meetups happen in public, at a lit totem.', 'Pare că insistă pe o întâlnire în privat. Regula festivalului: prima întâlnire e în public, la un totem luminat.') : verdict.nudge}</p>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button className="btn btn-primary btn-s flex-1" onClick={() => proposeMeetup(true)}>
                <MapPin size={13} /> {t('Meet at', 'La')} {plan?.totem.name.replace(' Totem', '')} {t('instead', 'mai bine')}
              </button>
              {verdict.action === 'nudge' ? (
                <button className="btn btn-quiet btn-s" onClick={() => send(text, true)}>
                  {t('Send anyway', 'Trimite oricum')}
                </button>
              ) : (
                <button
                  className="btn btn-quiet btn-s"
                  onClick={() => {
                    setVerdict(null)
                    setText('')
                  }}
                >
                  {t('Edit', 'Editează')}
                </button>
              )}
            </div>
            <div className="mt-2 text-[10px] label3">
              {t('Silent to the other person · reviewed by festival safety team', 'Invizibil pentru celălalt · verificat de echipa de siguranță')}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Composer */}
      <div className="glass sticky bottom-0 px-3 pb-[max(14px,env(safe-area-inset-bottom))] pt-2" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,.07)' }}>
        {allowed ? (
          <>
            {msgs.length < 2 && !text && (
              <div className="mb-2 flex gap-2 overflow-x-auto">
                {openers.map((o) => (
                  <button key={o} onClick={() => setText(o)} className="shrink-0 rounded-2xl bg-surface2 px-3 py-2 text-left text-[12px]" style={{ maxWidth: 240, boxShadow: 'inset 0 0 0 1px rgb(var(--accent) / .35)' }}>
                    <Sparkles size={11} className="mr-1 inline text-accent" />
                    {o}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-end gap-2">
              <textarea
                value={text}
                onChange={(ev) => setText(ev.target.value)}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' && !ev.shiftKey) {
                    ev.preventDefault()
                    send()
                  }
                }}
                rows={1}
                placeholder={t('Message…', 'Mesaj…')}
                className="input max-h-28 min-h-[44px] flex-1 resize-none !rounded-[22px] py-3 !text-[14px]"
              />
              <button className="btn btn-primary btn-icon !h-11 !w-11 shrink-0" onClick={() => send()} aria-label="Send">
                <Send size={18} />
              </button>
            </div>
            <button
              className="mt-1.5 flex items-center gap-1 text-[10px] label3"
              onClick={() => {
                addFlag({ from: other.id, to: me.id, matchId: m.id, categories: ['pressure'], score: 0.5, excerpt: t('User report', 'Raport utilizator'), action: 'nudged' })
                toast(t('Reported. Safety team notified.', 'Raportat. Echipa de siguranță a fost anunțată.'), 'ok')
              }}
            >
              <FlagIcon size={10} /> {t('Report', 'Raportează')}
            </button>
          </>
        ) : (
          <div className="rounded-2xl bg-surface2 p-3 text-center text-[12px] label2">{t('Chat locked: under-18s only chat with people their age they met in person.', 'Chat blocat: sub 18 ani vorbești doar cu oameni de vârsta ta cunoscuți în persoană.')}</div>
        )}
      </div>
    </div>
  )
}

function Bubble({ msg, mine }: { msg: Message; mine: boolean }) {
  const t = useT()
  const nav = useNavigate()
  const { w, me } = useMe()
  if (msg.kind === 'meetup') {
    const mu = w.meetups.find((x) => x.id === msg.meetupId)
    const e = EVENTS[w.eventId]
    const totem = e.totems.find((x) => x.id === mu?.totem)
    return (
      <div className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
        <div className="w-[78%] overflow-hidden rounded-[20px] bg-surface2" style={{ boxShadow: `inset 0 0 0 1px ${mu?.color ?? '#fff'}66` }}>
          <div className="flex items-center gap-3 p-3" style={{ background: `linear-gradient(90deg, ${mu?.color}33, transparent)` }}>
            <div className="flex h-11 w-11 items-center justify-center rounded-full text-[15px] font-black text-black" style={{ background: mu?.color, boxShadow: `0 0 20px ${mu?.color}` }}>
              #{mu?.totem}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-[.1em] label3">{t('Meet at the Light', 'Ne vedem la Lumină')}</div>
              <div className="truncate text-[14px] font-bold">{totem?.name}</div>
              <div className="text-[12px] label2">{mu?.minute}</div>
            </div>
          </div>
          <div className="flex items-center justify-between px-3 py-2 text-[11px]">
            <span className={cx('font-bold', mu?.status === 'met' ? 'text-accent' : mu?.status === 'accepted' ? 'text-white' : 'label3')}>
              {mu?.status === 'met' ? '✓ ' + t('Met for real', 'Cunoscuți pe bune') : mu?.status === 'accepted' ? '✓ ' + t('Accepted', 'Acceptat') : t('Proposed', 'Propus')}
            </span>
            <div className="flex gap-1.5">
              {!mine && mu?.status === 'proposed' && (
                <button className="btn btn-primary btn-s !h-7" onClick={() => me && acceptMeetup(mu.id, me.id)}>
                  {t('Accept', 'Accept')}
                </button>
              )}
              <button className="btn btn-quiet btn-s !h-7" onClick={() => nav('/app/totems')}>
                {t('Open', 'Deschide')}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }
  if (msg.kind === 'dedicatie') {
    const l = LYRICS.find((x) => x.id === msg.lyricId)
    return (
      <div className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
        <div className="w-[78%] rounded-[20px] p-4" style={{ background: `linear-gradient(135deg, hsl(${l?.hue ?? 0} 80% 40%), #111)` }}>
          <div className="text-[10px] font-black uppercase tracking-[.1em] text-white/70">
            <Music2 size={11} className="mr-1 inline" /> Dedicație
          </div>
          <div className="h-display mt-1 text-[22px]">“{l?.line}”</div>
          <div className="mt-1 text-[11px] text-white/70">{msg.text}</div>
        </div>
      </div>
    )
  }
  return (
    <div className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cx('max-w-[78%] whitespace-pre-wrap rounded-[20px] px-4 py-2.5 text-[14px] leading-snug', mine ? 'rounded-br-md bg-accent text-accentfg' : 'rounded-bl-md bg-surface2')}>{msg.text}</div>
    </div>
  )
}
