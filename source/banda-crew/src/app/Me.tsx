import { useNavigate } from 'react-router-dom'
import { ShieldCheck, LogOut, Languages, Ticket, Stamp, Users, Heart, Hand } from 'lucide-react'
import { artistById, crewOf, device, setWavePolicy, signOut, useMe, wavePolicyOf, type WavePolicy } from '../lib/store'
import { EVENTS } from '../data/catalog'
import { useT } from '../lib/i18n'
import { Avatar, cx, Stat, TopBar } from '../components/ui'

const WAVE_OPTIONS: { id: WavePolicy; label: { en: string; ro: string }; sub: { en: string; ro: string } }[] = [
  { id: 'sets', label: { en: 'Anyone going to my sets', ro: 'Oricine merge la seturile mele' }, sub: { en: 'People who kept at least one of your artists.', ro: 'Oameni care au păstrat măcar un artist de-al tău.' } },
  { id: 'feed', label: { en: 'People I’ve said Me too with', ro: 'Oameni cu care am zis „Și eu”' }, sub: { en: 'You answered their note, they answered yours, or you share a solo group.', ro: 'Le-ai răspuns la o notă, ți-au răspuns ei, sau sunteți în același grup de solo.' } },
  { id: 'met', label: { en: 'Only people I’ve met', ro: 'Doar oameni pe care i-am cunoscut' }, sub: { en: 'You tapped wristbands in person.', ro: 'V-ați atins brățările în persoană.' } },
  { id: 'nobody', label: { en: 'Nobody for now', ro: 'Nimeni deocamdată' }, sub: { en: 'Pauses new waves. Your chats stay open.', ro: 'Oprește saluturile noi. Chat-urile rămân deschise.' } },
]

export default function Me() {
  const t = useT()
  const nav = useNavigate()
  const { me, w, d } = useMe()
  if (!me) return null
  const e = EVENTS[w.eventId]
  const met = w.met.filter((m) => m.a === me.id || m.b === me.id).length
  const crew = crewOf(me.id, w)
  return (
    <div>
      <TopBar back title={t('Profile', 'Profil')} />
      <div className="flex flex-col items-center px-4 pt-6 text-center">
        <Avatar user={me} size={96} ring />
        <div className="h-display mt-3 text-[36px]">{me.name}</div>
        <div className="text-[13px] label2">
          {me.age} · {me.from}
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-[12px] text-accent">
          <ShieldCheck size={14} /> {t('Wristband verified', 'Brățară verificată')} · {me.uid}
        </div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 px-4">
        <Stat label={t('Met', 'Cunoscuți')} value={met} />
        <Stat label="Matches" value={w.matches.filter((m) => m.a === me.id || m.b === me.id).length} />
        <Stat label="Drops" value={w.drops.filter((x) => x.user === me.id).length} />
      </div>
      <div className="mt-5 px-4">
        <div className="eyebrow mb-2">
          <Heart size={11} className="mr-1 inline" />
          {t('Your artists', 'Artiștii tăi')}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {me.likes.map((a) => (
            <span key={a} className="pill">
              {artistById(a)?.name}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-5 space-y-2 px-4">
        {[
          { icon: Users, label: crew ? crew.name : t('No crew yet', 'Încă fără crew'), to: '/app/reel' },
          { icon: Stamp, label: t('Season Passport', 'Pașaport de sezon'), to: '/app/passport' },
          { icon: Ticket, label: `${me.pass ?? ''} · ${e.brand}`, to: '' },
        ].map((x) => (
          <button key={x.label} onClick={() => x.to && nav(x.to)} className="card flex w-full items-center gap-3 p-4 text-left">
            <x.icon size={18} className="text-accent" />
            <span className="flex-1 text-[14px] font-semibold">{x.label}</span>
          </button>
        ))}
        <div className="card flex items-center gap-3 p-4">
          <Languages size={18} className="text-accent" />
          <span className="flex-1 text-[14px] font-semibold">{t('Language', 'Limba')}</span>
          <div className="flex rounded-full bg-surface2 p-1">
            {(['en', 'ro'] as const).map((l) => (
              <button key={l} onClick={() => device.patch({ lang: l })} className={cx('h-7 rounded-full px-3 text-[11px] font-extrabold uppercase', d.lang === l ? 'bg-accent text-accentfg' : 'label2')}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-3">
            <Hand size={18} className="text-accent" />
            <span className="flex-1 text-[14px] font-semibold">{t('Who can wave at you', 'Cine te poate saluta')}</span>
          </div>
          <p className="mt-1 text-[12px] label3">{t('A wave is only a request. Nobody can message you until you wave back.', 'Un salut e doar o cerere. Nimeni nu îți poate scrie până nu saluți înapoi.')}</p>
          {me.band === 'minor' ? (
            <p className="mt-3 text-[13px] label2">{t('Under-18: only people your age you’ve met in person. This can’t be changed.', 'Sub 18: doar oameni de vârsta ta cunoscuți în persoană. Nu se poate schimba.')}</p>
          ) : (
            <div className="mt-3 space-y-1.5" role="radiogroup" aria-label={t('Who can wave at you', 'Cine te poate saluta')}>
              {WAVE_OPTIONS.map((o) => {
                const on = wavePolicyOf(me) === o.id
                return (
                  <button key={o.id} role="radio" aria-checked={on} onClick={() => setWavePolicy(me.id, o.id)} className={cx('flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left', on ? 'bg-accent/15' : 'bg-surface2')} style={{ boxShadow: on ? 'inset 0 0 0 1px rgb(var(--accent) / .6)' : 'none' }}>
                    <span className={cx('h-4 w-4 shrink-0 rounded-full', on && 'bg-accent')} style={{ boxShadow: on ? 'none' : 'inset 0 0 0 1.5px rgba(255,255,255,.4)' }} />
                    <span>
                      <span className="block text-[14px] font-semibold">{t.l(o.label)}</span>
                      <span className="block text-[11px] label3">{t.l(o.sub)}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <div className="card p-4 text-[12px] label2">
          <div className="mb-1 flex items-center gap-2 font-bold text-white">
            <ShieldCheck size={16} className="text-accent" /> {t('Safety', 'Siguranță')}
          </div>
          {me.band === 'minor'
            ? t('Under-18 mode: hidden from adults, no public photo, chat only with people your age you met in person. Guardian is on.', 'Mod sub 18: ascuns de adulți, fără poză publică, chat doar cu oameni de vârsta ta cunoscuți în persoană. Guardian e activ.')
            : t('18+ only. First meetups are suggested at lit, staffed totems. Guardian is on.', 'Doar 18+. Primele întâlniri sunt propuse la totemuri luminate, cu staff. Guardian e activ.')}
        </div>
        <button
          className="btn btn-quiet mb-6 mt-2 w-full"
          onClick={() => {
            signOut()
            nav('/app/welcome')
          }}
        >
          <LogOut size={16} /> {t('Sign out (demo: switch wristband)', 'Ieși (demo: altă brățară)')}
        </button>
      </div>
    </div>
  )
}
