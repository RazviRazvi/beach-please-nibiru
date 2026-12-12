import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { QrCode, ScanLine, Lightbulb, Stamp, Users, ShieldX, Camera } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { artistById, completeHandshake, createHandshake, getUser, handshakeWithBot, stampPassport, totemCheckIn, useMe, world, canConnect, allPeople, sameBand, type HandshakeResult } from '../lib/store'
import { EVENTS } from '../data/catalog'
import { useT } from '../lib/i18n'
import { Avatar, cx, QR, TopBar, toast, ArtistArt, PhonePortal } from '../components/ui'
import { blip, haptic } from '../lib/audio'

type Mode = 'show' | 'scan'

export default function Scan() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const [mode, setMode] = useState<Mode>('show')
  const [code, setCode] = useState<string | null>(null)
  const [flood, setFlood] = useState<{ res: HandshakeResult; other?: string } | null>(null)
  const [manual, setManual] = useState('')
  const [camOn, setCamOn] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const e = EVENTS[w.eventId]

  // create my handshake code
  useEffect(() => {
    if (!me || mode !== 'show') return
    const hs = createHandshake(me.id)
    setCode(hs.code)
    const iv = setInterval(() => setCode(createHandshake(me.id).code), 60000)
    return () => clearInterval(iv)
  }, [me?.id, mode])

  // listen: someone scanned my code
  const mine = code ? w.handshakes.find((h) => h.code === code) : undefined
  useEffect(() => {
    // A blocked cross-age scan is silent for the code owner: nothing happens on their phone.
    if (mine && mine.status === 'done' && mine.result && !flood) {
      haptic([40, 60, 40])
      blip(mine.status === 'done' ? 1046 : 220, 0.25)
      setFlood({ res: mine.result, other: mine.with })
    }
  }, [mine?.status])

  // camera (real QR scanning on supported devices)
  useEffect(() => {
    if (!camOn) return
    let stream: MediaStream | null = null
    let raf = 0
    let stopped = false
    const BD = (window as any).BarcodeDetector
    const det = BD ? new BD({ formats: ['qr_code'] }) : null
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment' } })
      .then((s) => {
        stream = s
        if (videoRef.current) {
          videoRef.current.srcObject = s
          videoRef.current.play()
        }
        const loop = async () => {
          if (stopped) return
          if (det && videoRef.current && videoRef.current.readyState >= 2) {
            try {
              const r = await det.detect(videoRef.current)
              if (r[0]?.rawValue) {
                handleScan(r[0].rawValue)
                return
              }
            } catch {
              /* ignore */
            }
          }
          raf = requestAnimationFrame(loop)
        }
        loop()
      })
      .catch(() => {
        toast(t('Camera unavailable: use demo codes below', 'Camera indisponibilă: folosește codurile demo'), 'warn')
        setCamOn(false)
      })
    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((x) => x.stop())
    }
  }, [camOn])

  if (!me) return null

  const handleScan = (raw: string) => {
    setCamOn(false)
    const v = raw.trim()
    // crew://hs/CODE | crew://totem/N | crew://stage/ID
    const m = v.match(/crew:\/\/(hs|totem|stage)\/([\w-]+)/i) ?? (v.length === 6 ? ['', 'hs', v.toUpperCase()] : null)
    if (!m) return toast(t('Not a Crew, Please! code', 'Nu e un cod Crew, Please!'), 'warn')
    const [, kind, val] = m
    if (kind === 'hs') {
      const res = completeHandshake(val.toUpperCase(), me.id)
      if (res.reason === 'not_found') return toast(t('Code expired. Ask them to refresh.', 'Cod expirat. Roagă-i să-l reîmprospăteze.'), 'warn')
      const hs = world.get().handshakes.find((h) => h.code === val.toUpperCase())
      haptic([40, 60, 40])
      blip(res.ok ? 1046 : 220, 0.25)
      setFlood({ res, other: hs?.from })
    } else if (kind === 'totem') {
      const n = Number(val)
      const mu = totemCheckIn(me.id, n)
      blip(880, 0.15)
      toast(mu?.status === 'met' ? t('You found each other! Met for real ✓', 'V-ați găsit! Cunoscuți pe bune ✓') : `${t('Checked in at totem', 'Check-in la totemul')} #${n} · ${t("I'm here", 'Sunt aici')}`, 'ok')
      nav('/app/totems')
    } else if (kind === 'stage') {
      const st = stampPassport(me.id, val)
      blip(990, 0.15)
      toast(st ? `${t('Stamped', 'Ștampilat')}: ${e.stages.find((s) => s.id === val)?.name}` : t('Already stamped tonight', 'Deja ștampilat diseară'), st ? 'ok' : 'warn')
      if (st) nav('/app/passport')
    }
  }

  // nearby demo people (same band only: minors never see adults)
  // Minors never see adults' names or photos; the list only ever shows the same age band.
  const nearby = allPeople(w)
    .filter((p) => p.id !== me.id && p.bot && sameBand(me, p))
    .slice(0, 6)
  const otherDevicesWaiting = w.handshakes.filter((h) => h.status === 'waiting' && h.from !== me.id && !getUser(h.from, w)?.bot && Date.now() - h.at < 120000)

  return (
    <div className="flex min-h-full flex-col">
      <TopBar
        title={<span className="h-display text-[22px]">{t('Scan', 'Scanează')}</span>}
        right={
          <div className="flex rounded-full bg-surface2 p-1">
            {(['show', 'scan'] as const).map((k) => (
              <button key={k} onClick={() => setMode(k)} className={cx('h-7 rounded-full px-3 text-[11px] font-extrabold', mode === k ? 'bg-accent text-accentfg' : 'label2')}>
                {k === 'show' ? t('My code', 'Codul meu') : t('Scan', 'Scanează')}
              </button>
            ))}
          </div>
        }
      />

      {mode === 'show' ? (
        <div className="flex flex-col items-center px-5 pt-5">
          <p className="eyebrow text-center">{t('Wristband Handshake · face to face only', 'Handshake · doar față în față')}</p>
          <h2 className="h-display mt-1 text-center text-[32px]">{t('Hold up to a friend', 'Arată-l unui prieten')}</h2>
          <div className="relative mt-5">
            <div className="absolute -inset-4 rounded-[34px] opacity-60 blur-2xl" style={{ background: 'rgb(var(--accent))' }} />
            <div className="relative">{code && <QR value={`crew://hs/${code}`} size={210} />}</div>
          </div>
          <div className="mt-4 font-mono text-[28px] font-bold tracking-[.3em]">{code}</div>
          <div className="text-[11px] label3">{t('Refreshes every 60s · can’t be screenshotted and reused', 'Se schimbă la 60s · nu poate fi refolosit din screenshot')}</div>
          <div className="mt-5 grid w-full grid-cols-3 gap-2 text-center text-[11px]">
            {[
              [<Users size={16} key="u" />, t('Met for real + crew', 'Cunoscuți + crew')],
              [<ScanLine size={16} key="s" />, t('Trade a missing card', 'Schimbați o carte')],
              [<Lightbulb size={16} key="l" />, me.band === 'minor' ? t('Unlocks chat (same age)', 'Deblochează chat (aceeași vârstă)') : t('Unlocks chat', 'Deblochează chat')],
            ].map(([ic, l], i) => (
              <div key={i} className="card flex flex-col items-center gap-1 p-3">
                <span className="text-accent">{ic}</span>
                <span className="label2">{l}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-[11px] label3">{t('On a real wristband this is an NFC tap: touch your phone to their wristband.', 'Pe brățara reală e un tap NFC: atinge telefonul de brățara lor.')}</p>
        </div>
      ) : (
        <div className="px-4 pt-4">
          <div className="scan-frame relative mx-auto aspect-square w-full max-w-[300px] overflow-hidden rounded-[24px] bg-black/50">
            {camOn ? <video ref={videoRef} className="h-full w-full object-cover" playsInline muted /> : <Camera size={40} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-25" />}
            <span className="scan-line" />
          </div>
          <div className="mt-3 flex gap-2">
            <button className="btn btn-quiet btn-s flex-1" onClick={() => setCamOn((x) => !x)}>
              <Camera size={14} /> {camOn ? t('Stop camera', 'Oprește camera') : t('Use camera', 'Folosește camera')}
            </button>
            <input value={manual} onChange={(ev) => setManual(ev.target.value.toUpperCase())} placeholder={t('or type code', 'sau scrie codul')} className="input !h-[34px] flex-1 !rounded-full !text-[13px] font-mono uppercase" maxLength={6} />
            <button className="btn btn-primary btn-s" onClick={() => manual && handleScan(manual)} disabled={manual.length !== 6}>
              OK
            </button>
          </div>

          {!!otherDevicesWaiting.length && (
            <div className="mt-4">
              <div className="eyebrow mb-2">{t('Demo · phones showing their code', 'Demo · telefoane care își arată codul')}</div>
              {otherDevicesWaiting.slice(0, 2).map((h) => {
                const u = getUser(h.from, w)
                // The screen only shows a QR. Identity is revealed after a successful same-band scan.
                const visible = sameBand(me, u)
                return (
                  <button key={h.code} onClick={() => handleScan(`crew://hs/${h.code}`)} className="card-accent mb-2 flex w-full items-center gap-3 rounded-card p-3 text-left">
                    {visible ? <Avatar user={u} size={40} /> : <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface3"><QrCode size={18} /></span>}
                    <div className="flex-1">
                      <div className="font-bold">{visible ? u?.name : t('A phone showing a code', 'Un telefon cu un cod')}</div>
                      <div className="font-mono text-[11px] label3">{h.code}</div>
                    </div>
                    <QrCode size={18} className="text-accent" />
                  </button>
                )
              })}
            </div>
          )}

          <div className="mt-4 eyebrow mb-2">{t('Demo · people next to you', 'Demo · oameni lângă tine')}</div>
          <div className="grid grid-cols-3 gap-2">
            {nearby.map((p) => (
              <button
                key={p.id}
                className="card flex flex-col items-center gap-1 p-2.5"
                onClick={() => {
                  const res = handshakeWithBot(me.id, p.id)
                  haptic([40, 60, 40])
                  blip(res.ok ? 1046 : 220, 0.25)
                  setFlood({ res, other: p.id })
                }}
              >
                <Avatar user={p} size={44} />
                <span className="text-[12px] font-bold">{p.name}</span>
                <span className="text-[9px] label3">{p.band === 'minor' ? '<18' : p.age}</span>
              </button>
            ))}
          </div>

          <div className="mt-5 eyebrow mb-2">{t('Demo · venue codes', 'Demo · coduri din locație')}</div>
          <div className="grid grid-cols-2 gap-2">
            {e.totems.slice(0, 2).map((x) => (
              <button key={x.id} className="card flex items-center gap-2 p-3 text-left text-[12px]" onClick={() => handleScan(`crew://totem/${x.id}`)}>
                <Lightbulb size={16} className="shrink-0 text-accent" /> {t('Totem', 'Totem')} #{x.id}
              </button>
            ))}
            {e.stages.map((s) => (
              <button key={s.id} className="card flex items-center gap-2 p-3 text-left text-[12px]" onClick={() => handleScan(`crew://stage/${s.id}`)}>
                <Stamp size={16} className="shrink-0 text-accent" /> {s.name} {t('screen', 'ecran')}
              </button>
            ))}
          </div>
          <div className="h-6" />
        </div>
      )}

      {/* Colour flood: both phones flood the same colour */}
      <PhonePortal>
      <AnimatePresence>
        {flood && <Flood res={flood.res} otherId={flood.other} onClose={() => setFlood(null)} />}
      </AnimatePresence>
      </PhonePortal>
    </div>
  )
}

function Flood({ res, otherId, onClose }: { res: HandshakeResult; otherId?: string; onClose: () => void }) {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const other = getUser(otherId, w)
  const e = EVENTS[w.eventId]
  const crew = w.crews.find((c) => c.id === res.crewId)
  const isA = me && world.get().handshakes.find((h) => h.from === me.id && h.with === otherId)
  const myCards = (isA ? res.cardsAB : res.cardsBA) ?? []
  const match = me && other ? w.matches.find((m) => (m.a === me.id && m.b === other.id) || (m.b === me.id && m.a === other.id)) : undefined
  const stage = e.stages.find((s) => s.id === res.stage)

  if (!res.ok)
    return (
      <motion.div className="absolute inset-0 z-[85] flex flex-col items-center justify-center bg-[#1a0505] p-8 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <ShieldX size={56} className="text-danger" />
        <div className="h-display mt-4 text-[34px]">{t('Can’t connect', 'Conectare blocată')}</div>
        <p className="mt-2 text-[14px] label2">{t('Under-18s and adults can’t connect in this app. Nothing was saved and the other person wasn’t notified.', 'Minorii și adulții nu se pot conecta în aplicație. Nu s-a salvat nimic și celălalt nu a fost notificat.')}</p>
        <button className="btn btn-quiet mt-6" onClick={onClose}>
          OK
        </button>
      </motion.div>
    )

  return (
    <motion.div className="absolute inset-0 z-[85] flex flex-col overflow-y-auto" style={{ background: res.color }} initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(150% at 50% 50%)' }} exit={{ opacity: 0 }} transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }}>
      <div className="flex flex-1 flex-col items-center px-6 pb-8 pt-14 text-black">
        <div className="flex -space-x-5">
          <Avatar user={me} size={90} className="rounded-full ring-4 ring-black/80" />
          <Avatar user={other} size={90} className="rounded-full ring-4 ring-black/80" />
        </div>
        <div className="mt-5 rounded-full border-2 border-black px-4 py-1 text-[11px] font-black uppercase tracking-[.2em]">{t('Met for real', 'Cunoscuți pe bune')}</div>
        <div className="h-display mt-3 text-center text-[46px] text-black">
          {me?.name} × {other?.name}
        </div>
        <div className="mt-1 font-mono text-[14px] font-bold">
          {stage?.name} · {res.festTime} · {e.brand}
        </div>
        {crew && (
          <div className="mt-5 w-full rounded-2xl bg-black/85 p-4 text-white">
            <div className="text-[10px] font-black uppercase tracking-[.14em] text-white/60">{t('Crew formed by touch', 'Crew format prin atingere')}</div>
            <div className="h-display mt-1 text-[26px]">{crew.name}</div>
            <div className="mt-2 flex -space-x-2">
              {crew.members.map((id) => (
                <Avatar key={id} user={getUser(id, w)} size={30} className="rounded-full ring-2 ring-black" />
              ))}
            </div>
          </div>
        )}
        {!!myCards.length && (
          <div className="mt-3 w-full rounded-2xl bg-black/85 p-4 text-white">
            <div className="text-[10px] font-black uppercase tracking-[.14em] text-white/60">{t('Card received face to face', 'Carte primită față în față')}</div>
            <div className="mt-2 flex items-center gap-3">
              {myCards.map((id) => {
                const a = artistById(id)!
                return <ArtistArt key={id} artist={a} className="h-[84px] w-[60px] rounded-lg" showStage={false} />
              })}
              <div className="text-[14px] font-bold">
                {myCards.map((id) => artistById(id)?.name).join(', ')}
                <div className="text-[11px] font-normal text-white/60">{t('added to your collection', 'adăugată în colecție')}</div>
              </div>
            </div>
          </div>
        )}
        <div className="mt-auto flex w-full flex-col gap-2 pt-6">
          {match && (
            <button
              className="btn btn-l w-full bg-black text-white"
              onClick={() => {
                onClose()
                nav(`/app/chat/${match.id}`)
              }}
            >
              {t('Open chat', 'Deschide chat')}
            </button>
          )}
          <button
            className="btn btn-l w-full bg-black/15 text-black"
            onClick={() => {
              onClose()
              nav('/app/reel')
            }}
          >
            {t('Make a Crew Reel', 'Fă un Crew Reel')}
          </button>
          <button className="btn w-full text-black/70" onClick={onClose}>
            {t('Close', 'Închide')}
          </button>
        </div>
      </div>
    </motion.div>
  )
}
