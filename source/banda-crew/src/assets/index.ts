// All bundled assets. Imported (not /public) so the single-file artifact can inline them.
import bpLogo from './brand/bp-logo.webp'
import bpGrain from './brand/bp-grain.webp'
import nibiruPlanet from './brand/nibiru-planet.webp'
import nibiruWordmark from './brand/nibiru-wordmark.svg'
import bpHero from './img/bp-hero.webp'
import nibiruHero from './img/nibiru-hero.webp'

const people = import.meta.glob('./img/people/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const clips = import.meta.glob('./img/clips/*.webp', { eager: true, import: 'default' }) as Record<string, string>

export const BRAND = { bpLogo, bpGrain, nibiruPlanet, nibiruWordmark }
export const HERO = { bp: bpHero, nibiru: nibiruHero }

/** p(1) → people/p01.webp */
export const personPhoto = (n: number) => people[`./img/people/p${String(n).padStart(2, '0')}.webp`]
/** clip('bp', 3) → clips/bp3.webp */
export const clip = (prefix: 'bp' | 'nb', n: number) => clips[`./img/clips/${prefix}${n}.webp`]
