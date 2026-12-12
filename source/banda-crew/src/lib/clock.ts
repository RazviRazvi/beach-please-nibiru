// Festival clock. Festival nights run past midnight, so times before 12:00 are
// treated as "after midnight" (minute values >= 1440) for ordering.

export interface Clock {
  festMin: number // festival minute at realAt
  realAt: number // epoch ms
  speed: number // festival minutes per real minute
}

export const toMin = (t: string): number => {
  const [h, m] = t.split(':').map(Number)
  const base = h * 60 + m
  return h < 12 ? base + 1440 : base
}

export const nowMin = (c: Clock, at = Date.now()) => c.festMin + ((at - c.realAt) / 60000) * c.speed

export const fmt = (min: number, seconds = false) => {
  const total = Math.floor(min * 60)
  const s = ((total % 60) + 60) % 60
  const m = Math.floor(total / 60)
  const hh = String(Math.floor(m / 60) % 24).padStart(2, '0')
  const mm = String(m % 60).padStart(2, '0')
  return seconds ? `${hh}:${mm}:${String(s).padStart(2, '0')}` : `${hh}:${mm}`
}

export type SetStatus = 'past' | 'live' | 'next' | 'later'
export const statusOf = (start: string, end: string, now: number): SetStatus => {
  const s = toMin(start)
  const e = toMin(end)
  if (now >= e) return 'past'
  if (now >= s) return 'live'
  if (s - now <= 60) return 'next'
  return 'later'
}

export const inMin = (start: string, now: number) => Math.round(toMin(start) - now)
