import { useMemo, useState } from 'react'
import { NavLink, Route, Routes, Navigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Funnel, FunnelChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, LineChart, Legend } from 'recharts'
import { LayoutDashboard, Users, Gamepad2, ShieldAlert, Lightbulb, Radio, Settings2, Zap, Activity, Ticket, Clapperboard, Download, Check, X, AlertTriangle, Smartphone } from 'lucide-react'
import { EVENTS, type EventId } from '../data/catalog'
import { world, getUser, setEvent, startDrop, stopDrop, setClock, setSpeed, festTime, festNow, resetDemo, updateFlag, grantPack, type World, type LogEvent } from '../lib/store'
import { toMin } from '../lib/clock'
import { AppMark, BrandLogo, cx, useNow, Avatar } from '../components/ui'
import { kpis, funnel, hourly, featureAdoption, setPopularity, totemStats, safety, FLAG_LABEL } from './metrics'

const nf = (n: number) => (n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'k' : n.toLocaleString())
const pct = (n: number) => (n * 100).toFixed(n < 0.1 ? 1 : 0) + '%'

function useAccent() {
  const w = world.use()
  return EVENTS[w.eventId].skin === 'bp' ? { a: '#00FF00', b: '#E24CF8', c: '#FFC94D', d: '#00E5FF' } : { a: '#FFA0D1', b: '#C1A5FC', c: '#BCE7FF', d: '#F4C85D' }
}

const tooltipStyle = { contentStyle: { background: '#111', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, fontSize: 12 }, labelStyle: { color: '#fff' }, itemStyle: { color: '#fff' } }

function Kpi({ label, value, sub, icon: Icon, live }: { label: string; value: string; sub?: string; icon: any; live?: number }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <span className="eyebrow !text-[10px]">{label}</span>
        <Icon size={15} className="text-accent" />
      </div>
      <div className="h-display mt-2 text-[34px] tabular-nums">{value}</div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="label3">{sub}</span>
        {!!live && <span className="font-bold text-accent">+{live} live</span>}
      </div>
    </div>
  )
}

function Panel({ title, children, right, className = '' }: { title: string; children: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <div className={cx('card p-5', className)}>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[14px] font-bold">{title}</h3>
        {right}
      </div>
      {children}
    </div>
  )
}

/* ================================================================ Overview */
function Overview() {
  const w = world.use()
  const C = useAccent()
  const k = kpis(w)
  const f = funnel(w)
  const h = hourly(w)
  const adopt = featureAdoption(w)
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Kpi icon={Smartphone} label="Activated wristbands" value={nf(k.activated)} sub={`${pct(k.activationRate)} of ${nf(k.attendance)}`} live={k.live.signins} />
        <Kpi icon={Users} label="Met for real" value={nf(k.metForReal)} sub="face-to-face scans" live={k.live.met} />
        <Kpi icon={Activity} label="Matches" value={nf(k.matches)} sub={`${nf(k.messages)} messages`} live={k.live.matches} />
        <Kpi icon={Lightbulb} label="Totem meetups" value={nf(k.meetupsDone)} sub={`${pct(k.meetupsDone / k.meetups)} show-up rate`} live={k.live.meetupsDone} />
        <Kpi icon={Clapperboard} label="Crew Reels" value={nf(k.reels)} sub={`${nf(k.reelShares)} shares`} live={k.live.reels} />
        <Kpi icon={Ticket} label="Presale intents" value={nf(k.presale)} sub={`${pct(k.presale / k.activated)} conversion`} live={k.live.presale} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Activity tonight (by festival hour)">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={h}>
              <defs>
                <linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={C.a} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={C.a} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gb" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={C.b} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={C.b} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
              <XAxis dataKey="hour" stroke="rgba(255,255,255,.4)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="rgba(255,255,255,.4)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={nf} />
              <Tooltip {...tooltipStyle} />
              <Area type="monotone" dataKey="active" name="Active users" stroke={C.a} fill="url(#ga)" strokeWidth={2} />
              <Area type="monotone" dataKey="matches" name="Matches" stroke={C.b} fill="url(#gb)" strokeWidth={2} />
              <Area type="monotone" dataKey="met" name="Met for real" stroke={C.c} fill="transparent" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Core funnel">
          <ResponsiveContainer width="100%" height={260}>
            <FunnelChart>
              <Tooltip {...tooltipStyle} />
              <Funnel dataKey="v" data={f} isAnimationActive>
                {f.map((_, i) => (
                  <Cell key={i} fill={C.a} fillOpacity={1 - i * 0.1} />
                ))}
                <LabelList position="right" fill="#fff" stroke="none" dataKey="step" fontSize={11} />
                <LabelList position="center" fill="#000" stroke="none" dataKey="v" fontSize={11} formatter={(v: number) => nf(v)} />
              </Funnel>
            </FunnelChart>
          </ResponsiveContainer>
        </Panel>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <Panel title="Feature adoption (% of activated)">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={adopt} layout="vertical" margin={{ left: 30 }}>
              <CartesianGrid stroke="rgba(255,255,255,.05)" horizontal={false} />
              <XAxis type="number" domain={[0, 1]} tickFormatter={(v) => pct(v)} stroke="rgba(255,255,255,.4)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="f" stroke="rgba(255,255,255,.7)" fontSize={11} width={110} tickLine={false} axisLine={false} />
              <Tooltip {...tooltipStyle} formatter={(v: number) => pct(v)} />
              <Bar dataKey="pct" radius={[0, 8, 8, 0]}>
                {adopt.map((x, i) => (
                  <Cell key={i} fill={x.f.startsWith('Crew') ? C.a : x.f.startsWith('Dedica') ? 'rgba(255,255,255,.25)' : C.b} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Panel>
        <LiveFeed />
      </div>
    </div>
  )
}

/* =============================================================== Live feed */
const LABELS: Record<string, string> = {
  wristband_signin: 'signed in with wristband',
  wristband_rescan: 're-scanned wristband',
  artist_like: 'liked an artist',
  twin_revealed: 'revealed festival twin',
  match: 'matched',
  message: 'sent a message',
  meetup_proposed: 'proposed a totem meetup',
  meetup_created: 'meetup planned',
  meetup_accepted: 'accepted meetup',
  meetup_completed: 'met at a totem ✓',
  totem_checkin: 'checked in at totem',
  met_for_real: 'met for real 🤝',
  crew_formed: 'formed a crew',
  handshake: 'handshake scan',
  handshake_blocked_age: 'cross-age handshake blocked 🛡',
  chat_blocked_age: 'cross-age chat blocked 🛡',
  card_trade: 'traded a card',
  pack_opened: 'opened a Lineup Pack',
  pack_granted: 'received a bonus pack',
  stage_set_complete: 'completed a stage set 🏆',
  perk_redeemed: 'redeemed a perk',
  passport_stamp: 'stamped passport',
  drop_started: 'Drop Sync started ⚡',
  drop_caught: 'caught the drop',
  drop_shutter: 'drop shutter fired',
  reel_created: 'created a Crew Reel 🎬',
  reel_shared: 'shared a reel',
  presale_click: 'locked presale spot 🎟',
  guardian_flag: 'Guardian flag ⚠',
  guardian_nudge_accepted: 'accepted Guardian nudge → totem',
  dedicatie_matched: 'Dedicație matched',
  event_switched: 'switched event',
}
function LiveFeed({ full }: { full?: boolean }) {
  const w = world.use()
  useNow(2000)
  const items = w.log.filter((l) => !['artist_pass', 'person_pass', 'person_like', 'clip_added'].includes(l.type)).slice(0, full ? 200 : 14)
  return (
    <Panel
      title="Live activity"
      right={
        <span className="flex items-center gap-2 text-[11px] label3">
          <span className="live-dot" /> realtime
        </span>
      }
    >
      <div className={cx('space-y-1 overflow-y-auto', full ? 'max-h-[70vh]' : 'max-h-[280px]')}>
        {items.map((l) => (
          <FeedRow key={l.id} l={l} w={w} />
        ))}
        {!items.length && <div className="py-10 text-center text-[13px] label3">Waiting for activity: use the demo phones</div>}
      </div>
    </Panel>
  )
}
function FeedRow({ l, w }: { l: LogEvent; w: World }) {
  const u = getUser(l.user, w)
  const ago = Math.max(0, Math.round((Date.now() - l.t) / 1000))
  const warn = l.type.startsWith('guardian') || l.type.includes('blocked')
  return (
    <div className={cx('flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-[12px]', warn && 'bg-gold/10')}>
      {u ? <Avatar user={u} size={22} /> : <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-surface3 text-[10px]">⚙</span>}
      <span className="font-bold">{u?.name ?? 'System'}</span>
      <span className="label2">{LABELS[l.type] ?? l.type}</span>
      {l.meta?.with && <span className="label3">· {getUser(String(l.meta.with), w)?.name}</span>}
      <span className="ml-auto shrink-0 tabular-nums label3">{ago < 60 ? `${ago}s` : `${Math.round(ago / 60)}m`}</span>
    </div>
  )
}

/* ============================================================== Engagement */
function Engagement() {
  const w = world.use()
  const C = useAccent()
  const k = kpis(w)
  const sets = setPopularity(w)
  const h = hourly(w)
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Kpi icon={Gamepad2} label="Packs opened" value={nf(k.packs)} sub={`${nf(k.trades)} face-to-face trades`} live={k.live.packs} />
        <Kpi icon={Check} label="Stage sets complete" value={nf(k.setsComplete)} sub={`${nf(k.perksRedeemed)} perks redeemed`} />
        <Kpi icon={Zap} label="Drops caught" value={nf(k.drops)} sub="phones as pixels" live={k.live.drops} />
        <Kpi icon={Users} label="Crews formed" value={nf(k.crews)} sub={`avg ${k.avgCrew} people`} live={k.live.crews} />
        <Kpi icon={Ticket} label="Passport stamps" value={nf(k.stamps)} sub="season retention" live={k.live.stamps} />
        <Kpi icon={Activity} label="Solo attendees matched" value={pct(0.71)} sub={`${pct(k.soloShare)} came solo`} />
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Sets: going vs caught the Drop Sync">
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={sets}>
              <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
              <XAxis dataKey="name" stroke="rgba(255,255,255,.5)" fontSize={10} angle={-30} textAnchor="end" height={70} tickLine={false} />
              <YAxis stroke="rgba(255,255,255,.4)" fontSize={11} tickFormatter={nf} tickLine={false} axisLine={false} />
              <Tooltip {...tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="going" name="Going (swiped)" fill={C.b} radius={[6, 6, 0, 0]} />
              <Bar dataKey="caught" name="Caught drop" fill={C.a} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Drop Sync participation by hour">
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={h}>
              <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
              <XAxis dataKey="hour" stroke="rgba(255,255,255,.4)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="rgba(255,255,255,.4)" fontSize={11} tickFormatter={nf} tickLine={false} axisLine={false} />
              <Tooltip {...tooltipStyle} />
              <Line type="monotone" dataKey="drops" name="Phones in light show" stroke={C.a} strokeWidth={3} dot={false} />
              <Line type="monotone" dataKey="met" name="Met for real" stroke={C.c} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      </div>
      <Panel title="Crew Reels">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {w.reels.slice(0, 8).map((r) => {
            const by = getUser(r.by, w)
            const crew = w.crews.find((c) => c.id === r.crewId)
            return (
              <div key={r.id} className="rounded-2xl bg-surface2 p-3 text-[12px]">
                <div className="flex items-center gap-2">
                  <Avatar user={by} size={24} />
                  <b>{crew?.name ?? by?.name}</b>
                </div>
                <div className="mt-1 label3">
                  {EVENTS[r.event].artists.find((a) => a.id === r.artist)?.name} · {r.clipIds.length} clips · {r.shares} shares
                </div>
              </div>
            )
          })}
          {!w.reels.length && <div className="col-span-4 py-6 text-center text-[13px] label3">No reels yet in this demo session</div>}
        </div>
      </Panel>
    </div>
  )
}

/* ================================================================== Safety */
function Safety() {
  const w = world.use()
  const C = useAccent()
  const s = safety(w)
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi icon={ShieldAlert} label="Guardian flags" value={nf(s.total)} sub="all severities" live={w.flags.length} />
        <Kpi icon={X} label="Messages held" value={nf(s.held)} sub="never delivered" />
        <Kpi icon={Check} label="Nudge → totem" value={pct(s.nudgeAcceptance)} sub="moved meetup to public" />
        <Kpi icon={ShieldAlert} label="Cross-age blocked" value={nf(s.blockedCrossAge)} sub="minor ↔ adult attempts" />
        <Kpi icon={Users} label="Minors protected" value={nf(s.minorsActive)} sub="in-person-only mode" />
        <Kpi icon={Activity} label="Median latency" value={`${s.medianLatency}ms`} sub="RO classifier" />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_1.5fr]">
        <Panel title="Flags by category">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={s.byCat} layout="vertical" margin={{ left: 40 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="cat" stroke="rgba(255,255,255,.7)" fontSize={11} width={130} tickLine={false} axisLine={false} />
              <Tooltip {...tooltipStyle} />
              <Bar dataKey="v" fill={C.d} radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Review queue" right={<span className="pill">{w.flags.filter((f) => f.status === 'open').length} open</span>}>
          <div className="max-h-[420px] space-y-2 overflow-y-auto">
            {w.flags.map((f) => {
              const from = getUser(f.from, w)
              const to = getUser(f.to, w)
              return (
                <div key={f.id} className={cx('rounded-2xl bg-surface2 p-3', f.status !== 'open' && 'opacity-50')}>
                  <div className="flex items-center gap-2 text-[12px]">
                    <AlertTriangle size={14} className={f.score >= 0.7 ? 'text-danger' : 'text-gold'} />
                    <b>{from?.name}</b>
                    <span className="label3">
                      ({from?.age}) → {to?.name} ({to?.age})
                    </span>
                    <span className={cx('ml-auto pill !h-5 !text-[10px]', f.score >= 0.7 && '!bg-danger !text-white')}>{Math.round(f.score * 100)}</span>
                  </div>
                  <div className="mt-1.5 rounded-lg bg-black/40 px-3 py-2 font-mono text-[12px]">“{f.excerpt}”</div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {f.categories.map((c) => (
                      <span key={c} className="pill !h-5 !text-[10px]">
                        {FLAG_LABEL[c]}
                      </span>
                    ))}
                    <span className="pill !h-5 !text-[10px]">{f.action}</span>
                    {f.nudgeAccepted && <span className="pill pill-accent !h-5 !text-[9px]">moved to totem</span>}
                    <span className="ml-auto flex gap-1">
                      {f.status === 'open' ? (
                        <>
                          <button className="btn btn-quiet btn-s !h-7" onClick={() => updateFlag(f.id, { status: 'dismissed' })}>
                            Dismiss
                          </button>
                          <button className="btn btn-quiet btn-s !h-7" onClick={() => updateFlag(f.id, { status: 'reviewed' })}>
                            Warn user
                          </button>
                          <button className="btn btn-danger btn-s !h-7" onClick={() => updateFlag(f.id, { status: 'escalated' })}>
                            Escalate to staff
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] font-bold uppercase label3">{f.status}</span>
                      )}
                    </span>
                  </div>
                </div>
              )
            })}
            {!w.flags.length && (
              <div className="py-10 text-center text-[13px] label3">
                No flags in this session. Try in a demo chat: <br />
                <span className="font-mono text-white/70">“hai la mine la cort după concert, vino singură, nu le zice alor tăi”</span>
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}

/* ============================================================ Totems & sponsors */
function Totems() {
  const w = world.use()
  const C = useAccent()
  const data = totemStats(w)
  const e = EVENTS[w.eventId]
  const perks = e.stages.map((s) => ({ stage: s.name, perk: s.perk.en, sponsor: s.perk.sponsor, unlocked: Math.round(kpis(w).setsComplete / 3) + Object.values(w.perks).flat().filter((p) => p.stage === s.id && p.event === e.id).length }))
  return (
    <div className="space-y-5">
      <Panel title="Meet at the Light: totem performance">
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data}>
            <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
            <XAxis dataKey="name" stroke="rgba(255,255,255,.5)" fontSize={10} tickLine={false} />
            <YAxis stroke="rgba(255,255,255,.4)" fontSize={11} tickFormatter={nf} tickLine={false} axisLine={false} />
            <Tooltip {...tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="checkins" name="Check-ins (QR)" fill={C.a} radius={[6, 6, 0, 0]} />
            <Bar dataKey="meetups" name="Meetups completed" fill={C.b} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Sponsor report">
          <table className="w-full text-[12px]">
            <thead className="label3">
              <tr className="text-left">
                <th className="pb-2">#</th>
                <th className="pb-2">Totem</th>
                <th className="pb-2">Sponsor</th>
                <th className="pb-2 text-right">Check-ins</th>
                <th className="pb-2 text-right">Impressions</th>
              </tr>
            </thead>
            <tbody>
              {data.map((t) => (
                <tr key={t.id} className="border-t hair">
                  <td className="py-2 font-bold">{t.id}</td>
                  <td>
                    {t.name} {t.staffed && <span className="text-accent">●</span>}
                  </td>
                  <td>{t.sponsor}</td>
                  <td className="text-right tabular-nums">{nf(t.checkins)}</td>
                  <td className="text-right tabular-nums">{nf(t.impressions)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Lineup Pack perks">
          <div className="space-y-2">
            {perks.map((p) => (
              <div key={p.stage} className="flex items-center gap-3 rounded-2xl bg-surface2 p-3 text-[12px]">
                <div className="flex-1">
                  <div className="font-bold">{p.stage}</div>
                  <div className="label3">
                    {p.perk} · {p.sponsor}
                  </div>
                </div>
                <div className="h-display text-[24px]">{nf(p.unlocked)}</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}

/* ============================================================== Users */
function UsersView() {
  const w = world.use()
  const users = Object.values(w.users)
  return (
    <Panel title={`Demo users (${users.length}) · plus 16 seeded profiles`}>
      <table className="w-full text-[12px]">
        <thead className="label3">
          <tr className="text-left">
            <th className="pb-2">User</th>
            <th className="pb-2">Wristband</th>
            <th className="pb-2">Band</th>
            <th className="pb-2">Artists</th>
            <th className="pb-2">Matches</th>
            <th className="pb-2">Met</th>
            <th className="pb-2">Packs</th>
            <th className="pb-2"></th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-t hair">
              <td className="py-2">
                <span className="flex items-center gap-2">
                  <Avatar user={u} size={26} /> <b>{u.name}</b> <span className="label3">{u.age}</span>
                </span>
              </td>
              <td className="font-mono">{u.uid}</td>
              <td>{u.band === 'minor' ? <span className="pill !h-5 !bg-accent3 !text-black">under 18</span> : <span className="pill !h-5">18+</span>}</td>
              <td>{u.likes.length}</td>
              <td>{w.matches.filter((m) => m.a === u.id || m.b === u.id).length}</td>
              <td>{w.met.filter((m) => m.a === u.id || m.b === u.id).length}</td>
              <td>
                {w.packs[u.id]?.opened ?? 0} / {w.packs[u.id]?.available ?? 0} left
              </td>
              <td>
                <button className="btn btn-quiet btn-s !h-7" onClick={() => grantPack(u.id, 1, 'admin')}>
                  + Pack
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!users.length && <div className="py-8 text-center text-[13px] label3">Nobody has signed in yet</div>}
    </Panel>
  )
}

/* ============================================================ Control room */
function Control() {
  const w = world.use()
  useNow(1000)
  const e = EVENTS[w.eventId]
  const now = festNow(w)
  const [hhmm, setHhmm] = useState('22:52')
  const sorted = useMemo(() => [...e.sets].sort((a, b) => toMin(a.dropAt ?? a.start) - toMin(b.dropAt ?? b.start)), [e.id])
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(world.get(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `crew-please-export-${Date.now()}.json`
    a.click()
  }
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel title="Drop Sync: trigger on every phone">
        <div className="mb-3 text-[12px] label2">Sends a synchronised start timestamp. All phones in the crowd turn into pixels for 20s and fire the shutter on the drop.</div>
        {w.drop && (
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-accent/15 p-3 text-[13px]">
            <span className="live-dot" /> Live: {e.artists.find((a) => a.id === e.sets.find((s) => s.id === w.drop!.setId)?.artist)?.name}
            <button className="btn btn-quiet btn-s ml-auto" onClick={stopDrop}>
              Stop
            </button>
          </div>
        )}
        <div className="max-h-[360px] space-y-1.5 overflow-y-auto">
          {sorted.map((s) => {
            const a = e.artists.find((x) => x.id === s.artist)!
            const live = toMin(s.start) <= now && now < toMin(s.end)
            return (
              <div key={s.id} className={cx('flex items-center gap-3 rounded-xl bg-surface2 px-3 py-2 text-[12px]', live && 'ring-1 ring-accent')}>
                <span className="w-12 font-mono">{s.dropAt}</span>
                <span className="flex-1">
                  <b>{a.name}</b> <span className="label3">· {s.dropSong ?? 'drop'} · {e.stages.find((x) => x.id === s.stage)?.short}</span>
                </span>
                {live && <span className="pill pill-accent !h-5">live</span>}
                <button className="btn btn-primary btn-s !h-7" onClick={() => startDrop(s.id, 128)}>
                  <Zap size={12} /> Fire
                </button>
              </div>
            )
          })}
        </div>
      </Panel>
      <div className="space-y-5">
        <Panel title="Event & clock">
          <div className="flex gap-2">
            {(Object.keys(EVENTS) as EventId[]).map((id) => (
              <button key={id} onClick={() => setEvent(id)} className={cx('btn btn-s flex-1', w.eventId === id ? 'btn-primary' : 'btn-quiet')}>
                {EVENTS[id].title}
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-3">
            <div className="h-display text-[44px] tabular-nums">{festTime(w, true)}</div>
            <div className="text-[12px] label3">festival clock · {w.clock.speed}× speed</div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <input className="input !h-9 !w-28 font-mono" value={hhmm} onChange={(ev) => setHhmm(ev.target.value)} />
            <button className="btn btn-quiet btn-s" onClick={() => setClock(hhmm)}>
              Set time
            </button>
            {[1, 10, 60].map((s) => (
              <button key={s} className={cx('btn btn-s', w.clock.speed === s ? 'btn-primary' : 'btn-quiet')} onClick={() => setSpeed(s)}>
                {s}×
              </button>
            ))}
          </div>
        </Panel>
        <Panel title="Data">
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-quiet btn-s" onClick={exportJson}>
              <Download size={13} /> Export JSON
            </button>
            <button
              className="btn btn-danger btn-s"
              onClick={() => {
                if (confirm('Reset all demo data?')) {
                  resetDemo()
                  location.reload()
                }
              }}
            >
              Reset demo
            </button>
          </div>
          <div className="mt-3 text-[11px] label3">
            {w.log.length} events · {Object.keys(w.users).length} users · {w.matches.length} matches · {w.flags.length} flags
          </div>
        </Panel>
      </div>
    </div>
  )
}

/* ================================================================== Shell */
const NAV = [
  { to: 'overview', label: 'Overview', icon: LayoutDashboard },
  { to: 'engagement', label: 'Engagement', icon: Gamepad2 },
  { to: 'safety', label: 'Safety', icon: ShieldAlert },
  { to: 'totems', label: 'Totems & sponsors', icon: Lightbulb },
  { to: 'users', label: 'Users', icon: Users },
  { to: 'live', label: 'Live feed', icon: Radio },
  { to: 'control', label: 'Control room', icon: Settings2 },
]

export default function Admin() {
  const w = world.use()
  useNow(1000)
  const e = EVENTS[w.eventId]
  const open = w.flags.filter((f) => f.status === 'open').length
  return (
    <div data-skin={e.skin} className="skin-page grain flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 flex-col border-r p-5 hair lg:flex">
        <div className="flex h-[48px] items-center">
          <BrandLogo size={44} />
        </div>
        <div className="mt-3">
          <AppMark small />
          <div className="text-[11px] font-bold uppercase tracking-[.12em] label3">Admin</div>
        </div>
        <nav className="mt-8 space-y-1">
          {NAV.map((n) => (
            <NavLink key={n.to} to={`/admin/${n.to}`} className={({ isActive }) => cx('flex items-center gap-3 rounded-full px-4 py-2.5 text-[13px] font-bold transition', isActive ? 'bg-accent text-accentfg' : 'label2 hover:bg-white/5')}>
              <n.icon size={16} /> {n.label}
              {n.to === 'safety' && open > 0 && <span className="ml-auto rounded-full bg-danger px-1.5 text-[10px] text-white">{open}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl bg-surface2 p-3 text-[11px] label3">
          Baseline = festival-scale synthetic data. <b className="text-white">Live</b> = demo phone activity in realtime.
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-5 lg:p-8">
        <header className="mb-6 flex flex-wrap items-center gap-4">
          <div>
            <p className="eyebrow flex items-center gap-2">
              <span className="tri" /> {e.dates} <span className="tri" /> {e.place}
            </p>
            <h1 className="h-display mt-1 text-[44px]">
              {e.title.split(' ')[0]} <em className="hl">{e.title.split(' ').slice(1).join(' ')}</em>
            </h1>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="card flex items-center gap-2 px-4 py-2 text-[13px]">
              <span className="live-dot" /> <span className="font-mono tabular-nums">{festTime(w, true)}</span> <span className="label3">· {e.day.en}</span>
            </div>
            <div className="flex rounded-full bg-surface2 p-1">
              {(Object.keys(EVENTS) as EventId[]).map((id) => (
                <button key={id} onClick={() => setEvent(id)} className={cx('h-8 rounded-full px-3 text-[12px] font-bold', w.eventId === id ? 'bg-accent text-accentfg' : 'label2')}>
                  {EVENTS[id].brand}
                </button>
              ))}
            </div>
          </div>
        </header>
        <div className="mb-5 flex gap-1 overflow-x-auto lg:hidden">
          {NAV.map((n) => (
            <NavLink key={n.to} to={`/admin/${n.to}`} className={({ isActive }) => cx('pill !h-8 shrink-0', isActive && 'pill-accent')}>
              {n.label}
            </NavLink>
          ))}
        </div>
        <Routes>
          <Route path="overview" element={<Overview />} />
          <Route path="engagement" element={<Engagement />} />
          <Route path="safety" element={<Safety />} />
          <Route path="totems" element={<Totems />} />
          <Route path="users" element={<UsersView />} />
          <Route path="live" element={<LiveFeed full />} />
          <Route path="control" element={<Control />} />
          <Route path="*" element={<Navigate to="overview" replace />} />
        </Routes>
      </main>
    </div>
  )
}
