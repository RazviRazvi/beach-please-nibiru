import { renderToStaticMarkup } from 'react-dom/server'
import {
  Music, Mic, Disc3, Gamepad2, PartyPopper, FerrisWheel, Sparkles, CableCar, Trophy, Footprints, Martini, Toilet,
  Wallet, Landmark, ShieldCheck, Info, Recycle, Ticket, BadgeCheck, Cross, Heart, Crown, DoorOpen, Utensils, Coffee, Shirt, Star,
  Droplets, Lock, Bus, Tent, Rocket, RotateCw, Zap, CarFront, Target, Orbit, Theater, Beer, Dices, Dumbbell,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { CATS, badgeText, brandColors, title, type Poi } from '../data/festivalMap'

/** Map badges: brand wordmark for stalls/partners, icon for everything else. */
export const LOGO_KINDS = new Set(['partner', 'food', 'cafe', 'fashion'])

const EXP_ICON: Record<string, LucideIcon> = {
  E: Gamepad2, F: PartyPopper, G: Utensils, H: FerrisWheel, I: Sparkles, J: CableCar, K: Gamepad2, L: Sparkles, M: Sparkles,
  // NIBIRU season places (map-nibiru/poi.json)
  FT: Rocket, EN: RotateCw, PE: Zap, BC: CarFront, IN: PartyPopper, GA: Target, MP: Orbit, NB: Sparkles, ST: Theater, BG: Beer, TR: Dices, MC: CarFront,
}
const FAC_ICON: Record<string, LucideIcon> = {
  bar: Martini, wc: Toilet, topup: Wallet, atm: Landmark, mai: ShieldCheck, info: Info, deposit: Recycle, tickets: Ticket,
  checkin: BadgeCheck, hospital: Cross, sexshop: Heart, vip: Crown, entrance: DoorOpen, water: Droplets, lockers: Lock, bus: Bus, camping: Tent,
}
export function iconOf(p: Poi): LucideIcon {
  if (p.kind === 'stage') return p.marker === 'D' ? Mic : Music
  if (p.kind === 'music') return Disc3
  if (p.kind === 'exp' && p.name === 'Garden Hall') return Music // the Beer Garden on an Under 18 map
  if (p.kind === 'exp') return EXP_ICON[p.marker] ?? Sparkles
  if (p.kind === 'sport') return p.marker === 'P' ? Footprints : p.marker === 'SF' ? Dumbbell : Trophy
  if (p.kind === 'food') return Utensils
  if (p.kind === 'cafe') return Coffee
  if (p.kind === 'fashion') return Shirt
  if (p.kind === 'partner') return Star
  return FAC_ICON[p.facility ?? 'info'] ?? Info
}
export function colorOf(p: Poi) {
  if (p.kind === 'fac' && p.facility === 'hospital') return '#FF3B3B'
  if (p.kind === 'fac' && p.facility === 'mai') return '#1E4FD8'
  return CATS.find((c) => c.id === p.cat)?.color ?? '#D21BE0'
}
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Badge used on the map and in the sheet: brand wordmark for stalls/partners, icon for everything else. */
export function badgeHtml(p: Poi, lang: 'en' | 'ro') {
  const name = esc(title(p, lang))
  if (LOGO_KINDS.has(p.kind)) {
    const [bg, fg] = brandColors(p.name)
    const txt = esc(badgeText(p.name))
    const sz = txt.length > 4 ? 'xs' : txt.length > 3 ? 's' : ''
    return `<div class="bpm-logo ${sz}" style="background:${bg};color:${fg}"><span>${txt}</span>${p.marker ? `<i class="bpm-k" style="background:${colorOf(p)}">${esc(p.marker)}</i>` : ''}</div><div class="bpm-tip" style="border-top-color:${bg}"></div><div class="bpm-lbl">${name}</div>`
  }
  const Icon = iconOf(p)
  const big = p.tier === 1
  const svg = renderToStaticMarkup(<Icon size={big ? 20 : 15} color="#fff" strokeWidth={2.4} />)
  // one-letter legend markers (the BP map's A, B, C…); the NIBIRU map's two-letter codes only pick the icon
  const letter = (p.kind === 'stage' || p.kind === 'music' || p.kind === 'exp' || p.kind === 'sport') && p.marker.length === 1 ? `<i class="bpm-k" style="background:#fff;color:#111">${p.marker}</i>` : ''
  return `<div class="bpm-ico ${big ? 'big' : ''}" style="background:${colorOf(p)}">${svg}${letter}</div><div class="bpm-tip" style="border-top-color:${colorOf(p)}"></div><div class="bpm-lbl">${name}</div>`
}


/** A meeting point agreed in a chat: a pin in the meetup's own light, with who and when. */
export interface MeetPin { id: string; m: [number, number]; px: [number, number]; colors: string[]; ink: string; label: string; who: string; time: string }
export const meetPinHtml = (b: MeetPin) =>
  `<i class="meetpin__stem"></i><span class="meetpin__in" style="background:${b.colors[1] ? `linear-gradient(90deg,${b.colors[0]} 50%,${b.colors[1]} 50%)` : b.colors[0]};color:${b.colors[1] ? '#050505' : b.ink}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.2a4 4 0 0 1 0 7.6M22 21v-2a4 4 0 0 0-3-3.9"/></svg></span><b class="meetpin__lbl">${esc(b.who)}${b.time ? ` · ${esc(b.time)}` : ''}</b>`
