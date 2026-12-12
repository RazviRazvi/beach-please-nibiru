import { device } from './store'

export type Lang = 'en' | 'ro'
export type L10n = { en: string; ro: string }

/** Inline translation: t('Hello', 'Salut'). Keeps copy next to the UI it belongs to. */
export function useT() {
  const { lang } = device.use()
  const t = (en: string, ro?: string) => (lang === 'ro' && ro ? ro : en)
  const l = (x: L10n | undefined) => (x ? (lang === 'ro' ? x.ro : x.en) : '')
  return Object.assign(t, { l, lang })
}
