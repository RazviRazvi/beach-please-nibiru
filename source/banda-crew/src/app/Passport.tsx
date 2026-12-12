import { BRAND } from '../assets'
import { useMemo } from 'react'
import { Stamp as StampIcon, Gift, Sparkles, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getUser, useMe, hash, allPeople } from '../lib/store'
import { EVENTS } from '../data/catalog'
import { useT } from '../lib/i18n'
import { Avatar, cx, TopBar } from '../components/ui'

/** Season Passport: stamps for each set / NIBIRU night across the 74-day season. */
export default function Passport() {
  const t = useT()
  const nav = useNavigate()
  const { me, w } = useMe()
  const stamps = me ? w.stamps[me.id] ?? [] : []
  const nb = EVENTS.nb27
  const nights = useMemo(() => new Set(stamps.filter((s) => s.event === 'nb27').map((s) => s.night)), [stamps.length])
  if (!me) return null
  const tonight = 23
  const met = w.met.filter((m) => m.a === me.id || m.b === me.id).map((m) => (m.a === me.id ? m.b : m.a))
  // "2 people you met are going tonight"
  const metPeople = met.map((id) => getUser(id, w)).filter(Boolean)
  const goingTonight = (metPeople.length ? metPeople : allPeople(w).filter((p) => p.bot && p.band === me.band).slice(0, 3)).filter((p) => hash(p!.id + 'tonight') > 0.3).slice(0, 3)
  const milestones = [
    { n: 3, en: 'Bonus Lineup Pack', ro: 'Pachet Line-up bonus' },
    { n: 7, en: 'Free Promenade day', ro: 'Zi gratuită pe Promenadă' },
    { n: 12, en: 'Arena fast-lane for a weekend', ro: 'Fast-lane Arena un weekend' },
    { n: 20, en: '2028 season pass at 1 leu', ro: 'Abonament 2028 la 1 leu' },
  ]
  const count = stamps.length

  return (
    <div>
      <TopBar back title={<span className="h-display text-[22px]">{t('Season Passport', 'Pașaport de sezon')}</span>} />
      <div className="px-4 pt-4">
        <div className="card-accent relative overflow-hidden rounded-card p-5">
          <img src={BRAND.nibiruPlanet} alt="" className="absolute -right-10 -top-10 h-40 w-40 opacity-60" />
          <div className="eyebrow">NIBIRU 2027 · 24 Jun – 5 Sep</div>
          <div className="h-display mt-1 text-[48px]">
            {count} <span className="text-[22px] label2">{t('stamps', 'ștampile')}</span>
          </div>
          <div className="text-[12px] label2">
            {nights.size} {t('of 74 nights', 'din 74 de nopți')} · {t('scan the rotating QR on any stage screen', 'scanează QR-ul de pe orice ecran de scenă')}
          </div>
          <button className="btn btn-primary btn-s mt-3" onClick={() => nav('/app/scan')}>
            <StampIcon size={13} /> {t('Stamp tonight', 'Ștampilează diseară')}
          </button>
        </div>

        {/* AI recap / social nudge */}
        <div className="card mt-3 flex items-center gap-3 p-4">
          <div className="flex -space-x-3">
            {goingTonight.map((p) => (
              <Avatar key={p!.id} user={p} size={36} className="rounded-full ring-2 ring-surface" />
            ))}
          </div>
          <div className="flex-1 text-[13px]">
            <div className="font-bold">
              {goingTonight.length === 1
                ? t('1 person you met is going tonight', '1 persoană pe care ai cunoscut-o vine diseară')
                : `${goingTonight.length} ${t('people you met are going tonight', 'oameni pe care i-ai cunoscut vin diseară')}`}
            </div>
            <div className="text-[11px] label3">{goingTonight.map((p) => p!.name).join(', ')} · NIBIRU Arena</div>
          </div>
          <Users size={18} className="text-accent" />
        </div>

        <div className="card mt-3 p-4">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[.12em] text-accent">
            <Sparkles size={12} /> {t('AI recap', 'Recap AI')}
          </div>
          <p className="mt-1 text-[13px] label2">
            {t(
              `You’re a ${count > 8 ? 'weekend regular' : 'rising regular'}: ${stamps.filter((s) => s.stage === 'arena').length} Arena nights, mostly Fridays. Next unlock in ${Math.max(0, (milestones.find((m) => m.n > count)?.n ?? count) - count)} stamps.`,
              `Ești ${count > 8 ? 'un obișnuit de weekend' : 'pe cale să devii un obișnuit'}: ${stamps.filter((s) => s.stage === 'arena').length} nopți în Arena, mai ales vinerea. Următorul premiu în ${Math.max(0, (milestones.find((m) => m.n > count)?.n ?? count) - count)} ștampile.`,
            )}
          </p>
        </div>
      </div>

      {/* Calendar */}
      <div className="mt-5 px-4">
        <div className="eyebrow mb-2">{t('74-night season', 'Sezon de 74 de nopți')}</div>
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 74 }, (_, i) => i + 1).map((n) => (
            <div key={n} className={cx('flex aspect-square items-center justify-center rounded-md text-[9px] font-bold', nights.has(n) ? 'bg-accent text-accentfg' : n === tonight ? 'ring-1 ring-accent text-accent' : n < tonight ? 'bg-white/5 label3' : 'bg-white/[.02] text-white/20')}>
              {n}
            </div>
          ))}
        </div>
      </div>

      {/* Milestones */}
      <div className="mt-5 px-4 pb-6">
        <div className="eyebrow mb-2">{t('Wristband perks', 'Perk-uri pe brățară')}</div>
        <div className="space-y-2">
          {milestones.map((m) => (
            <div key={m.n} className={cx('card flex items-center gap-3 p-3', count >= m.n && 'card-accent')}>
              <span className={cx('flex h-10 w-10 items-center justify-center rounded-full text-[13px] font-black', count >= m.n ? 'bg-accent text-accentfg' : 'bg-surface3')}>{m.n}</span>
              <div className="flex-1 text-[14px] font-bold">{t(m.en, m.ro)}</div>
              {count >= m.n ? <Gift size={18} className="text-accent" /> : <span className="text-[11px] label3">{m.n - count} {t('to go', 'rămase')}</span>}
            </div>
          ))}
        </div>
        <div className="mt-4 eyebrow mb-2">{t('Stamps', 'Ștampile')}</div>
        <div className="flex flex-wrap gap-2">
          {stamps
            .slice()
            .reverse()
            .map((s) => {
              const ev = EVENTS[s.event]
              const st = ev.stages.find((x) => x.id === s.stage) ?? nb.stages[0]
              return (
                <div key={s.id} className="flex h-16 w-16 -rotate-6 flex-col items-center justify-center rounded-full border-2 border-dashed text-center" style={{ borderColor: `hsl(${st.hue} 90% 70%)`, color: `hsl(${st.hue} 90% 75%)` }}>
                  <div className="text-[8px] font-black uppercase leading-tight">{st.short}</div>
                  <div className="text-[13px] font-black">#{s.night}</div>
                </div>
              )
            })}
        </div>
      </div>
    </div>
  )
}
