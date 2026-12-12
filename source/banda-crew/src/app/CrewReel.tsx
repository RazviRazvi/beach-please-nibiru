import { clip } from '../assets'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Clapperboard, Plus, Sparkles, Check, Share2, Download, Users, ScanLine, Zap, Music2, Wand2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { addClip, artistById, crewOf, festTime, getUser, saveReel, shareReel, useMe, world, track, hash, type Clip } from '../lib/store'
import { ai, scoreFrame, type ReelPlan } from '../lib/ai'
import { EVENTS } from '../data/catalog'
import { useT } from '../lib/i18n'
import { Avatar, cx, Sheet, TopBar, toast } from '../components/ui'
import { ReelPlayer, type ReelPlayerHandle } from './ReelPlayer'

const BPM: Record<string, number> = { uzi: 150, yeat: 140, trippie: 130, swae: 100, don: 120, tyla: 112, cench: 142, ken: 150, future: 140, bug: 92, puya: 96, quavo: 134, beckyg: 100, lucenzo: 128, inna: 126, astan: 128, carlas: 104, irina: 100, andra: 110, motans: 118, bugn: 92, puyan: 96, drummers: 120, planets: 122 }

export default function CrewReel() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const e = EVENTS[w.eventId]
  const crew = me ? crewOf(me.id, w) : undefined
  const members = crew ? crew.members : me ? [me.id] : []
  const pre: 'bp' | 'nb' = e.skin === 'bp' ? 'bp' : 'nb'
  // Seeded demo attendees get a deterministic camera roll so the crew pooling is visible.
  const botRoll = (id: string): Clip[] => {
    const n = 1 + Math.floor(hash(id + 'roll') * 6)
    const m = 1 + ((n + 2) % 6)
    return [n, m].map((k, i) => ({ id: `${id}-c${k}`, src: clip(pre, k), by: id, at: 0, festTime: `${21 + i}:${String(Math.floor(hash(id + i) * 59)).padStart(2, '0')}`, kind: 'demo' as const }))
  }
  const seenSrc = new Set<string>()
  const pool: Clip[] = members
    .flatMap((id) => (getUser(id, w)?.bot ? botRoll(id) : w.rolls[id] ?? []))
    .filter((c) => (seenSrc.has(c.src) ? false : (seenSrc.add(c.src), true)))
  const [sel, setSel] = useState<string[]>([])
  const [artistId, setArtistId] = useState<string>('')
  const [step, setStep] = useState<'pick' | 'cutting' | 'preview'>('pick')
  const [plan, setPlan] = useState<ReelPlan | null>(null)
  const [scores, setScores] = useState<Record<string, number>>({})
  const [shareOpen, setShareOpen] = useState(false)
  const [recording, setRecording] = useState(false)
  const [reelId, setReelId] = useState<string | null>(null)
  const player = useRef<ReelPlayerHandle>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // artists they saw (liked + caught drops), within this event
  const seen = useMemo(() => {
    const ids = new Set<string>()
    members.forEach((id) => getUser(id, w)?.likes.forEach((a) => e.artists.some((x) => x.id === a) && ids.add(a)))
    w.drops.filter((d) => members.includes(d.user)).forEach((d) => {
      const s = e.sets.find((x) => x.id === d.setId)
      if (s) ids.add(s.artist)
    })
    return Array.from(ids)
  }, [members.join(), w.drops.length, e.id])

  useEffect(() => {
    if (!artistId && seen[0]) setArtistId(seen[0])
  }, [seen[0]])
  useEffect(() => {
    if (!sel.length && pool.length) setSel(pool.slice(0, 6).map((c) => c.id))
  }, [pool.length])

  if (!me) return null
  const artist = artistById(artistId)
  const clipsSel = pool.filter((c) => sel.includes(c.id))

  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 10 ? s : [...s, id]))

  const cut = async () => {
    if (clipsSel.length < 3) return toast(t('Pick at least 3 clips', 'Alege minim 3 clipuri'), 'warn')
    setStep('cutting')
    const sc: Record<string, number> = {}
    for (const c of clipsSel) sc[c.id] = await scoreFrame(c.src)
    setScores(sc)
    await new Promise((r) => setTimeout(r, 1400))
    const p = ai.cutReel(
      clipsSel.map((c) => ({ id: c.id, energy: sc[c.id] + (c.drop ? 0.5 : 0) })),
      BPM[artistId] ?? 128,
      20000,
    )
    setPlan(p)
    const r = saveReel({ crewId: crew?.id, by: me.id, artist: artistId, song: artist?.songs[0] ?? 'Live', clipIds: clipsSel.map((c) => c.id) })
    setReelId(r.id)
    setStep('preview')
  }

  const onUpload = (files: FileList | null) => {
    if (!files) return
    Array.from(files)
      .slice(0, 6)
      .forEach((f) => {
        const url = URL.createObjectURL(f)
        addClip(me.id, { src: url, festTime: festTime(world.get()), kind: 'upload', stage: e.stages[0].id })
      })
    toast(t('Added to your roll', 'Adăugate în galerie'), 'ok')
  }

  const exportVideo = async () => {
    if (!player.current) return
    setRecording(true)
    const blob = await player.current.record()
    setRecording(false)
    if (!blob) return toast(t('Recording not supported here', 'Înregistrarea nu e suportată aici'), 'warn')
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `crew-reel-${(crew?.name ?? me.name).replace(/\s+/g, '-').toLowerCase()}.${ext}`
    a.click()
    if (reelId) shareReel(reelId, me.id, 'download')
    toast(t('Reel saved', 'Reel salvat'), 'ok')
  }

  const reelClips = clipsSel.map((c) => ({ id: c.id, src: c.src }))

  return (
    <div>
      <TopBar
        title={<span className="h-display text-[22px]">Crew Reel</span>}
        right={
          step === 'preview' ? (
            <button className="btn btn-quiet btn-s" onClick={() => setStep('pick')}>
              {t('Edit', 'Editează')}
            </button>
          ) : undefined
        }
      />

      {/* Crew header */}
      <div className="px-4 pt-4">
        <div className="card flex items-center gap-3 p-3">
          <div className="flex -space-x-3">
            {members.slice(0, 5).map((id) => (
              <Avatar key={id} user={getUser(id, w)} size={38} className="rounded-full ring-2 ring-bg" />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-bold">{crew?.name ?? t('Solo reel', 'Reel solo')}</div>
            <div className="text-[11px] label3">
              {crew ? `${members.length} ${t('members · clips pooled from everyone’s roll', 'membri · clipuri adunate de la toți')}` : t('Add friends by touch to pool their clips', 'Adaugă prieteni prin atingere ca să le folosești clipurile')}
            </div>
          </div>
          <button className="btn btn-quiet btn-s" onClick={() => nav('/app/scan')}>
            <Users size={13} /> {crew ? '+' : t('Crew', 'Crew')}
          </button>
        </div>
      </div>

      {step === 'pick' && (
        <>
          {/* Track */}
          <div className="mt-5 px-4">
            <div className="eyebrow mb-2">{t('1 · Track by an artist you saw', '1 · Piesă de la un artist pe care l-ați văzut')}</div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {seen.map((id) => {
                const a = artistById(id)!
                return (
                  <button key={id} onClick={() => setArtistId(id)} className={cx('shrink-0 rounded-2xl px-3 py-2 text-left', artistId === id ? 'bg-accent text-accentfg' : 'bg-surface2')}>
                    <div className="text-[13px] font-bold">{a.name}</div>
                    <div className={cx('text-[10px]', artistId === id ? 'text-black/60' : 'label3')}>
                      <Music2 size={9} className="mr-0.5 inline" />
                      {a.songs[0] ?? 'Live'} · {BPM[id] ?? 128} BPM
                    </div>
                  </button>
                )
              })}
              {!seen.length && <div className="text-[12px] label3">{t('Swipe artists first', 'Dă swipe la artiști întâi')}</div>}
            </div>
          </div>

          {/* Clips */}
          <div className="mt-5 px-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="eyebrow">
                {t('2 · Your crew’s shots', '2 · Clipurile crew-ului')} · {sel.length}/10
              </div>
              <button className="text-[11px] font-bold text-accent" onClick={() => fileRef.current?.click()}>
                <Plus size={12} className="inline" /> {t('Camera roll', 'Galerie')}
              </button>
              <input ref={fileRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(ev) => onUpload(ev.target.files)} />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {pool.map((c) => {
                const on = sel.includes(c.id)
                const by = getUser(c.by, w)
                return (
                  <button key={c.id} onClick={() => toggle(c.id)} className="relative aspect-[9/14] overflow-hidden rounded-xl">
                    <img src={c.src} className={cx('h-full w-full object-cover transition', !on && 'opacity-40 grayscale')} alt="" />
                    <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/80 to-transparent p-1.5 pt-6">
                      <Avatar user={by} size={16} />
                      <span className="text-[9px] font-bold">{c.festTime}</span>
                      {c.drop && <Zap size={10} className="ml-auto text-accent" />}
                    </div>
                    {on && (
                      <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accentfg">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            {!pool.length && <div className="card p-4 text-[13px] label2">{t('No clips yet. Catch a Drop Sync or add from your camera roll.', 'Niciun clip încă. Prinde un Drop Sync sau adaugă din galerie.')}</div>}
          </div>

          <div className="px-4 pb-6 pt-5">
            <button className="btn btn-primary btn-l w-full" onClick={cut} disabled={sel.length < 3 || !artistId}>
              <Wand2 size={18} /> {t('AI beat-cut 20s reel', 'Montaj AI pe beat · 20s')}
            </button>
            <p className="mt-2 text-center text-[11px] label3">{t('AI scores every shot for energy and cuts on the beat. The best shot lands on the drop.', 'AI-ul dă scor fiecărui cadru și taie pe beat. Cel mai tare cadru cade pe drop.')}</p>
          </div>
        </>
      )}

      {step === 'cutting' && (
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <motion.div className="flex h-24 w-24 items-center justify-center rounded-full bg-accent text-accentfg" animate={{ scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 60 / (BPM[artistId] ?? 128) }}>
            <Clapperboard size={40} />
          </motion.div>
          <div className="h-display mt-6 text-[30px]">{t('Cutting on the beat…', 'Montăm pe beat…')}</div>
          <div className="mt-4 w-full space-y-1.5 text-left text-[12px]">
            {[t('Scoring shots: motion, light, faces', 'Scor cadre: mișcare, lumină, fețe'), `${t('Detecting beat grid', 'Detectăm grila de beat')} · ${BPM[artistId] ?? 128} BPM`, t('Placing the best shot on the drop', 'Punem cel mai bun cadru pe drop')].map((s, i) => (
              <motion.div key={s} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.4 }} className="flex items-center gap-2 label2">
                <Sparkles size={12} className="text-accent" /> {s}
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {step === 'preview' && plan && (
        <div className="px-4 pb-8 pt-4">
          <div className="mx-auto w-[78%]">
            <ReelPlayer
              ref={player}
              plan={plan}
              clips={reelClips}
              autoPlay
              overlay={{
                title: crew?.name ?? me.name,
                sub: `${artist?.name ?? ''} · “${artist?.songs[0] ?? 'Live'}”`,
                crew: crew?.name ?? me.name,
                accent: e.skin === 'bp' ? '#00FF00' : '#FFA0D1',
                brand: e.brand,
                time: `${t.l(e.day)}`,
              }}
            />
          </div>
          <div className="mt-3 flex justify-center gap-4 text-[11px] label3">
            <span>{plan.segments.length} {t('cuts', 'tăieturi')}</span>
            <span>{plan.bpm} BPM</span>
            <span>
              {t('drop at', 'drop la')} {(plan.dropAtMs / 1000).toFixed(1)}s
            </span>
          </div>
          <div className="mt-2 flex gap-1 overflow-x-auto">
            {clipsSel.map((c) => (
              <div key={c.id} className="shrink-0 text-center">
                <img src={c.src} className="h-12 w-8 rounded object-cover" alt="" />
                <div className="text-[9px] font-bold text-accent">{Math.round((scores[c.id] ?? 0) * 100)}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className="btn btn-primary" onClick={exportVideo} disabled={recording}>
              <Download size={16} /> {recording ? t('Rendering 20s…', 'Randare 20s…') : t('Save video', 'Salvează')}
            </button>
            <button className="btn btn-quiet" onClick={() => setShareOpen(true)}>
              <Share2 size={16} /> {t('Share', 'Distribuie')}
            </button>
          </div>
          <button className="btn btn-quiet mt-2 w-full" onClick={() => nav('/app/unboxed')}>
            {t('Unbox my whole night', 'Rezumatul întregii nopți')} →
          </button>
        </div>
      )}

      <Sheet open={shareOpen} onClose={() => setShareOpen(false)} title={t('Share reel', 'Distribuie')}>
        <div className="grid grid-cols-4 gap-3 pb-4">
          {['TikTok', 'Instagram', 'WhatsApp', t('Crew chat', 'Chat crew')].map((ch) => (
            <button
              key={ch}
              className="card flex flex-col items-center gap-2 p-3 text-[11px] font-bold"
              onClick={() => {
                if (reelId) shareReel(reelId, me.id, ch)
                track('reel_share_' + ch.toLowerCase().replace(/\s/g, '_'), me.id)
                setShareOpen(false)
                toast(`${t('Shared to', 'Distribuit pe')} ${ch} · #BeachPlease`, 'ok')
              }}
            >
              <Share2 size={18} className="text-accent" />
              {ch}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
