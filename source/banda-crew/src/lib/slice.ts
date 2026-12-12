import { useSyncExternalStore } from 'react'

/**
 * Tiny localStorage-backed store shared across tabs / iframes of the same origin.
 * Mutations are read-modify-write against localStorage (synchronous), so two demo
 * phones in iframes never clobber each other. In production this layer is replaced
 * by the realtime backend (e.g. Supabase Realtime / WebSocket); the API stays the same.
 */
export interface Slice<T> {
  get: () => T
  set: (fn: (s: T) => T) => void
  patch: (p: Partial<T>) => void
  use: () => T
  reset: () => void
  key: string
}

export function slice<T extends object>(key: string, initial: () => T): Slice<T> {
  const K = 'crew:' + key
  const load = (): T => {
    try {
      const raw = localStorage.getItem(K)
      return raw ? { ...initial(), ...JSON.parse(raw) } : initial()
    } catch {
      return initial()
    }
  }
  let cache: T = load()
  const listeners = new Set<() => void>()
  const emit = () => listeners.forEach((l) => l())

  const set = (fn: (s: T) => T) => {
    const next = fn(load())
    cache = next
    try {
      localStorage.setItem(K, JSON.stringify(next))
    } catch {
      /* quota: ignore in demo */
    }
    emit()
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key === K || e.key === null) {
        cache = load()
        emit()
      }
    })
  }
  const subscribe = (l: () => void) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }
  return {
    key: K,
    get: () => cache,
    set,
    patch: (p) => set((s) => ({ ...s, ...p })),
    use: () => useSyncExternalStore(subscribe, () => cache),
    reset: () => {
      localStorage.removeItem(K)
      cache = initial()
      emit()
    },
  }
}

export const uid = (p = '') => p + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3)
