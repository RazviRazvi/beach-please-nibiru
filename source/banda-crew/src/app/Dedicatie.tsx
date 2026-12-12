import { BRAND } from '../assets'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Mic, Sparkles, Send, FlaskConical, Music2 } from 'lucide-react'
import { getUser, matchesOf, otherOf, sendMessage, track, useMe } from '../lib/store'
import { ai } from '../lib/ai'
import { type Lyric } from '../data/catalog'
import { useT } from '../lib/i18n'
import { Avatar, cx, TopBar, toast } from '../components/ui'
import { playBeat } from '../lib/audio'

/** Plan B (runner-up): say one sentence + a name → AI matches a Global Records lyric → 12s replyable clip. */
export default function Dedicatie() {
  const t = useT()
  const { me, w } = useMe()
  const [sentence, setSentence] = useState('')
  const [name, setName] = useState('')
  const [res, setRes] = useState<{ lyric: Lyric; confidence: number } | null>(null)
  const [listening, setListening] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const raf = useRef(0)
  if (!me) return null
  const matches = matchesOf(me.id, w)

  const listen = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) return toast(t('Voice not supported here: type it', 'Vocea nu e suportată aici: scrie'), 'warn')
    const r = new SR()
    r.lang = t.lang === 'ro' ? 'ro-RO' : 'en-US'
    r.onresult = (ev: any) => setSentence(ev.results[0][0].transcript)
    r.onend = () => setListening(false)
    setListening(true)
    r.start()
  }
  const match = () => {
    if (!sentence.trim()) return
    const r = ai.matchLyric(sentence, name)
    setRes(r)
    track('dedicatie_matched', me.id, { mood: r.lyric.mood })
    play()
  }
  const play = () => {
    setPlaying(true)
    const beat = playBeat(96, 12000, 4000, { volume: 0.35 })
    const t0 = performance.now()
    const loop = () => {
      const p = (performance.now() - t0) / 12000
      setProgress(Math.min(1, p))
      if (p < 1) raf.current = requestAnimationFrame(loop)
      else {
        setPlaying(false)
        beat.stop()
      }
    }
    raf.current = requestAnimationFrame(loop)
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const words = res?.lyric.line.split(' ') ?? []
  const shown = Math.ceil(Math.max(0, (progress - 0.15) / 0.6) * words.length)

  return (
    <div>
      <TopBar back title={<span className="h-display text-[22px]">Dedicație</span>} right={<span className="pill">
        <FlaskConical size={11} /> Labs · Plan B
      </span>} />
      <div className="px-4 pt-4">
        <p className="text-[13px] label2">{t('Say one sentence and a name. AI finds the exact Global Records lyric that says what you mean and builds a 12s clip they can reply to.', 'Spune o propoziție și un nume. AI-ul găsește versul Global Records care spune exact ce vrei și face un clip de 12s la care se poate răspunde.')}</p>
        <div className="mt-4 space-y-2">
          <div className="flex gap-2">
            <input className="input flex-1" placeholder={t('e.g. sorry I left without saying bye', 'ex. scuze că am plecat fără să-ți zic')} value={sentence} onChange={(ev) => setSentence(ev.target.value)} />
            <button className={cx('btn btn-icon !h-12 !w-12', listening ? 'btn-primary' : 'btn-quiet')} onClick={listen} aria-label="Voice">
              <Mic size={18} />
            </button>
          </div>
          <input className="input" placeholder={t('Name (e.g. Ana)', 'Nume (ex. Ana)')} value={name} onChange={(ev) => setName(ev.target.value)} />
          <div className="flex flex-wrap gap-1.5">
            {[t('stay one more night', 'rămâi încă o noapte'), t('sorry for last night', 'scuze pentru aseară'), t('same place next year?', 'același loc la anul?'), t('you were the best voice in the crowd', 'ai fost cea mai tare voce din mulțime')].map((s) => (
              <button key={s} className="pill" onClick={() => setSentence(s)}>
                {s}
              </button>
            ))}
          </div>
          <button className="btn btn-primary btn-l w-full" onClick={match} disabled={!sentence.trim()}>
            <Sparkles size={16} /> {t('Find the lyric', 'Găsește versul')}
          </button>
        </div>

        {res && (
          <div className="mt-5">
            <div className="relative mx-auto aspect-[9/16] w-[70%] overflow-hidden rounded-[22px]" style={{ background: `radial-gradient(120% 80% at 30% 10%, hsl(${res.lyric.hue} 90% 55%), #050505 70%)` }} onClick={() => !playing && play()}>
              <div className="absolute inset-0 opacity-20" style={{ background: `url(${BRAND.bpGrain}) 0 0 / 128px repeat`, mixBlendMode: 'overlay' }} />
              <div className="absolute left-4 right-4 top-4 flex items-center justify-between text-[10px] font-black uppercase tracking-[.12em] text-white/80">
                <span>Dedicație {name ? `→ ${name}` : ''}</span>
                <span>{Math.round(res.confidence * 100)}%</span>
              </div>
              <div className="absolute inset-x-4 top-1/2 -translate-y-1/2">
                <div className="h-display text-[30px] leading-[1.05]">
                  {words.map((wd, i) => (
                    <motion.span key={i} className="mr-2 inline-block" animate={{ opacity: i < shown ? 1 : 0.15, y: i < shown ? 0 : 6 }}>
                      {wd}
                    </motion.span>
                  ))}
                </div>
              </div>
              <div className="absolute inset-x-4 bottom-5">
                <div className="flex items-center gap-1.5 text-[11px] text-white/80">
                  <Music2 size={12} /> {res.lyric.song}
                </div>
                <div className="text-[10px] text-white/50">{res.lyric.artist} · {t('placeholder lyric (licensing)', 'vers placeholder (licențiere)')}</div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/20">
                  <div className="h-full bg-white" style={{ width: `${progress * 100}%` }} />
                </div>
              </div>
            </div>
            <div className="eyebrow mb-2 mt-5">{t('Send to a match', 'Trimite unui match')}</div>
            <div className="flex gap-2 overflow-x-auto pb-6">
              {matches.map((m) => {
                const o = getUser(otherOf(m, me.id), w)
                return (
                  <button
                    key={m.id}
                    className="card flex shrink-0 flex-col items-center gap-1 p-3"
                    onClick={() => {
                      sendMessage({ matchId: m.id, from: me.id, text: sentence, kind: 'dedicatie', lyricId: res.lyric.id })
                      toast(`${t('Sent to', 'Trimis lui')} ${o?.name}`, 'ok')
                    }}
                  >
                    <Avatar user={o} size={40} />
                    <span className="text-[11px] font-bold">{o?.name}</span>
                    <Send size={12} className="text-accent" />
                  </button>
                )
              })}
              {!matches.length && <div className="text-[12px] label3">{t('No matches yet', 'Încă niciun match')}</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
