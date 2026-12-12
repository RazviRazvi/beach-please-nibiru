import { LayoutDashboard, RotateCcw, Smartphone, Zap } from 'lucide-react'
import { EVENTS, type EventId } from './data/catalog'
import { world, setEvent, resetDemo, festTime, startDrop, festNow } from './lib/store'
import { toMin } from './lib/clock'
import { AppMark, BrandLogo, Aurora, Marquee, useNow } from './components/ui'

/** Desktop presentation stage: two live phones (A and B) side by side, sharing one realtime "backend". */
export default function DemoStage() {
  const w = world.use()
  useNow(1000)
  const e = EVENTS[w.eventId]
  const nextDropSet = [...e.sets].sort((a, b) => Math.abs(toMin(a.dropAt ?? a.start) - festNow(w)) - Math.abs(toMin(b.dropAt ?? b.start) - festNow(w)))[0]
  return (
    <div className="skin-page grain relative min-h-screen overflow-x-hidden">
      <div className="relative">
        <Aurora cols={22} />
      </div>
      <header className="relative z-10 mx-auto flex max-w-[1500px] flex-wrap items-center gap-4 px-6 pt-5">
        <div className="glass flex h-14 flex-1 items-center gap-4 rounded-full px-5" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
          <BrandLogo size={30} />
          <span className="h-6 w-px bg-white/15" />
          <AppMark small />
          <span className="ml-2 hidden text-[12px] font-semibold label3 md:inline">Prototype · {e.dates} · {e.place}</span>
          <div className="ml-auto flex items-center gap-2">
            <div className="flex rounded-full bg-surface2 p-1">
              {(Object.keys(EVENTS) as EventId[]).map((id) => (
                <button key={id} onClick={() => setEvent(id)} className={`h-8 rounded-full px-3 text-[12px] font-bold transition ${w.eventId === id ? 'bg-accent text-accentfg' : 'label2'}`}>
                  {EVENTS[id].brand}
                </button>
              ))}
            </div>
            <button className="btn btn-quiet btn-s" onClick={() => startDrop(nextDropSet.id, 128)} title="Trigger a Drop Sync on every phone">
              <Zap size={14} /> Drop
            </button>
            <a href={`${location.pathname}#/admin`} target="_blank" rel="noreferrer" className="btn btn-primary btn-s">
              <LayoutDashboard size={14} /> Admin
            </a>
            <button
              className="btn btn-quiet btn-s btn-icon !w-[34px]"
              title="Reset demo"
              onClick={() => {
                if (confirm('Reset all demo data on every phone?')) {
                  resetDemo()
                  location.reload()
                }
              }}
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid max-w-[1500px] grid-cols-1 items-start gap-8 px-6 pb-10 pt-8 xl:grid-cols-[1fr_auto_auto_1fr]">
        <aside className="hidden max-w-[360px] xl:block">
          <p className="eyebrow flex items-center gap-2">
            <span className="tri" /> {e.dates} <span className="tri" /> {e.place}
          </p>
          <h1 className="h-display mt-3 text-[64px]">
            Nobody is <em className="hl">alone</em> at the festival anymore.
          </h1>
          <p className="mt-4 text-[15px] font-medium leading-relaxed label2">
            The official app for meeting people at Beach, Please! and NIBIRU. Sign in with your wristband: your age was already verified at check-in. Two live phones share one realtime backend, so whatever you do on phone A shows up on phone B and in the admin dashboard.
          </p>
          <div className="mt-6 space-y-2 text-[13px] label2">
            {[
              ['1', 'Phone A: tap the wristband → swipe 5 artists → Twin Reveal'],
              ['2', 'Phone B: sign in as another wristband (try the 16-year-old)'],
              ['3', 'Scan → Show my code on A, Scan a code on B → Met for real + crew + card trade'],
              ['4', 'Meet → match → AI common ground → meetup at a lit totem'],
              ['5', 'Type a risky message in Romanian → Guardian steps in'],
              ['6', 'Hit Drop → every phone turns into a pixel → Crew Reel'],
            ].map(([n, t]) => (
              <div key={n} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-black text-accentfg">{n}</span>
                <span className="pt-0.5">{t}</span>
              </div>
            ))}
          </div>
        </aside>

        {(['A', 'B'] as const).map((d) => (
          <div key={d} className="mx-auto flex flex-col items-center gap-3">
            <div className="flex items-center gap-2 text-[12px] font-bold label2">
              <Smartphone size={14} /> Phone {d}
              <a className="text-accent underline-offset-2 hover:underline" href={`${location.pathname}#/app?d=${d}`} target="_blank" rel="noreferrer">
                open ↗
              </a>
            </div>
            <div className="relative rounded-[58px] bg-[#111] p-[12px] shadow-[0_40px_120px_-30px_rgba(0,0,0,.9),inset_0_0_0_2px_#2a2a2a]">
              <div className="absolute left-1/2 top-[22px] z-20 h-[30px] w-[110px] -translate-x-1/2 rounded-full bg-black" />
              <iframe name={d} title={`Phone ${d}`} src={`${location.pathname}#/app?d=${d}`} className="block rounded-[46px] bg-black" style={{ width: 390, height: 844, border: 0 }} allow="camera; microphone; autoplay" />
            </div>
          </div>
        ))}

        <aside className="hidden max-w-[340px] xl:block">
          <div className="card p-5">
            <div className="eyebrow">Festival clock</div>
            <div className="h-display mt-1 text-[56px] tabular-nums">{festTime(w, true)}</div>
            <div className="text-[13px] label2">{e.day.en}</div>
            <div className="mt-4 eyebrow">Live now</div>
            <div className="mt-2 space-y-1.5">
              {e.sets
                .filter((s) => toMin(s.start) <= festNow(w) && festNow(w) < toMin(s.end))
                .map((s) => (
                  <div key={s.id} className="flex items-center gap-2 text-[13px]">
                    <span className="live-dot" />
                    <b>{e.artists.find((a) => a.id === s.artist)?.name}</b>
                    <span className="label3">{e.stages.find((x) => x.id === s.stage)?.name}</span>
                  </div>
                ))}
            </div>
          </div>
          <div className="card mt-4 p-5 text-[13px] label2">
            <div className="eyebrow mb-2">Shipped in this prototype</div>
            Wristband sign-in · Artist swipe · Twin Reveal · People (solo/crew) · AI common ground, first message & meetup · Meet at the Light totems · Guardian (RO) · Lineup Packs · Met for real & crew by touch · Drop Sync · Crew Reel · Night Unboxed → presale · Season Passport · Dedicație (Plan B) · Admin dashboard
          </div>
        </aside>
      </main>
      <Marquee items={e.artists.map((a) => a.name)} className="relative z-10" />
      <p className="relative z-10 py-6 text-center text-[11px] label3">Demo prototype. Line-ups and lyrics are placeholders · People photos are AI-generated · Brand assets © Beach, Please! / NIBIRU</p>
    </div>
  )
}
