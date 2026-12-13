/**
 * CREW · the two onboardings from design/onboarding (the claude.ai canvas "onboarding mockups"), live in the app.
 *
 *  A · First launch: opening logo splash → tap your wristband (the engine's real scan, or Buy tickets straight to
 *      the Tickets storefront) → what are you into (the engine's real hobbies) → your night as a story → you're in.
 *  B · Discover › Meet new people, shown in place of the V9 consent gate: meet your people → hidden until you say so
 *      → swipe or match crews → matched by the music → personality questions (match-accuracy bar) → your festival
 *      personality → meet IRL safely → the consent tick + Accept (the engine's own gate-consent / gate-accept straight
 *      into live Discover).
 *
 * Each festival has its own copy (COPY below): Beach, Please! 2026 (Costinești, 8–12 July) and NIBIRU's 2027 season
 * (74 nights on the Promenade, from V11's nibiru.net programme). The layer follows the festival the app is on,
 * and opening the other app as a guest starts that app's onboarding (after V11's opening splash).
 *
 * One layer (.ob) inside #phone-screen, above the engine's regions. It drives the app only through window.BANDA.act / go,
 * and watches the engine's #screen key to know when the Discover gate is on screen.
 */
import './onboarding.css'
import { saveMap } from '../../lib/mapOffline'

/* eslint-disable @typescript-eslint/no-explicit-any */
const W = window as any
const BASE = import.meta.env.BASE_URL
const clip = (n: string) => `${BASE}onboarding/${n}.mp4`
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const api = () => W.BANDA
const S = () => W.BANDA?.state
const D = () => W.V6_DATA
const L = () => W.V6_LOGIC

const I = {
  wheel: 'M12 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 11l0-8M12 11l7 4M12 11l-7 4M12 11l-3.500 10h7z',
  arrow: 'M5 12h14M13 6l6 6-6 6', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7',
  nfc: 'M6 8a8 8 0 0 1 0 8M10 5a12 12 0 0 1 0 14M14 9a3 3 0 0 1 0 6',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  people: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3zM9 12l2 2 4-4',
  stage: 'M4 20h16M6 20V9l6-5 6 5v11M10 20v-5h4v5', cup: 'M6 4h12l-1.5 15a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2zM6.5 9h11',
  sun: 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z', chat: 'M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z',
  food: 'M4 11h16M5 11a7 7 0 0 0 14 0M12 4v3M8 5l1 2M16 5l-1 2',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  wave: 'M2 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0', party: 'M4 20l5-14 9 9zM14 4l1 2M19 6l-2 1M18 11l2 1',
  heart: 'M12 20s-8-4.6-8-10a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.4-8 10-8 10z',
  ticket: 'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2ZM13 5v2M13 17v2M13 11v2',
}
const svg = (d: string, sw = 2.2, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}><path d="${d}"/></svg>`

/* ------------------------------------------------------------------ state of the layer */
type Step = 'a3' | 'a4' | 'a5' | 'a6' | 'b1' | 'b2' | 'b3' | 'b4' | 'quiz' | 'profile' | 'b5' | 'b6'
const st = {
  flow: null as null | 'A' | 'B',
  step: 'a3' as Step,
  scanning: false,          // A3: the engine's scan sheet is running under the layer
  tourSeen: false,          // B: after the first tour, Discover opens straight on the consent step
  deck: 'crews' as 'people' | 'crews',
  quizIdx: 0, answers: {} as Record<number, string | number>, multi: [] as string[], bumps: 0, toast: '', toastN: 0,
  warn: false,
}
let el: HTMLElement | null = null
let lastState: any = null
let lastKey = ''
let lastFest = ''
let splashWait = 0

function mount(): HTMLElement | null {
  const ps = document.getElementById('phone-screen')
  if (!ps) return null
  if (!el) {
    el = document.createElement('div')
    el.className = 'ob'
    el.id = 'ob'
    el.hidden = true
    el.addEventListener('click', onClick)
  }
  if (el.parentNode !== ps) ps.appendChild(el)
  return el
}

/* ------------------------------------------------------------------ each festival's copy */
type Fest = 'bp' | 'nb'
type Copy = {
  clips: Record<'a3' | 'a4' | 'a5' | 'a6', [string, string]>
  bandLine: string
  receipt: { title: string; place: string; adult: [string, string][]; minor: [string, string][] }
  storyLine: string; unlockMap: string; confetti: string[]
  swipe: { sub: string; crewSub: string }
  lineupHead: [string, string]; rows: [string, string, string, string, boolean][]; common: string; musicLine: string
  meet: { stage: string; ask: string; rows: string[] }
  late: [string, string][]
}
const COPY: Record<Fest, Copy> = {
  bp: {
    clips: { a3: ['lasers', 'filter:hue-rotate(-60deg) saturate(1.4)'], a4: ['dj', 'animation:ob-kb 10s ease-in-out infinite alternate'], a5: ['fireworks', ''], a6: ['stage', 'filter:blur(6px) saturate(1.3);transform:scale(1.1)'] },
    bandLine: 'Hold the top of your phone on the band. Your ticket, your age check and your Battle Pass rewards connect in one second.',
    receipt: { title: 'BEACH, PLEASE! 2026', place: 'COSTINEȘTI · WED 8 JUL', adult: [['ȘATRA B.E.N.Z.', '1x'], ['SETS SEEN', '4x'], ['STEPS', '18,420'], ['SHAORMA', '2x'], ['HOURS SLEEP', '0']], minor: [['SETS SEEN', '3x'], ['STEPS', '14,120'], ['SHAORMA', '1x'], ['NEW FRIENDS', '2']] },
    storyLine: 'Every morning, one story of last night: the sets you saw, your photos, your steps. Pick a look, post it in one tap. Watching it earns 150 XP.',
    unlockMap: 'The map works without signal', confetti: ['var(--accent)', '#52EFFF', '#FFA0D1', '#FFD84D', '#F4F7F2'],
    swipe: { sub: 'Nemzzz · Yeat', crewSub: 'All at the Main Stage tonight' },
    lineupHead: ['YOUR LINEUP', "ILINCA'S LINEUP"],
    rows: [['DJ Oldskull', '17:45 · Essence', 'Vanilla', '18:00 · Main', false], ['Apollored1', '18:40 · Main', 'Apollored1', '18:40 · Main', true],
      ['Prettifun', '19:30 · Main', 'Gheboasă', '20:25 · Essence', false], ['Alex Velea', '22:25 · Main', 'Alex Velea', '22:25 · Main', true],
      ['Nemzzz', '23:20 · Main', 'Nemzzz', '23:20 · Main', true], ['Petre Ștefan', '23:05 · Essence', 'La Familia', '02:30 · Essence', false]],
    common: '3 sets in common', musicLine: 'We line up your saved sets with theirs. Same stage, same time, so meeting up is the easy part.',
    meet: { stage: 'Main Stage', ask: 'Ferris Wheel after Nemzzz?', rows: ['Meet at busy, public spots the app suggests', 'Hide and report anyone in one tap', 'Report a problem goes straight to the control room'] },
    late: [['Shaorma run', I.food], ['One more set', I.music], ['Chill on the beach', I.wave], ['Find the afterparty', I.party]],
  },
  nb: {
    clips: { a3: ['club', 'filter:saturate(1.3)'], a4: ['dj', 'animation:ob-kb 10s ease-in-out infinite alternate'], a5: ['crowd', ''], a6: ['lasers', 'filter:blur(6px) saturate(1.3);transform:scale(1.1)'] },
    bandLine: 'Hold the top of your phone on the band. Your ticket, your age check and your Season Pass rewards connect in one second.',
    receipt: { title: 'NIBIRU 2027', place: 'COSTINEȘTI · WED 14 JUL', adult: [['THEO ROSE', '1x'], ['FERRIS WHEEL', '2x'], ['STEPS', '14,960'], ['SHAORMA', '1x'], ['HOURS SLEEP', '0']], minor: [['SETS SEEN', '2x'], ['FERRIS WHEEL', '1x'], ['STEPS', '14,960'], ['NEW FRIENDS', '2']] },
    storyLine: 'Every morning, one story of last night: the concerts you saw, the Ferris Wheel, your photos, your steps. Pick a look, post it in one tap. Watching it earns 150 XP.',
    unlockMap: 'The Promenade map works without signal', confetti: ['var(--accent)', '#C9A7FF', '#FFD3EA', '#FFE27A', '#F4F7F2'],
    swipe: { sub: 'Irina Rimes · Galaxia', crewSub: 'All going to Galaxia' },
    lineupHead: ['YOUR NIGHTS', "ILINCA'S NIGHTS"],
    rows: [['Irina Rimes', 'Thu 15 · Center', 'Irina Rimes', 'Thu 15 · Center', true], ['Iuly Neamtu', 'Thu 15 · Garden', 'BDLP', 'Fri 16 · Garden', false],
      ['Galaxia', 'Fri 16 · Arena', 'Galaxia', 'Fri 16 · Arena', true], ['Alex Velea', 'Sun 18 · Center', 'Alex Botea', 'Mon 19 · Garden', false],
      ['Smiley', 'Mon 19 · Center', 'Smiley', 'Mon 19 · Center', true], ['Nebula X', 'Thu 22 · Arena', 'Theo Rose', 'Wed 21 · Center', false]],
    common: '3 nights in common', musicLine: 'We line up your saved nights with theirs. Same stage, same evening, so meeting up is the easy part.',
    meet: { stage: 'Center Stage', ask: 'Ferris Wheel after Irina Rimes?', rows: ['Meet at busy, public spots the app suggests', 'Hide and report anyone in one tap', 'Report a problem goes straight to the control room'] },
    late: [['Shaorma run', I.food], ['Last song at the Beer Garden', I.music], ['Chill on the beach', I.wave], ['Find the afterparty', I.party]],
  },
}
const festId = (): Fest => (S()?.festival === 'nb' ? 'nb' : 'bp')
const C = () => COPY[festId()]
const clipOf = (k: keyof Copy['clips'], extra = '') => { const [n, style] = C().clips[k]; return video(n, [style, extra].filter(Boolean).join(';')) }

/* ------------------------------------------------------------------ pieces */
const minor = () => !!(L() && S() && L().isMinor(S()))
const meName = () => { try { return L().me(S()).name } catch { return 'you' } }
function video(name: string, style = '') {
  return `<video class="ob-video" src="${clip(name)}" autoplay muted loop playsinline preload="auto" aria-hidden="true" style="${style}"></video><div class="ob-tint"></div>`
}
function shade(css: string) { return `<div class="ob-shade" style="background:${css}"></div>` }
function segs(n: number, now: number) {
  let h = ''
  for (let i = 0; i < n; i++) h += i < now ? '<span class="ob-seg is-done"></span>' : i === now ? '<span class="ob-seg is-now"><i></i></span>' : '<span class="ob-seg"></span>'
  return h
}
const skipBtn = (act = 'skip') => `<button type="button" class="ob-skip" data-ob="${act}">Skip</button>`
const closeBtn = () => `<button type="button" class="ob-round" data-ob="b-close" aria-label="Close">${svg(I.x, 2.4)}</button>`
const backBtn = (to: Step) => `<button type="button" class="ob-round" data-ob="go" data-v="${to}" aria-label="Back">${svg(I.back, 2.4)}</button>`
const cta = (label: string, act: string, v = '', extra = '') => `<button type="button" class="ob-cta ob-in ${extra}" data-ob="${act}"${v ? ` data-v="${v}"` : ''} style="animation-delay:.5s">${label}</button>`
// NIBIRU's display face (Archivo Black) is much wider than Beach, Please!'s (Anton): its titles are set smaller
const fit = (size: number) => (S()?.festival === 'nb' ? Math.round(size * 0.68) : size)
const h1 = (a: string, b: string, size = 46) => `<h1 class="ob-h1 ob-in" style="font-size:${fit(size)}px;line-height:${fit(size) + 4}px;animation-delay:.15s">${esc(a)}<br><em>${esc(b)}</em></h1>`
const p = (t: string, d = .3) => `<p class="ob-p ob-in" style="animation-delay:${d}s">${t}</p>`

/* the app's own demo people, groups and pictures (parts/data.js, parts/media.js) */
const pic = (key: string) => { try { return W.V6_VIEWS.h.src(key, S()) || '' } catch { return '' } }
const face = (key: string, size: number, style = '') => `<img class="ob-ava" src="${pic(key)}" alt="" width="${size}" height="${size}" style="width:${size}px;height:${size}px;${style}">`
const solos = () => (D()?.people || []) as { name: string; age: number; photo: string; going: string[] }[]

/* ------------------------------------------------------------------ A · first launch */
function a3() {
  const s = S(), inApp = s?.mode === 'in'
  const label = inApp ? `${svg(I.check, 2.6)} Wristband connected` : st.scanning ? `<span style="width:20px;height:20px;border-radius:50%;border:3px solid color-mix(in srgb,var(--accent-ink) 30%,transparent);border-top-color:var(--accent-ink);animation:ob-spin .8s linear infinite"></span> Scanning…` : `${svg(I.nfc, 2.4)} Scan wristband`
  const ring = (d: number) => `<span style="position:absolute;left:50%;top:250px;width:240px;height:240px;border-radius:50%;border:2px solid var(--accent);animation:ob-ring 2.4s ease-out ${d}s infinite"></span>`
  return clipOf('a3') +
    shade('linear-gradient(180deg,rgba(5,5,5,.55) 0%,rgba(5,5,5,.25) 45%,rgba(5,5,5,.92) 70%,#050505 85%)') +
    `<div class="ob-screen"><div class="ob-top"><span style="flex:1"></span>${skipBtn()}</div>` +
    `<div class="ob-stage"><div class="ob-vis" style="width:300px;height:340px" aria-hidden="true">${ring(0)}${ring(0.8)}${ring(1.6)}
      <div style="position:absolute;left:50%;top:222px;width:250px;height:58px;margin-left:-125px;border-radius:30px;background:repeating-linear-gradient(90deg,#1a1d1a 0 10px,#232723 10px 20px);border:2px solid rgba(255,255,255,.18);display:grid;place-items:center">
        <span style="width:64px;height:34px;border-radius:10px;background:#0c0f0c;border:2px solid var(--accent);display:grid;place-items:center;font-family:var(--font-display);font-size:${festId() === 'nb' ? 10 : 13}px;letter-spacing:.06em;color:var(--accent);animation:ob-chip 2.4s ease-in-out infinite">${festId() === 'nb' ? 'NIBIRU' : 'BP26'}</span></div>
      <div style="position:absolute;left:50%;top:0;width:120px;height:210px;border-radius:26px;background:#0d0f0d;border:3px solid rgba(255,255,255,.75);box-shadow:0 30px 60px -20px rgba(0,0,0,.9);animation:ob-approach 2.4s ease-in-out infinite">
        <span style="position:absolute;left:50%;top:8px;width:34px;height:9px;margin-left:-17px;border-radius:5px;background:#000"></span>
        <span style="position:absolute;left:50%;top:70px;width:44px;height:44px;margin-left:-22px;border-radius:50%;border:3px solid color-mix(in srgb,var(--accent) 35%,transparent);border-top-color:var(--accent);animation:ob-spin 1s linear infinite"></span></div></div></div>` +
    `<div class="ob-bottom">${h1('Tap your', 'wristband', 52)}${p(esc(C().bandLine))}` +
    `<button type="button" class="ob-cta ob-in" data-ob="scan" style="animation-delay:.5s">${label}</button>` +
    (inApp || st.scanning ? '' : `<button type="button" class="ob-cta ob-cta--tickets ob-in" data-ob="buy-tickets" style="animation-delay:.6s">${svg(I.ticket, 2.2)} Buy tickets</button>`) + '</div></div>'
}
function hobbies(): { id: string; label: string }[] {
  const all = (D()?.hobbies || []) as { id: string; label: string; adultOnly?: boolean }[]
  return all.filter((h) => !(h.adultOnly && minor()))
}
function a4() {
  const on = (S()?.hobbies || []) as string[]
  const chips = hobbies().map((h, i) => `<span class="ob-pop" style="animation-delay:${(0.35 + i * 0.05).toFixed(2)}s"><button type="button" class="ob-chip${on.includes(h.id) ? ' is-on' : ''}" data-ob="hobby" data-v="${esc(h.id)}" aria-pressed="${on.includes(h.id)}">${esc(h.label)}</button></span>`).join('')
  const band = minor() ? 'UNDER 18' : '18+ VERIFIED'
  return clipOf('a4') +
    shade('linear-gradient(180deg,rgba(5,5,5,.55) 0%,rgba(5,5,5,.35) 10%,rgba(5,5,5,.9) 26%,#050505 46%)') +
    `<div class="ob-screen"><div class="ob-top">${segs(3, 1)}${skipBtn()}</div><div class="ob-stage" style="flex-basis:40px"></div>` +
    `<div class="ob-bottom"><span class="ob-kicker ob-in">Welcome, ${esc(meName())} · ${band}</span>${h1('What are', 'you into?', 50)}` +
    `${p('Pick a few. We use them to find people you would actually get along with.')}<div class="ob-chips">${chips}</div>` +
    `<span class="ob-small" id="ob-count" style="align-self:center">${on.length === 1 ? '1 picked' : on.length + ' picked'}</span>${cta('Continue', 'interests')}</div></div>`
}
function a5() {
  const R = C().receipt, rows = minor() ? R.minor : R.adult
  const lines = rows.map((r, i) => `<div class="ob-receipt__line" style="animation-delay:${(1.2 + i * 0.25).toFixed(2)}s"><span>${r[0]}</span><span>${r[1]}</span></div>`).join('')
  return clipOf('a5') + shade('linear-gradient(180deg,rgba(5,5,5,.45) 0%,rgba(5,5,5,.1) 38%,rgba(5,5,5,.9) 64%,#050505 80%)') +
    `<div class="ob-screen"><div class="ob-top">${segs(3, 2)}${skipBtn()}</div>` +
    `<div class="ob-stage"><div class="ob-vis" aria-hidden="true"><div class="ob-receipt"><div class="ob-receipt__slot"></div><div class="ob-receipt__paper"><div class="ob-receipt__in">
      <div style="justify-content:center;font-weight:700;font-size:13px">${esc(R.title)}</div><div style="justify-content:center">NIGHT RECEIPT</div><div style="justify-content:center;opacity:.6">${esc(R.place)}</div>
      <div style="border-top:1px dashed #141414;margin:8px 0"></div>${lines}<div style="border-top:1px dashed #141414;margin:8px 0"></div>
      <div class="ob-receipt__line" style="font-weight:700;animation-delay:2.6s"><span>TOTAL</span><span>1 GREAT NIGHT</span></div>
      <div class="ob-receipt__line" style="height:30px;margin-top:10px;background:repeating-linear-gradient(90deg,#141414 0 2px,transparent 2px 4px,#141414 4px 5px,transparent 5px 8px,#141414 8px 11px,transparent 11px 12px);animation-delay:2.9s"></div>
      <div class="ob-receipt__line" style="justify-content:center;margin-top:6px;font-weight:700;animation-delay:3.1s">THANK YOU FOR SURVIVING</div></div></div></div></div></div>` +
    `<div class="ob-bottom">${h1('Your night,', 'cut for you', 50)}${p(esc(C().storyLine))}${cta('Continue', 'go', 'a6')}</div></div>`
}
function a6() {
  const s = S(), n = (s?.going || []).length
  let confetti = ''
  const colors = C().confetti
  for (let i = 0; i < 22; i++) confetti += `<span style="position:absolute;top:0;left:${(i * 47) % 380}px;width:${6 + (i % 3) * 3}px;height:14px;border-radius:2px;background:${colors[i % 5]};animation:ob-fall ${(3.2 + ((i * 13) % 20) / 10).toFixed(1)}s linear ${(((i * 29) % 30) / 10).toFixed(1)}s infinite"></span>`
  const disc = minor() ? 'Discover: friend codes only on Under 18 bands' : "Discover is off. You're hidden for now."
  return clipOf('a6') +
    shade('linear-gradient(180deg,rgba(5,5,5,.6) 0%,rgba(5,5,5,.55) 40%,rgba(5,5,5,.94) 62%,#050505 80%)') +
    `<div class="ob-shade" style="overflow:hidden">${confetti}</div>` +
    `<div class="ob-screen"><div class="ob-top"></div><div class="ob-stage"><div class="ob-vis" style="display:grid;place-items:center">
      <span style="position:absolute;width:128px;height:128px;border-radius:50%;border:3px solid var(--accent);animation:ob-halo 2s ease-out .6s infinite"></span>
      <span style="width:128px;height:128px;border-radius:50%;background:var(--accent);color:var(--accent-ink);display:grid;place-items:center;box-shadow:0 0 60px color-mix(in srgb,var(--accent) 60%,transparent);animation:ob-burst .7s cubic-bezier(.2,.9,.2,1) .1s both">
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Done"><path d="${I.check}" style="stroke-dasharray:60;animation:ob-draw .6s ease-out .6s both"/></svg></span></div></div>` +
    `<div class="ob-bottom">${h1("You're in,", meName(), 54)}
      <div class="ob-card ob-in" style="padding:16px;display:flex;flex-direction:column;gap:10px;animation-delay:.4s">
      <div class="ob-unlock is-on"><span>${svg(I.check, 3)}</span>${n === 1 ? '1 set' : n + ' sets'} saved to your lineup</div>
      <div class="ob-unlock is-on"><span>${svg(I.check, 3)}</span>${esc(C().unlockMap)}</div>
      <div class="ob-unlock"><span>${svg(I.lock, 3)}</span>${disc}</div></div>
      ${cta('Open my lineup', 'a-done', 'lineup')}` +
    (minor() ? '' : '<button type="button" class="ob-link ob-in" data-ob="a-done" data-v="discover" style="animation-delay:.6s">Meet new people →</button>') + '</div></div>'
}

/* ------------------------------------------------------------------ B · Discover › Meet new people */
function bTop(now: number) { return `<div class="ob-top">${segs(5, now)}<span style="width:8px"></span>${closeBtn()}</div>` }
function b1() {
  const all = solos().map((x) => x.photo)
  const ring = (n: number, r: number, list: string[], size: number) => list.map((key, k) => {
    const a = (k / n) * Math.PI * 2 - Math.PI / 2
    return face(key, size, `position:absolute;left:${(r + Math.cos(a) * r).toFixed(1)}px;top:${(r + Math.sin(a) * r).toFixed(1)}px;margin:-${size / 2}px 0 0 -${size / 2}px;border:3px solid #050505;animation:ob-counter ${n === 5 ? 22 : 14}s linear infinite${n === 5 ? '' : ' reverse'}`)
  }).join('')
  return video('friends-dance', 'animation:ob-kb 12s ease-in-out infinite alternate') +
    shade('linear-gradient(180deg,rgba(5,5,5,.6) 0%,rgba(5,5,5,.45) 40%,rgba(5,5,5,.92) 62%,#050505 78%)') +
    `<div class="ob-screen">${bTop(0)}<div class="ob-stage"><div class="ob-vis" aria-hidden="true" style="width:300px;height:300px">
      <div style="position:absolute;inset:0;border-radius:50%;border:1px dashed rgba(255,255,255,.25)"></div><div style="position:absolute;inset:60px;border-radius:50%;border:1px dashed rgba(255,255,255,.2)"></div>
      <div style="position:absolute;inset:0;animation:ob-orbit 22s linear infinite">${ring(5, 150, all.slice(3, 8), 58)}</div>
      <div style="position:absolute;inset:60px;animation:ob-orbit 14s linear infinite reverse">${ring(3, 90, all.slice(0, 3), 48)}</div>
      <span style="position:absolute;left:50%;top:50%;width:76px;height:76px;margin:-38px 0 0 -38px;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:var(--accent-ink);font-family:var(--font-display);font-size:20px;animation:ob-breathe 2.2s ease-out infinite">YOU</span></div></div>` +
    `<div class="ob-bottom"><span class="ob-kicker ob-in">Discover · 30-second tour</span>${h1('Meet your', 'people', 54)}${p('People and whole groups going to the same sets as you, with the same vibe. You decide if and when they can see you.')}${cta('Show me how', 'go', 'b2')}</div></div>`
}
function b2() {
  const steps = [['Nobody sees you right now', 'No one can find, see or swipe you until you turn Discover on.'], ['Only verified 18+ wristbands', 'Every profile here was checked at the gate. No fakes, no minors.'], ['Off again in one tap', 'Hide yourself any time from Me. Your chats stay.']]
  return video('club', 'filter:blur(10px) brightness(.8);transform:scale(1.15)') + shade('linear-gradient(180deg,rgba(5,5,5,.55) 0%,rgba(5,5,5,.5) 36%,rgba(5,5,5,.94) 52%,#050505 66%)') +
    `<div class="ob-screen">${bTop(1)}<div class="ob-stage"><div class="ob-vis" aria-hidden="true" style="width:210px;height:260px">
      <div style="position:absolute;inset:0;border-radius:26px;overflow:hidden;background:#1b1d22;border:1px solid rgba(255,255,255,.16);animation:ob-veil 5s ease-in-out infinite">
        <img src="${pic(S()?.gender === 'f' ? 'photo_avatar_me' : 'photo_avatar_me_m')}" alt="" style="display:block;width:100%;height:170px;object-fit:cover">
        <div style="padding:12px 14px;display:flex;flex-direction:column;gap:4px"><span style="font-size:20px;font-weight:800">${esc(meName())}, ${esc(D()?.me?.adult?.age ?? '')}</span><span style="font-size:12px;color:var(--ob-faint)">3 sets in common</span></div>
        <span style="position:absolute;top:0;bottom:0;width:60px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.18),transparent);animation:ob-sweep 2.5s ease-in-out infinite"></span></div>
      <span style="position:absolute;left:50%;top:50%;width:86px;height:86px;margin:-43px 0 0 -43px;border-radius:50%;display:grid;place-items:center;background:#F4F7F2;color:#050505;animation:ob-lock 5s cubic-bezier(.2,.9,.2,1) infinite">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18" style="stroke-dasharray:30;animation:ob-slash 5s ease-in-out infinite"/></svg></span></div></div>` +
    `<div class="ob-bottom">${h1('Hidden until', 'you say so')}<div style="display:flex;flex-direction:column;gap:12px">` +
    steps.map((s, i) => `<div class="ob-in" style="display:flex;gap:12px;align-items:flex-start;animation-delay:${0.3 + i * 0.15}s"><span style="flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent);font-weight:800;font-size:14px">${i + 1}</span><div style="display:flex;flex-direction:column;gap:2px"><span style="font-size:16px;line-height:21px;font-weight:700">${s[0]}</span><span style="font-size:14px;line-height:19px;color:var(--ob-muted)">${s[1]}</span></div></div>`).join('') +
    `</div>${cta('Next', 'go', 'b3')}</div></div>`
}
function b3() {
  const people = st.deck === 'people'
  const P0 = solos()[0], P1 = solos()[2], G0 = (D()?.crews || [])[0], G1 = (D()?.crews || [])[1], nb = festId() === 'nb'
  const A = people
    ? { name: `${P0?.name}, ${P0?.age}`, sub: C().swipe.sub, match: nb ? '3 nights in common' : '3 sets in common', stamp: 'LIKE', photo: pic(P0?.photo) }
    : { name: G0?.name || '', sub: C().swipe.crewSub, match: '91% match', stamp: 'MATCH', photo: pic(G0?.photo) }
  const B = people ? { name: `${P1?.name}, ${P1?.age}`, photo: pic(P1?.photo) } : { name: G1?.name || '', photo: pic(G1?.photo) }
  const shot = (src: string) => `<img src="${src}" alt="" style="display:block;width:100%;height:184px;object-fit:cover;border-radius:23px 23px 0 0">`
  return video('club') + shade('linear-gradient(180deg,rgba(5,5,5,.6) 0%,rgba(5,5,5,.4) 40%,rgba(5,5,5,.93) 60%,#050505 72%)') +
    `<div class="ob-screen">${bTop(2)}<div style="flex:none;display:flex;justify-content:center;padding-top:10px"><div class="ob-seg2" role="group" aria-label="Mode" style="width:240px">
      <button type="button" class="${people ? '' : 'is-on'}" data-ob="deck" data-v="crews" aria-pressed="${!people}">Groups</button><button type="button" class="${people ? 'is-on' : ''}" data-ob="deck" data-v="people" aria-pressed="${people}">People</button></div></div>
      <div class="ob-stage"><div class="ob-vis" aria-hidden="true" style="width:236px;height:300px">
      <div style="position:absolute;inset:0;border-radius:24px;background:#20232a;border:1px solid rgba(255,255,255,.14);animation:ob-under 4.4s ease-in-out infinite">${shot(B.photo)}<div style="padding:12px 16px;font-size:19px;line-height:24px;font-weight:800">${esc(B.name)}</div></div>
      <div style="position:absolute;inset:0;border-radius:24px;overflow:hidden;background:#20232a;border:1px solid rgba(255,255,255,.18);box-shadow:0 30px 60px -20px rgba(0,0,0,.9);transform-origin:50% 120%;animation:ob-swipe 4.4s ease-in-out infinite">
        <div style="height:184px;position:relative">${shot(A.photo)}<span style="position:absolute;left:14px;top:16px;padding:4px 12px;border:3px solid var(--accent);border-radius:10px;color:var(--accent);font-family:var(--font-display);font-size:30px;letter-spacing:.06em;animation:ob-stamp 4.4s ease-in-out infinite">${A.stamp}</span></div>
        <div style="padding:12px 16px;display:flex;flex-direction:column;gap:4px"><span style="font-size:18px;line-height:22px;font-weight:800">${esc(A.name)}</span><span style="font-size:14px;line-height:18px;font-weight:700;color:var(--accent)">${A.match}</span><span style="font-size:13px;line-height:17px;color:var(--ob-muted)">${esc(A.sub)}</span></div></div>
      <span style="position:absolute;left:70px;top:150px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.85);box-shadow:0 0 0 8px rgba(255,255,255,.25);animation:ob-finger 4.4s ease-in-out infinite"></span></div></div>` +
    `<div class="ob-bottom">${people ? h1('Swipe right', 'to say hi') : h1('Or bring', 'your whole group')}<p class="ob-p">${people ? 'Drag right to like, left to pass. You only match when it is mutual, and only then can you chat.' : 'Match your group with another group going to the same stages. Friends who keep Discover off stay out of it.'}</p>${cta('Next', 'go', 'b4')}</div></div>`
}
function b4() {
  const data = C().rows
  let k = 0
  const cell = (a: string, t: string, anim: string) => `<span style="height:40px;display:flex;flex-direction:column;justify-content:center;padding:0 12px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.07);font-size:13px;line-height:16px;font-weight:700;animation:${anim}"><span>${a}</span><span style="font-weight:500;opacity:.75">${t}</span></span>`
  const rows = data.map((d) => {
    const delay = d[4] ? (k++ * 0.35).toFixed(2) + 's' : '0s', anim = d[4] ? `ob-lit 5s ease-in-out ${delay} infinite` : 'none'
    return `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px;position:relative">${cell(d[0], d[1], anim)}${cell(d[2], d[3], anim)}<span style="position:absolute;left:calc(50% - 14px);top:19px;width:28px;height:3px;background:${d[4] ? 'var(--accent)' : 'transparent'};transform-origin:left;animation:ob-link 5s ease-in-out ${delay} infinite"></span></div>`
  }).join('')
  return video('campfire', 'animation:ob-kb 10s ease-in-out infinite alternate') + shade('linear-gradient(180deg,rgba(5,5,5,.7) 0%,rgba(5,5,5,.75) 40%,rgba(5,5,5,.94) 60%,#050505 72%)') +
    `<div class="ob-screen">${bTop(3)}<div class="ob-stage"><div class="ob-vis" style="width:350px;display:flex;flex-direction:column;gap:8px">
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px;font-size:12px;font-weight:800;letter-spacing:.12em;color:var(--ob-muted)"><span>${esc(C().lineupHead[0])}</span><span>${esc(C().lineupHead[1])}</span></div>${rows}
      <span style="margin-top:8px;font-size:18px;line-height:24px;font-weight:800;color:var(--accent)">${esc(C().common)}</span></div></div>` +
    `<div class="ob-bottom">${h1('Matched by', 'the music')}${p(esc(C().musicLine))}<p class="ob-small">Next: a few quick questions so we match you on who you are, not only on what you hear.</p>${cta('Next', 'go', 'quiz')}</div></div>`
}

/* ---------- the personality questions */
type Q = { type: 'pair' | 'scale' | 'multi' | 'list'; kicker: string; text: string; opts?: any[]; low?: string; high?: string }
const QUIZ: Q[] = [
  { type: 'pair', kicker: 'This or that', text: 'Front row, or the back with a drink?', opts: [['Front row, always', I.stage], ['Back, vibing', I.cup]] },
  { type: 'scale', kicker: 'Be honest', text: 'Your social battery at a festival', low: 'Need my space', high: 'Talk to everyone' },
  { type: 'multi', kicker: 'Pick up to 2', text: 'In your group, you are the…', opts: ['Planner', 'Hype', 'Photographer', 'Snack keeper', 'Navigator', 'Lost one'] },
  { type: 'pair', kicker: 'This or that', text: 'Sunrise on the beach, or bed by 4?', opts: [['Sunrise, no question', I.sun], ['Bed by 4', I.moon]] },
  { type: 'list', kicker: 'Your move', text: "It's 3 AM. What now?", opts: [] },      // each festival's answers: COPY.late
  { type: 'pair', kicker: 'This or that', text: 'Say hi first, or wait to be found?', opts: [['I say hi first', I.chat], ['I wait and see', I.eye]] },
  { type: 'scale', kicker: 'Be honest', text: 'How hard do you dance?', low: 'Head nod', high: 'Full send' },
  { type: 'list', kicker: 'Last one', text: 'What are you here for?', opts: [['New friends', I.people], ['A group to go with', I.star], ['Someone to dance with', I.music], ['Open to anything', I.heart]] },
]
const BASE_PCT = 36, STEP_PCT = 8
const answered = () => Object.keys(st.answers).length
const pct = () => Math.min(100, BASE_PCT + answered() * STEP_PCT)
const MARKS: [number, string][] = [[60, 'GOOD'], [80, 'GREAT'], [100, 'PERFECT']]
function nudgeLine(v: number) {
  if (v >= 100) return 'Perfect. Your matches are as sharp as they get.'
  if (v >= 80) return `Great matches unlocked. ${Math.ceil((100 - v) / STEP_PCT)} more for Perfect.`
  if (v >= 60) return 'Good matches unlocked. Keep going, Great is close.'
  return 'Your saved sets got you here. Every answer sharpens who you meet.'
}
function meter() {
  const v = pct()
  return `<div class="ob-meter"><div class="ob-meter__row"><span class="ob-kicker" style="font-size:12px;color:var(--ob-muted)">Match accuracy</span>
    <span class="ob-meter__pct"><span id="ob-pct">${v}%</span><span class="ob-gain" id="ob-gain">+${STEP_PCT}%</span></span></div>
    <div class="ob-bar"><div class="ob-bar__fill" id="ob-fill" style="width:${v}%"></div>${MARKS.map((m) => `<span class="ob-bar__mark${v >= m[0] ? ' is-on' : ''}" style="left:${m[0]}%"></span>`).join('')}</div>
    <div class="ob-marks">${MARKS.map((m) => `<span class="${v >= m[0] ? 'is-on' : ''}" style="left:${m[0]}%">${m[1]}</span>`).join('')}</div>
    <p class="ob-nudge" id="ob-nudge">${nudgeLine(v)}</p></div>`
}
function question() {
  if (st.quizIdx >= QUIZ.length) {
    return `<div class="ob-q is-in" style="justify-content:flex-end"><h1 class="ob-h1">That's <em>you</em></h1><p class="ob-p">We built your festival personality from your answers.</p>
      <button type="button" class="ob-cta" data-ob="go" data-v="profile">See my profile</button><button type="button" class="ob-link" data-ob="quiz-restart">Redo the questions</button></div>`
  }
  const q0 = QUIZ[st.quizIdx], q = q0.opts && !q0.opts.length ? { ...q0, opts: C().late } : q0, cur = st.answers[st.quizIdx]
  let body = ''
  if (q.type === 'pair') body = `<div class="ob-pair">${q.opts!.map((o) => `<button type="button" class="ob-opt${cur === o[0] ? ' is-on' : ''}" data-ob="answer" data-v="${esc(o[0])}">${svg(o[1], 1.9)}<span>${esc(o[0])}</span></button>`).join('')}</div>`
  if (q.type === 'scale') body = `<div class="ob-scale">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="ob-opt${cur === n ? ' is-on' : ''}" data-ob="answer" data-v="${n}" aria-label="${n} of 5">${n}</button>`).join('')}</div><div class="ob-scale-ends"><span>${q.low}</span><span>${q.high}</span></div>`
  if (q.type === 'list') body = `<div class="ob-list">${q.opts!.map((o) => `<button type="button" class="ob-opt${cur === o[0] ? ' is-on' : ''}" data-ob="answer" data-v="${esc(o[0])}">${svg(o[1], 2)}${esc(o[0])}</button>`).join('')}</div>`
  if (q.type === 'multi') body = `<div class="ob-chips">${q.opts!.map((o: string) => `<button type="button" class="ob-chip${st.multi.includes(o) ? ' is-on' : ''}" data-ob="multi" data-v="${esc(o)}" style="height:46px;padding:0 18px">${esc(o)}</button>`).join('')}</div>
      <button type="button" class="ob-cta${st.multi.length ? '' : ' is-off'}" data-ob="multi-next" style="height:54px;font-size:16px">${st.multi.length ? 'Next' : 'Pick one or two'}</button>`
  return `<div class="ob-q is-in"><span class="ob-kicker" style="font-size:12px">${q.kicker}</span><h1 class="ob-h1">${esc(q.text)}</h1>${body}<button type="button" class="ob-skipq" data-ob="quiz-skip">Skip this one</button></div>`
}
function quiz() {
  const counter = st.quizIdx >= QUIZ.length ? 'All done' : `Question ${st.quizIdx + 1} of ${QUIZ.length}`
  return video('friends-dance', 'filter:blur(14px) brightness(.7);transform:scale(1.2)') + shade('linear-gradient(180deg,rgba(5,5,5,.55) 0%,rgba(5,5,5,.82) 40%,#050505 75%)') +
    `<div class="ob-screen"><div class="ob-top">${backBtn('b4')}<span class="ob-counter" id="ob-counter">${counter}</span><button type="button" class="ob-skip" style="margin-left:0" data-ob="go" data-v="profile">Done for now</button></div>
    <div style="flex:none;padding-top:10px">${meter()}</div><div id="ob-qwrap" style="flex:1 1 0;min-height:0;display:flex;flex-direction:column">${question()}</div><div id="ob-toast-slot"></div></div>`
}
function persona() {
  const a = st.answers
  const role = String(a[2] || '').split(' + ')[0]
  const noun = ({ Planner: 'master planner', Hype: 'hype captain', Photographer: 'memory maker', 'Snack keeper': 'snack guardian', Navigator: 'compass', 'Lost one': 'free spirit' } as Record<string, string>)[role] || 'festival explorer'
  const adj = a[3] === 'Sunrise, no question' ? 'sunrise' : a[3] === 'Bed by 4' ? 'well-rested' : a[1] && Number(a[1]) >= 4 ? 'social' : ''
  const traits: string[] = []
  if (a[0]) traits.push(a[0] === 'Front row, always' ? 'Front row' : 'Back with a drink')
  if (a[5]) traits.push(a[5] === 'I say hi first' ? 'Says hi first' : 'Lets you say hi')
  if (a[3] === 'Sunrise, no question') traits.push('Sunrise chaser')
  if (a[6] && Number(a[6]) >= 4) traits.push('Full send dancer')
  if (a[1]) traits.push(Number(a[1]) >= 4 ? 'Social butterfly' : Number(a[1]) <= 2 ? 'Small-group energy' : 'Easy-going')
  if (a[4]) traits.push(String(a[4]))
  if (!traits.length) traits.push('Here for the music')
  return { title: ['The', adj, noun].filter(Boolean).join(' '), traits: traits.slice(0, 4) }
}
function profile() {
  const v = pct(), left = QUIZ.length - answered(), per = persona()
  const words = per.title.split(' '), cut = Math.max(1, words.length - 2)
  const unlocks = [['Good: people at your sets', v >= 60], ['Great: icebreakers from your answers', v >= 80], ['Perfect: your best people first', v >= 100]] as [string, boolean][]
  const main = left > 0 ? cta(`Answer ${left} more · +${Math.min(100 - v, left * STEP_PCT)}%`, 'go', 'quiz', 'ob-cta--glow') : cta('Continue to Discover', 'go', 'b5')
  const second = left > 0 ? '<button type="button" class="ob-cta ob-cta--ghost ob-in" data-ob="go" data-v="b5" style="animation-delay:.6s">Continue to Discover</button>' : '<button type="button" class="ob-link" data-ob="quiz-restart">Redo the questions</button>'
  return video('dj', 'filter:blur(12px) brightness(.75);transform:scale(1.2)') + shade('linear-gradient(180deg,rgba(5,5,5,.5) 0%,rgba(5,5,5,.78) 34%,#050505 62%)') +
    `<div class="ob-screen"><div class="ob-top">${backBtn('quiz')}<span class="ob-counter" style="color:var(--accent);letter-spacing:.14em;font-weight:800">YOUR FESTIVAL PERSONALITY</span><span style="width:40px"></span></div>
    <div style="flex:1 1 0;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:16px;padding:12px 20px 0">
      <div style="display:flex;align-items:center;gap:18px"><div class="ob-ring"><svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="70" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="12"/><circle class="ob-ring__val" id="ob-ring" cx="80" cy="80" r="70" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" style="stroke-dashoffset:440" data-to="${(440 * (1 - v / 100)).toFixed(1)}"/></svg>
        <div class="ob-ring__txt"><b style="font-size:${festId() === 'nb' ? 27 : 40}px">${v}%</b><span>MATCH ACCURACY</span></div></div>
        <div class="ob-in" style="display:flex;flex-direction:column;gap:6px;animation-delay:.5s"><span style="font-size:15px;line-height:20px;font-weight:700">${left > 0 ? `${left} answer${left === 1 ? '' : 's'} from Perfect` : 'Perfect match mode on'}</span><span class="ob-small">At Perfect, the people most like you show up first.</span></div></div>
      <div class="ob-in" style="animation-delay:.7s"><div class="ob-persona"><span class="ob-kicker" style="font-size:12px;color:var(--ob-muted)">On your card</span>
        <h1 class="ob-h1" style="font-size:${fit(38)}px;line-height:${fit(38) + 4}px;margin:6px 0 12px">${esc(words.slice(0, cut).join(' '))} <em>${esc(words.slice(cut).join(' '))}</em></h1>
        <ul class="ob-traits">${per.traits.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div></div>
      <div class="ob-unlocks">${unlocks.map((u, i) => `<div class="ob-unlock ob-in${u[1] ? ' is-on' : ''}" style="animation-delay:${(1.3 + i * 0.12).toFixed(2)}s"><span>${svg(u[1] ? I.check : I.lock, 3)}</span>${u[0]}</div>`).join('')}</div></div>
    <div class="ob-bottom" style="gap:10px;padding-top:14px"><p class="ob-small">Others see only your personality name and these traits, never your answers.</p>${main}${second}</div></div>`
}
function b5() {
  const M = C().meet, rows = [[M.rows[0], I.pin], [M.rows[1], I.people], [M.rows[2], I.shield]]
  return video('crowd', 'filter:blur(4px) brightness(.85);transform:scale(1.08)') + shade('linear-gradient(180deg,rgba(5,5,5,.6) 0%,rgba(5,5,5,.6) 40%,rgba(5,5,5,.94) 56%,#050505 68%)') +
    `<div class="ob-screen">${bTop(4)}<div class="ob-stage"><div class="ob-vis" style="width:350px;height:230px"><div class="ob-card" style="position:absolute;inset:0;overflow:hidden;background:#0b1030">
      <img src="${BASE}onboarding/map-${festId()}.webp" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"><div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,5,5,.25),rgba(5,5,5,.35) 45%,rgba(5,5,5,.9))"></div>
      <span style="position:absolute;left:16px;top:14px;font-size:14px;font-weight:800">${esc(M.stage)}</span>
      <span style="position:absolute;left:168px;top:92px;width:18px;height:18px;border-radius:50%;background:var(--accent);animation:ob-ping 1.8s ease-out infinite"></span>
      <span style="position:absolute;left:157px;top:81px;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:var(--accent-ink)">${svg(I.wheel, 2, ' width="24" height="24"')}</span>
      ${face(S()?.gender === 'f' ? 'photo_avatar_me' : 'photo_avatar_me_m', 40, 'position:absolute;left:52px;top:150px;border:3px solid #050505;animation:ob-walkA 5s ease-in-out infinite alternate')}
      ${face(solos()[0]?.photo, 40, 'position:absolute;left:272px;top:128px;border:3px solid #050505;animation:ob-walkB 5s ease-in-out infinite alternate')}
      <div style="position:absolute;left:14px;right:14px;bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:10px">
        <span style="padding:9px 12px;border-radius:16px 16px 16px 4px;background:rgba(5,5,5,.85);border:1px solid rgba(255,255,255,.16);font-size:13px;font-weight:600;animation:ob-bubble 5s ease-out infinite">${esc(M.ask)}</span>
        <span style="flex:none;padding:9px 12px;border-radius:16px 16px 4px 16px;background:var(--accent);color:var(--accent-ink);font-size:13px;font-weight:800;animation:ob-yes 5s ease-out infinite">I'm in</span></div></div></div></div>` +
    `<div class="ob-bottom">${h1('Meet IRL,', 'the safe way')}<div style="display:flex;flex-direction:column;gap:10px">` +
    rows.map((r, i) => `<div class="ob-in" style="display:flex;gap:12px;align-items:center;animation-delay:${0.3 + i * 0.12}s"><span style="flex:none;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent)">${svg(r[1], 2.2, ' width="18" height="18"')}</span><span style="font-size:15px;line-height:20px;font-weight:600">${r[0]}</span></div>`).join('') +
    `</div>${cta('Next', 'go', 'b6')}</div></div>`
}
function b6() {
  const on = !!S()?.discover?.consent
  return video('sunrise', 'animation:ob-kb 14s ease-in-out infinite alternate') + shade('linear-gradient(180deg,rgba(5,5,5,.3) 0%,rgba(5,5,5,.05) 22%,rgba(5,5,5,.88) 48%,#050505 58%)') +
    `<div class="ob-screen"><div class="ob-top">${st.tourSeen ? '' : backBtn('b5')}<span style="flex:1"></span>${st.tourSeen ? closeBtn() : ''}</div><div class="ob-stage"></div>
    <div class="ob-bottom"><span class="ob-kicker ob-in">Last step · your call</span>${h1('Ready to be', 'seen?')}
      <button type="button" class="ob-consent ob-in${on ? ' is-on' : ''}" id="ob-consent" data-ob="consent" role="checkbox" aria-checked="${on}" style="animation-delay:.25s"><span class="ob-box">${svg(I.check, 3)}</span><span style="font-size:15px;line-height:21px;font-weight:600">I agree to be visible so other 18+ festivalgoers can see and swipe my profile.</span></button>
      <p class="ob-small ob-hint" id="ob-hint">Your profile: first name, age, one photo, the sets you both saved, your personality card.</p>
      <button type="button" class="ob-cta${on ? '' : ' is-off'}" id="ob-accept" data-ob="accept">Accept &amp; unlock Discover</button>
      <button type="button" class="ob-link" data-ob="b-close">Not now, stay hidden</button></div></div>`
}
const SCREENS: Record<Step, () => string> = { a3, a4, a5, a6, b1, b2, b3, b4, quiz, profile, b5, b6 }

/* ------------------------------------------------------------------ painting */
function paint() {
  const root = mount(); if (!root) return
  root.hidden = !st.flow
  if (root.hidden) { root.innerHTML = ''; return }
  root.dataset.step = st.step
  root.dataset.fest = festId()
  root.innerHTML = SCREENS[st.step]()
  // V11's opening splash (the festival's logo) plays over this first: paint again when it goes, so the screen's entrance plays in view
  if (W.V11_SPLASH?.playing?.() && !splashWait) {
    const again = () => { if (!splashWait) return; clearInterval(splashWait); splashWait = 0; document.removeEventListener('splash-leaves', again); if (st.flow) paint() }
    document.addEventListener('splash-leaves', again) // at once, so nothing shows twice
    splashWait = window.setInterval(() => { if (!W.V11_SPLASH.playing()) again() }, 100)
  }
  root.querySelectorAll('video').forEach((v) => { v.muted = true; v.playsInline = true; const pl = v.play(); if (pl && pl.catch) pl.catch(() => undefined) })
  const ring = root.querySelector<SVGCircleElement>('#ob-ring')
  if (ring) requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.strokeDashoffset = ring.dataset.to || '0' }))
}
function go(step: Step) { st.step = step; st.warn = false; paint() }
function open(flow: 'A' | 'B', step: Step) { st.flow = flow; go(step) }
function close() { st.flow = null; st.scanning = false; paint() }

/* ------------------------------------------------------------------ the quiz, patched in place (the bar animates, the question slides) */
function quizAnswer(value: string | number) {
  const was = pct()
  st.answers[st.quizIdx] = value
  const now = pct()
  const fill = document.getElementById('ob-fill'), pctEl = document.getElementById('ob-pct'), gain = document.getElementById('ob-gain'), nudge = document.getElementById('ob-nudge')
  if (fill) fill.style.width = now + '%'
  if (pctEl) pctEl.textContent = now + '%'
  if (nudge) nudge.textContent = nudgeLine(now)
  if (gain && now > was) { gain.classList.remove('is-go'); void gain.offsetWidth; gain.classList.add('is-go') }
  el?.querySelectorAll('.ob-bar__mark').forEach((m, i) => m.classList.toggle('is-on', now >= MARKS[i][0]))
  el?.querySelectorAll('.ob-marks span').forEach((m, i) => m.classList.toggle('is-on', now >= MARKS[i][0]))
  const crossed = [[60, 'Good matches unlocked'], [80, 'Great matches unlocked: icebreakers on'], [100, 'Perfect match mode: your best people first']].filter((m) => was < (m[0] as number) && now >= (m[0] as number)).pop()
  if (crossed) {
    const slot = document.getElementById('ob-toast-slot')
    if (slot) slot.innerHTML = `<div class="ob-toast" role="status"><span>${svg(I.star, 2.6, ' width="18" height="18"')}</span><span>${crossed[1]}</span></div>`
  }
  setTimeout(() => { if (st.step === 'quiz') { st.quizIdx = nextOpen(st.quizIdx + 1); st.multi = []; paintQuestion() } }, 420)
}
function nextOpen(from: number) { let i = from; while (i < QUIZ.length && st.answers[i] != null) i++; return i }
function paintQuestion() {
  const wrap = document.getElementById('ob-qwrap'), c = document.getElementById('ob-counter')
  if (wrap) wrap.innerHTML = question()
  if (c) c.textContent = st.quizIdx >= QUIZ.length ? 'All done' : `Question ${st.quizIdx + 1} of ${QUIZ.length}`
}

/* ------------------------------------------------------------------ taps */
function onClick(e: MouseEvent) {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-ob]')
  if (!t) return
  e.stopPropagation()
  const a = t.dataset.ob!, v = t.dataset.v || ''
  const B = api(), s = S()
  switch (a) {
    case 'go': go(v as Step); break
    case 'skip': {
      if (s?.mode !== 'in') { close(); B.go('lineup'); break }        // browse Lineup/Map/Tickets as a guest; tapping Home returns to Tap your wristband
      if (s.sheet?.id === 'interests') B.act('interests-done')
      close(); B.go('lineup'); break
    }
    case 'scan': {
      if (s?.mode === 'in') { if (s.sheet?.id === 'interests') B.act('interests-done'); close(); B.go('lineup'); break }
      if (st.scanning) break
      st.scanning = true; paint(); B.act('scan'); break               // the engine scans, finds the band and signs in; watch() enters app directly
    }
    case 'buy-tickets': B.act('open-tickets', { value: 'pass' }); close(); break
    case 'hobby': {
      B.act('hobby', { value: v })
      const on = (S()?.hobbies || []).includes(v)
      t.classList.toggle('is-on', on); t.setAttribute('aria-pressed', String(on))
      const n = (S()?.hobbies || []).length, c = document.getElementById('ob-count')
      if (c) c.textContent = n === 1 ? '1 picked' : n + ' picked'
      break
    }
    case 'interests': if (S()?.sheet?.id === 'interests') B.act('interests-done'); go('a5'); break
    case 'a-done': close(); B.go(v === 'discover' ? 'discover' : 'lineup'); break
    case 'b-close': st.tourSeen = true; close(); if (S()?.mode === 'in' && L().discoverState(S()) === 'gate') B.act('gate-later'); break
    case 'deck': st.deck = v === 'crews' ? 'crews' : 'people'; paint(); break
    case 'answer': quizAnswer(/^\d$/.test(v) ? Number(v) : v); t.classList.add('is-on'); break
    case 'multi': {
      st.multi = st.multi.includes(v) ? st.multi.filter((x) => x !== v) : st.multi.concat([v]).slice(-2)
      el?.querySelectorAll<HTMLElement>('[data-ob="multi"]').forEach((b) => b.classList.toggle('is-on', st.multi.includes(b.dataset.v || '')))
      const nx = el?.querySelector<HTMLElement>('[data-ob="multi-next"]')
      if (nx) { nx.classList.toggle('is-off', !st.multi.length); nx.textContent = st.multi.length ? 'Next' : 'Pick one or two' }
      break
    }
    case 'multi-next': if (st.multi.length) quizAnswer(st.multi.join(' + ')); break
    case 'quiz-skip': st.quizIdx = nextOpen(st.quizIdx + 1); st.multi = []; paintQuestion(); break
    case 'quiz-restart': st.answers = {}; st.quizIdx = 0; st.multi = []; go('quiz'); break
    case 'consent': {
      B.act('gate-consent')
      const on = !!S()?.discover?.consent
      t.classList.toggle('is-on', on); t.classList.remove('is-warn'); t.setAttribute('aria-checked', String(on))
      document.getElementById('ob-accept')?.classList.toggle('is-off', !on)
      const h = document.getElementById('ob-hint'); if (h) { h.classList.remove('is-warn'); h.textContent = 'Your profile: first name, age, one photo, the sets you both saved, your personality card.' }
      break
    }
    case 'accept': {
      if (!S()?.discover?.consent) {
        const box = document.getElementById('ob-consent'), h = document.getElementById('ob-hint')
        if (box) { box.classList.remove('is-warn'); void box.offsetWidth; box.classList.add('is-warn') }
        if (h) { h.classList.add('is-warn'); h.textContent = 'Tick the box first. Nothing is shared until you do.' }
        break
      }
      st.tourSeen = true; B.act('gate-accept'); close(); break        // opt in and land straight in live Discover
    }
  }
}

/* ------------------------------------------------------------------ watching the engine */
function screenKey() { return document.getElementById('screen')?.getAttribute('data-screen') || '' }
function watch() {
  const s = S(); if (!s) return
  mount()
  const key = screenKey()
  const replaced = s !== lastState
  const prev = lastState
  lastState = s

  const festChanged = !!lastFest && s.festival !== lastFest
  lastFest = s.festival
  // A · a fresh guest state (first start, Reset, sign-out): straight to Tap your wristband
  if (replaced && s.mode === 'guest' && (!prev || prev.mode === 'in' || st.flow !== 'A')) { open('A', 'a3'); lastKey = key; return }
  // A · guest tapped Home (e.g. changed their mind after Buy tickets): return directly to Tap your wristband instead of the old guest screen
  if (s.mode === 'guest' && key === 'home' && lastKey && lastKey !== 'home' && st.flow !== 'A') { open('A', 'a3'); lastKey = key; return }
  // the other festival's app opened: a guest lands straight on that app's wristband scan; an open layer takes that festival's copy
  if (festChanged) {
    if (s.mode === 'guest' && !st.scanning) { open('A', 'a3'); lastKey = key; return }
    if (st.flow) paint()
  }
  // A · the wristband is in (scan completed) — go straight into the live app with zero post-scan onboarding
  if (st.flow === 'A' && s.mode === 'in' && st.scanning) {
    st.scanning = false
    void saveMap(festId())
    const B = api()
    if (s.sheet?.id === 'interests') B?.act('interests-done')
    close()
    B?.go('lineup')
    lastKey = key; return
  }

  // B · the Discover gate came on screen
  if (key === 'discover-gate' && lastKey !== 'discover-gate' && st.flow !== 'B') open('B', st.tourSeen ? 'b6' : 'b1')
  // B · the gate went away under the layer (age switch, a Reset handled above): step aside
  else if (st.flow === 'B' && key !== 'discover-gate') close()
  lastKey = key
}

/* ------------------------------------------------------------------ start */
function start() {
  const root = document.getElementById('banda-root')
  if (!root || !W.BANDA) { setTimeout(start, 50); return }
  new MutationObserver(() => watch()).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-screen', 'data-mode', 'data-festival'] })
  watch()
}
start()
