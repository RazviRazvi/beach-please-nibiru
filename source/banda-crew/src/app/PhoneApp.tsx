import { lazy, Suspense, useEffect } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Flame, MessageCircle, ScanLine, Layers, Clapperboard } from 'lucide-react'
import { device, incomingWaves, useMe, world } from '../lib/store'
import { useT } from '../lib/i18n'
import { cx, Toasts, useNow } from '../components/ui'
import { EVENTS } from '../data/catalog'
import { fmt, nowMin } from '../lib/clock'
import Welcome from './Welcome'
import ArtistSwipe from './ArtistSwipe'
import TwinReveal from './TwinReveal'
import Home from './Home'
import Radar from './Radar'
import People from './People'
import Meet from './Meet'
import Chats from './Chats'
import Chat from './Chat'
import Scan from './Scan'
import Packs from './Packs'
import CrewReel from './CrewReel'
import Me from './Me'
import Passport from './Passport'
import Totems from './Totems'
import DropOverlay from './DropOverlay'
import Unboxed from './Unboxed'
import Dedicatie from './Dedicatie'
// the map (Leaflet + tiles) loads only when opened, so the app itself stays light
const FestivalMap = lazy(() => import('./FestivalMap'))

function StatusBar() {
  const { w } = useMe()
  useNow(10000)
  const inFrame = window.self !== window.top
  if (!inFrame) return null
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[90] flex h-[50px] items-center justify-between px-8 pt-1 text-[15px] font-semibold">
      <span className="tabular-nums">{fmt(nowMin(w.clock))}</span>
      <span className="flex items-center gap-1.5 text-[12px]">
        <span className="tracking-tighter">●●●●</span>
        <span>5G</span>
        <span className="ml-1 inline-flex h-[12px] w-[24px] items-center rounded-[4px] border border-white/60 p-[1.5px]">
          <span className="h-full w-[70%] rounded-[2px] bg-white" />
        </span>
      </span>
    </div>
  )
}

/**
 * Word navigation: four destinations as words, plus one green action for the wristband.
 * The original five-icon bar is kept below as IconTabBar; to go back, render it instead of TabBar.
 */
function TabBar() {
  const t = useT()
  const { me, w } = useMe()
  const unread = me ? w.matches.filter((m) => m.a === me.id || m.b === me.id).length : 0
  const packs = me ? w.packs[me.id]?.available ?? 0 : 0
  const waves = me ? incomingWaves(me, w).length : 0 // waves waiting for an answer
  const words = [
    { to: '/app/home', label: t('Now', 'Acum'), badge: 0 },
    { to: '/app/map', label: t('Map', 'Hartă'), badge: 0 },
    { to: '/app/people', label: t('Meet', 'Oameni'), badge: unread + waves },
    { to: '/app/packs', label: t('Packs', 'Pachete'), badge: packs },
    { to: '/app/reel', label: 'Crew', badge: 0 },
  ]
  return (
    <nav className="glass absolute inset-x-0 bottom-0 z-50 flex h-[84px] items-start justify-between gap-3 pl-5 pr-4 pt-3" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,.07)' }}>
      <div className="flex min-w-0 items-center gap-3.5 overflow-x-auto">
        {words.map((x) => (
          <NavLink key={x.to} to={x.to} className={({ isActive }) => cx('h-display relative flex h-11 shrink-0 items-center text-[20px]', isActive ? 'text-white' : 'text-white/40')}>
            {({ isActive }) => (
              <>
                {x.label}
                {!!x.badge && <span className="-mt-3 ml-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-accent px-1 font-body text-[10px] font-black leading-none tracking-normal text-accentfg">{x.badge}</span>}
                {isActive && <span className="absolute inset-x-0 bottom-0.5 h-[3px] rounded-full bg-accent" />}
              </>
            )}
          </NavLink>
        ))}
      </div>
      <NavLink
        to="/app/scan"
        aria-label={t('Tap a wristband', 'Atinge o brățară')}
        className={({ isActive }) => cx('h-display flex h-11 shrink-0 items-center gap-2 rounded-full bg-accent px-4 text-[17px] text-accentfg shadow-[0_8px_24px_-8px_rgb(var(--accent)/.7)]', isActive && 'ring-4 ring-accent/25')}
      >
        <ScanLine size={20} strokeWidth={2.4} />
        {t.lang === 'en' && 'Tap'}
      </NavLink>
    </nav>
  )
}

function IconTabBar() {
  const t = useT()
  const { me, w } = useMe()
  const unread = me ? w.matches.filter((m) => m.a === me.id || m.b === me.id).length : 0
  const packs = me ? w.packs[me.id]?.available ?? 0 : 0
  const tabs = [
    { to: '/app/home', icon: Flame, label: t('Tonight', 'Diseară') },
    { to: '/app/people', icon: MessageCircle, label: t('Meet', 'Oameni'), badge: unread },
    { to: '/app/scan', icon: ScanLine, label: t('Scan', 'Scanează'), center: true },
    { to: '/app/packs', icon: Layers, label: t('Packs', 'Pachete'), badge: packs },
    { to: '/app/reel', icon: Clapperboard, label: t('Crew', 'Crew') },
  ]
  return (
    <nav className="glass absolute inset-x-0 bottom-0 z-50 flex h-[84px] items-start justify-around px-2 pt-2" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,.07)' }}>
      {tabs.map((tb) => (
        <NavLink key={tb.to} to={tb.to} className={({ isActive }) => cx('relative flex w-16 flex-col items-center gap-1 text-[10px] font-bold', isActive ? 'text-accent' : 'text-white/55')}>
          {({ isActive }) =>
            tb.center ? (
              <>
                <span className={cx('-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accentfg shadow-[0_8px_24px_-6px_rgb(var(--accent)/.7)]', isActive && 'ring-4 ring-accent/25')}>
                  <tb.icon size={24} strokeWidth={2.4} />
                </span>
                <span className={isActive ? 'text-accent' : 'text-white/70'}>{tb.label}</span>
              </>
            ) : (
              <>
                <tb.icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                <span>{tb.label}</span>
                {!!tb.badge && <span className="absolute -top-1 right-3 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-black text-accentfg">{tb.badge}</span>}
              </>
            )
          }
        </NavLink>
      ))}
    </nav>
  )
}

const NO_TABS = ['/app/swipe', '/app/twin', '/app/chat/', '/app/unboxed', '/app/welcome']

export default function PhoneApp() {
  const { me, d } = useMe()
  const loc = useLocation()
  const w = world.use()
  const skin = EVENTS[w.eventId].skin
  const inFrame = window.self !== window.top
  useEffect(() => {
    document.documentElement.lang = d.lang
  }, [d.lang])

  // Each event (Beach, Please! / NIBIRU night) has its own line-up: if the user hasn't swiped
  // any artist of the current event yet, send them through artist swipe + Twin Reveal again.
  const evArtists = EVENTS[w.eventId].artists
  const needsEventSwipe = !!me && d.onboarded && !evArtists.some((a) => me.likes.includes(a.id) || me.passes.includes(a.id))
  useEffect(() => {
    if (needsEventSwipe) device.patch({ onboarded: false, seenTwin: false })
  }, [needsEventSwipe])
  const gate = !me ? '/app/welcome' : !d.onboarded ? '/app/swipe' : !d.seenTwin ? '/app/twin' : null
  const showTabs = !!me && d.onboarded && !NO_TABS.some((p) => loc.pathname.startsWith(p))

  return (
    <div className={cx('flex min-h-[100dvh] justify-center', !inFrame && 'bg-black')}>
      <div id="phone-root" data-skin={skin} className={cx('skin-page grain relative h-[100dvh] w-full overflow-hidden', !inFrame && 'max-w-[440px] md:my-4 md:h-[min(900px,calc(100dvh-32px))] md:rounded-[36px] md:shadow-[0_0_0_1px_rgba(255,255,255,.08)]')}>
        <StatusBar />
        <div id="scroller" className={cx('absolute inset-0 overflow-y-auto overflow-x-hidden', inFrame && 'pt-[46px]', showTabs && 'pb-[96px]')}>
          <Routes>
            <Route path="welcome" element={me ? <Navigate to="/app" replace /> : <Welcome />} />
            <Route path="swipe" element={me ? <ArtistSwipe /> : <Navigate to="/app/welcome" replace />} />
            <Route path="twin" element={me ? <TwinReveal /> : <Navigate to="/app/welcome" replace />} />
            {gate ? (
              <Route path="*" element={<Navigate to={gate} replace />} />
            ) : (
              <>
                {/* Radar is the home; the original card home stays reachable at /app/classic. */}
                <Route path="home" element={<Radar />} />
                <Route path="classic" element={<Home />} />
                {/* Meet groups people by shared sets with a Wave; the original swipe deck stays at /app/people-classic. */}
                <Route path="people" element={<Meet />} />
                <Route path="people-classic" element={<People />} />
                <Route path="chats" element={<Chats />} />
                <Route path="chat/:id" element={<Chat />} />
                <Route path="scan" element={<Scan />} />
                <Route path="packs" element={<Packs />} />
                <Route path="reel" element={<CrewReel />} />
                <Route path="me" element={<Me />} />
                <Route path="passport" element={<Passport />} />
                <Route path="totems" element={<Totems />} />
                <Route path="unboxed" element={<Unboxed />} />
                <Route path="dedicatie" element={<Dedicatie />} />
                <Route path="map" element={<Suspense fallback={null}><FestivalMap /></Suspense>} />
                <Route path="*" element={<Navigate to="/app/home" replace />} />
              </>
            )}
          </Routes>
        </div>
        {showTabs && <TabBar />}
        {me && <DropOverlay />}
        <Toasts />
      </div>
    </div>
  )
}
