import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Nfc, QrCode, ShieldCheck, Check, Lock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { WRISTBANDS, EVENTS, type Wristband } from '../data/catalog'
import { device, signInWristband, world } from '../lib/store'
import { useT } from '../lib/i18n'
import { AppMark, Aurora, BrandLogo, cx } from '../components/ui'
import { blip, haptic } from '../lib/audio'

type Step = 'intro' | 'choose' | 'reading' | 'verified'

export default function Welcome() {
  const t = useT()
  const nav = useNavigate()
  const w = world.use()
  const e = EVENTS[w.eventId]
  const d = device.use()
  const [step, setStep] = useState<Step>('intro')
  const [mode, setMode] = useState<'nfc' | 'qr'>('nfc')
  const [wb, setWb] = useState<Wristband | null>(null)

  const read = (x: Wristband) => {
    setWb(x)
    setStep('reading')
    haptic(20)
    setTimeout(() => {
      blip(1320, 0.12)
      haptic([30, 40, 30])
      setStep('verified')
    }, 1700)
  }
  const go = () => {
    if (!wb) return
    signInWristband(wb)
    nav('/app/swipe')
  }

  return (
    <div className="relative flex min-h-full flex-col">
      <div className="absolute inset-0 -z-0">
        <img src={e.hero} alt="" className="h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(rgba(5,5,5,.55) 0%, rgba(5,5,5,0) 26%, rgba(5,5,5,.1) 46%, rgba(5,5,5,.88) 72%, rgb(var(--bg)) 100%)' }} />
        <Aurora />
      </div>

      <div className="relative z-10 flex items-center justify-between px-5 pt-3">
        <BrandLogo size={40} />
        <div className="flex rounded-full bg-black/50 p-1 backdrop-blur">
          {(['en', 'ro'] as const).map((l) => (
            <button key={l} onClick={() => device.patch({ lang: l })} className={cx('h-7 rounded-full px-3 text-[11px] font-extrabold uppercase', d.lang === l ? 'bg-white text-black' : 'text-white/70')}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="relative z-10 mt-auto px-5 pb-8">
        <AnimatePresence mode="wait">
          {step === 'intro' && (
            <motion.div key="intro" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <p className="eyebrow flex items-center gap-2 !text-white/80">
                <span className="tri" /> {e.dates} <span className="tri" /> {e.place.split(',')[0]}
              </p>
              <AppMark />
              <h1 className="h-display mt-2 text-[54px]">
                {t('Everyone here is', 'Toată lumea aici e')} <em className="hl">{t('real.', 'reală.')}</em>
              </h1>
              <p className="mt-3 text-[15px] font-medium leading-snug label2">
                {t('Sign in with your festival wristband. Your age was verified at check-in, so there are no fake profiles and no catfish.', 'Intri cu brățara de festival. Vârsta ți-a fost verificată la check-in: fără profiluri false, fără catfish.')}
              </p>
              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  className="btn btn-primary btn-l w-full"
                  onClick={() => {
                    setMode('nfc')
                    setStep('choose')
                  }}
                >
                  <Nfc size={18} /> {t('Tap your wristband', 'Atinge brățara')}
                </button>
                <button
                  className="btn btn-glass btn-l w-full"
                  onClick={() => {
                    setMode('qr')
                    setStep('choose')
                  }}
                >
                  <QrCode size={18} /> {t('Scan wristband QR', 'Scanează QR-ul brățării')}
                </button>
              </div>
              <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] label3">
                <Lock size={11} /> {t('No phone number. No password. No public photo for under-18s.', 'Fără număr de telefon. Fără parolă. Fără poză publică sub 18 ani.')}
              </p>
            </motion.div>
          )}

          {step === 'choose' && (
            <motion.div key="choose" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="relative mx-auto mb-6 flex h-[180px] w-[180px] items-center justify-center">
                {mode === 'nfc' ? (
                  <>
                    <span className="nfc-ring" />
                    <span className="nfc-ring" style={{ animationDelay: '.7s' }} />
                    <span className="nfc-ring" style={{ animationDelay: '1.4s' }} />
                    <div className="flex h-24 w-24 items-center justify-center rounded-full bg-accent text-accentfg">
                      <Nfc size={44} />
                    </div>
                  </>
                ) : (
                  <div className="scan-frame relative h-full w-full rounded-[20px] bg-black/40">
                    <span className="scan-line" />
                    <QrCode size={80} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-30" />
                  </div>
                )}
              </div>
              <h2 className="h-display text-center text-[34px]">{mode === 'nfc' ? t('Hold your wristband to the back of your phone', 'Ține brățara lângă spatele telefonului') : t('Point the camera at your wristband QR', 'Îndreaptă camera spre QR-ul brățării')}</h2>
              <p className="mt-2 text-center text-[12px] label3">{t('Demo: pick a wristband to scan', 'Demo: alege o brățară de scanat')}</p>
              <div className="mt-4 space-y-2">
                {WRISTBANDS.map((x) => {
                  const taken = Object.values(w.users).some((u) => u.uid === x.uid)
                  return (
                    <button key={x.uid} onClick={() => read(x)} className="card flex w-full items-center gap-3 p-3 text-left active:scale-[.99]">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface3 font-mono text-[10px] font-bold">{x.age < 18 ? '16' : '18+'}</div>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-[13px] font-bold">{x.uid}</div>
                        <div className="truncate text-[12px] label3">
                          {x.pass} · {x.checkIn.split('·')[0]}
                        </div>
                      </div>
                      {taken && <span className="pill">{t('signed in elsewhere', 'deja folosită')}</span>}
                    </button>
                  )
                })}
              </div>
              <button className="btn btn-quiet mt-4 w-full" onClick={() => setStep('intro')}>
                {t('Back', 'Înapoi')}
              </button>
            </motion.div>
          )}

          {step === 'reading' && (
            <motion.div key="reading" className="flex flex-col items-center py-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="relative flex h-40 w-40 items-center justify-center">
                <span className="nfc-ring" />
                <span className="nfc-ring" style={{ animationDelay: '.5s' }} />
                <motion.div className="h-24 w-24 rounded-full border-4 border-accent border-t-transparent" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.9, ease: 'linear' }} />
              </div>
              <div className="mt-6 font-mono text-[14px] text-accent">{wb?.uid}</div>
              <div className="mt-1 text-[13px] label2">{t('Checking ticket & check-in record…', 'Verificăm biletul și check-in-ul…')}</div>
            </motion.div>
          )}

          {step === 'verified' && wb && (
            <motion.div key="verified" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
              <div className="card-accent rounded-card p-5">
                <div className="flex items-center gap-2 text-accent">
                  <ShieldCheck size={20} />
                  <span className="text-[12px] font-black uppercase tracking-[.1em]">{t('Verified at check-in', 'Verificat la check-in')}</span>
                </div>
                <div className="mt-4 flex items-center gap-4">
                  {wb.photo && wb.age >= 18 ? (
                    <img src={wb.photo} className="h-16 w-16 rounded-full object-cover" alt="" />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent3 text-black">
                      <ShieldCheck size={28} />
                    </div>
                  )}
                  <div>
                    <div className="h-display text-[34px]">{wb.name}</div>
                    <div className="text-[13px] label2">
                      {wb.age} · {wb.from}
                    </div>
                  </div>
                </div>
                <div className="mt-4 space-y-1.5 text-[13px]">
                  {[t('Ticket: ', 'Bilet: ') + wb.pass, wb.checkIn, wb.age < 18 ? t('Under-18 mode: only people your age that you met in person', 'Mod sub 18: doar persoane de vârsta ta cunoscute în persoană') : t('18+ verified: you only see 18+', '18+ verificat: vezi doar persoane 18+')].map((x) => (
                    <div key={x} className="flex items-start gap-2">
                      <Check size={15} className="mt-0.5 shrink-0 text-accent" /> <span className="label2">{x}</span>
                    </div>
                  ))}
                </div>
              </div>
              <button className="btn btn-primary btn-l mt-4 w-full" onClick={go}>
                {t("Let's go", 'Hai')} →
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
