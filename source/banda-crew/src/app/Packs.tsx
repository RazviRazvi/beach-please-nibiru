import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Gift, Lock, Ticket, ScanLine, Check } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { artistById, openPack, redeemPerk, useMe } from '../lib/store'
import { EVENTS, type Artist } from '../data/catalog'
import { useT } from '../lib/i18n'
import { ArtistArt, cx, QR, Sheet, TopBar, useTilt, PhonePortal } from '../components/ui'
import { blip, haptic } from '../lib/audio'

export function FoilCard({ artist, count = 1, owned = true, className = '', big, mini }: { artist: Artist; count?: number; owned?: boolean; className?: string; big?: boolean; mini?: boolean }) {
  const ref = useTilt(big ? 18 : 12)
  return (
    <div ref={ref} className={cx('foil relative aspect-[5/7] overflow-hidden rounded-[14px]', className)} style={{ boxShadow: artist.rare && owned ? '0 0 0 2px rgb(var(--gold)), 0 12px 30px -10px rgb(var(--gold) / .6)' : 'inset 0 0 0 1px rgba(255,255,255,.12)' }}>
      {owned ? (
        <>
          <ArtistArt artist={artist} big={big} hideName={mini} className="absolute inset-0" />
          {artist.rare && <div className="holo" />}
          {artist.rare && <div className="holo-sparkle" />}
          <div className="foil-shine" />
          {artist.rare && <span className="absolute right-2 top-2 rounded-full bg-gold px-2 py-0.5 text-[9px] font-black text-black">★ RARE</span>}
          {count > 1 && <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-black">×{count}</span>}
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-surface2 p-2 text-center">
          <Lock size={16} className="label3" />
          <div className="text-[10px] font-bold label3">{artist.name}</div>
        </div>
      )}
    </div>
  )
}

export default function Packs() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const [opening, setOpening] = useState<string[] | null>(null)
  const [stage, setStage] = useState<'sealed' | 'torn' | 'done'>('sealed')
  const [revealed, setRevealed] = useState(0)
  const [perkCode, setPerkCode] = useState<string | null>(null)
  if (!me) return null
  const e = EVENTS[w.eventId]
  const inv = w.inventory[me.id] ?? {}
  const packs = w.packs[me.id] ?? { available: 0, opened: 0 }
  const perks = (w.perks[me.id] ?? []).filter((p) => p.event === e.id)
  const owned = e.artists.filter((a) => (inv[a.id] ?? 0) > 0).length

  const startOpen = () => {
    haptic(20)
    setOpening([])
    setStage('sealed')
    setRevealed(0)
  }
  const tear = () => {
    const cards = openPack(me.id)
    haptic([30, 30, 60])
    blip(300, 0.2)
    setOpening(cards)
    setStage('torn')
  }
  const reveal = () => {
    if (!opening) return
    const next = revealed + 1
    const a = artistById(opening[revealed])
    haptic(a?.rare ? [60, 40, 120] : 15)
    blip(a?.rare ? 1568 : 660 + revealed * 110, a?.rare ? 0.35 : 0.08)
    setRevealed(next)
    if (next >= opening.length) setStage('done')
  }
  const perk = perkCode ? perks.find((p) => p.code === perkCode) : undefined

  return (
    <div>
      <TopBar title={<span className="h-display text-[22px]">{t('Lineup Packs', 'Pachete Line-up')}</span>} right={<span className="pill">{owned}/{e.artists.length}</span>} />

      {/* Pack */}
      <div className="px-4 pt-4">
        <div className="card-accent relative overflow-hidden rounded-card p-5">
          <div className="flex items-center gap-4">
            <motion.div animate={packs.available ? { rotate: [-3, 3, -3] } : {}} transition={{ repeat: Infinity, duration: 2.2 }} className="relative h-[110px] w-[80px] shrink-0 overflow-hidden rounded-[12px]" style={{ background: 'linear-gradient(160deg, rgb(var(--accent)), rgb(var(--accent2)))' }}>
              <div className="holo" />
              <div className="absolute inset-0 flex flex-col items-center justify-center text-black">
                <Gift size={26} />
                <div className="mt-1 text-[10px] font-black">×5</div>
              </div>
            </motion.div>
            <div className="flex-1">
              <div className="h-display text-[28px]">
                {packs.available} {t(packs.available === 1 ? 'pack' : 'packs', 'pachete')}
              </div>
              <p className="text-[12px] label2">{t('5 tilt-foil artist cards, 1 rare guaranteed. Missing cards? Only by scanning people face to face.', '5 cărți foil, 1 rară garantat. Îți lipsesc? Doar scanând oameni față în față.')}</p>
              <button className="btn btn-primary btn-s mt-3" disabled={!packs.available} onClick={startOpen}>
                {t('Tear it open', 'Deschide-l')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Stage sets */}
      {e.stages.map((s) => {
        const set = e.artists.filter((a) => a.stage === s.id)
        const have = set.filter((a) => (inv[a.id] ?? 0) > 0).length
        const claim = perks.find((p) => p.stage === s.id)
        return (
          <div key={s.id} className="mt-6">
            <div className="flex items-end justify-between px-4">
              <div>
                <div className="h-display text-[24px]">{s.name}</div>
                <div className="text-[11px] label3">
                  {have}/{set.length} · {t('Complete set unlocks', 'Setul complet deblochează')}: <span className="text-white/80">{t.l(s.perk)}</span>
                </div>
              </div>
              {claim ? (
                <button className="btn btn-primary btn-s" onClick={() => setPerkCode(claim.code)}>
                  <Ticket size={13} /> {claim.redeemed ? t('Used', 'Folosit') : t('Perk', 'Perk')}
                </button>
              ) : (
                <span className="pill">{set.length - have} {t('missing', 'lipsă')}</span>
              )}
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10 mx-4">
              <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(have / set.length) * 100}%` }} />
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 px-4">
              {set.map((a) => (
                <FoilCard key={a.id} artist={a} count={inv[a.id] ?? 0} owned={(inv[a.id] ?? 0) > 0} />
              ))}
            </div>
          </div>
        )
      })}

      <div className="mx-4 mb-6 mt-6 flex items-center gap-3 rounded-card border border-dashed p-4 hair">
        <ScanLine className="shrink-0 text-accent" />
        <div className="flex-1 text-[12px] label2">{t('Duplicates are trade bait. Scan someone in person: you each get a card you’re missing.', 'Dublurile sunt pentru schimb. Scanează pe cineva în persoană: fiecare primește o carte care-i lipsește.')}</div>
        <button className="btn btn-quiet btn-s" onClick={() => nav('/app/scan')}>
          {t('Scan', 'Scanează')}
        </button>
      </div>

      {/* Opening overlay */}
      <PhonePortal>
      <AnimatePresence>
        {opening && (
          <motion.div className="absolute inset-0 z-[85] flex flex-col items-center justify-center px-6" style={{ background: "rgba(0,0,0,.94)", backdropFilter: "blur(8px)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {stage === 'sealed' && (
              <>
                <motion.div
                  className="relative h-[340px] w-[240px] cursor-grab overflow-hidden rounded-[22px] active:cursor-grabbing"
                  style={{ background: 'linear-gradient(160deg, rgb(var(--accent)), rgb(var(--accent2)) 70%, rgb(var(--accent3)))' }}
                  drag="y"
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={0.5}
                  onDragEnd={(_, i) => {
                    if (Math.abs(i.offset.y) > 80) tear()
                  }}
                  onClick={tear}
                  animate={{ y: [0, -8, 0] }}
                  transition={{ repeat: Infinity, duration: 1.6 }}
                >
                  <div className="holo" />
                  <div className="holo-sparkle" />
                  <div className="absolute inset-x-0 top-[18%] border-t-2 border-dashed border-black/40" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-black">
                    <div className="h-display text-[44px] !text-black">{e.brand}</div>
                    <div className="mt-1 text-[12px] font-black uppercase tracking-[.2em]">Lineup Pack · ×5</div>
                  </div>
                </motion.div>
                <div className="mt-6 text-[13px] label2">{t('Swipe or tap to tear', 'Trage sau atinge ca să rupi')}</div>
              </>
            )}
            {stage !== 'sealed' && (
              <>
                {/* current card (big) */}
                <div className="relative h-[360px] w-[257px]" data-testid="pack-stage">
                  {stage === 'torn' && opening[revealed] && (
                    <>
                      {/* remaining stack peeking behind */}
                      {opening.slice(revealed + 1).map((_, k) => (
                        <div key={k} className="absolute inset-0 rounded-[14px]" style={{ transform: `translateY(${-(k + 1) * 6}px) scale(${1 - (k + 1) * 0.03})`, zIndex: 10 - k, background: 'linear-gradient(160deg, rgb(var(--surface3)), rgb(var(--surface)))', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.12)' }} />
                      ))}
                      <motion.div key={revealed} className="absolute inset-0 z-20 cursor-pointer" data-testid="pack-card" initial={{ rotateY: 90, scale: 0.9 }} animate={{ rotateY: 0, scale: 1 }} transition={{ type: 'spring', damping: 18, stiffness: 180 }} onClick={reveal}>
                        <FoilCard artist={artistById(opening[revealed])!} big className="h-full w-full" />
                        {artistById(opening[revealed])?.rare && <motion.div className="pointer-events-none absolute -inset-6 -z-10 rounded-[30px] blur-2xl" style={{ background: 'rgb(var(--gold))' }} animate={{ opacity: [0.3, 0.8, 0.3] }} transition={{ repeat: Infinity, duration: 1.4 }} />}
                      </motion.div>
                    </>
                  )}
                  {stage === 'done' && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      {opening.map((id, i) => (
                        <motion.div key={i} className="absolute w-[120px]" initial={{ y: 0, rotate: 0 }} animate={{ x: (i - 2) * 52, y: Math.abs(i - 2) * 10, rotate: (i - 2) * 9 }} transition={{ type: 'spring', damping: 16, delay: i * 0.05 }} style={{ zIndex: i }}>
                          <FoilCard artist={artistById(id)!} />
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
                {/* revealed so far */}
                {stage === 'torn' && (
                  <div className="mt-5 flex h-[60px] gap-1.5">
                    {opening.slice(0, revealed).map((id, i) => (
                      <motion.div key={i} initial={{ y: -40, opacity: 0, scale: 1.5 }} animate={{ y: 0, opacity: 1, scale: 1 }} className="w-[43px]">
                        <FoilCard artist={artistById(id)!} mini />
                      </motion.div>
                    ))}
                  </div>
                )}
                <div className="mt-6 text-center">
                  {stage === 'torn' ? (
                    <div className="text-[13px] label2">
                      {opening[revealed] && artistById(opening[revealed])?.rare ? <b className="text-gold">★ {t('RARE PULL!', 'CARTE RARĂ!')} </b> : null}
                      {t('Tap for the next card', 'Atinge pentru următoarea')} · {revealed + 1}/5
                    </div>
                  ) : (
                    <>
                      <div className="h-display text-[30px]">{t('Pack opened!', 'Pachet deschis!')}</div>
                      <button className="btn btn-primary mt-3" onClick={() => setOpening(null)}>
                        <Check size={16} /> {t('Add to collection', 'Adaugă în colecție')}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      </PhonePortal>

      <Sheet open={!!perk} onClose={() => setPerkCode(null)} title={t('Your perk', 'Perk-ul tău')}>
        {perk && (
          <div className="flex flex-col items-center pb-4 text-center">
            <div className="h-display text-[30px]">{t.l(e.stages.find((s) => s.id === perk.stage)?.perk)}</div>
            <div className="mt-1 text-[12px] label3">
              {t('Sponsored by', 'Oferit de')} {e.stages.find((s) => s.id === perk.stage)?.perk.sponsor}
            </div>
            <div className="mt-4">
              <QR value={`crew://perk/${perk.code}`} size={180} />
            </div>
            <div className="mt-3 font-mono text-[18px] font-bold">{perk.code}</div>
            {perk.redeemed ? (
              <div className="mt-3 pill pill-accent">✓ {t('Redeemed', 'Folosit')}</div>
            ) : (
              <button className="btn btn-primary mt-4 w-full" onClick={() => redeemPerk(me.id, perk.code)}>
                {t('Staff: mark as redeemed', 'Staff: marchează folosit')}
              </button>
            )}
            <p className="mt-3 text-[11px] label3">{t('Show this at the bar / gate. Linked to your wristband, so it can’t be transferred.', 'Arată codul la bar / poartă. E legat de brățară și nu poate fi transferat.')}</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}
