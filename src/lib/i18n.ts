import { messages } from './messages'

export const LOCALES = ['en', 'pt-br', 'es'] as const
export type Locale = (typeof LOCALES)[number]
export const HTML_LANG: Record<Locale, string> = { en: 'en', 'pt-br': 'pt-BR', es: 'es' }
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', 'pt-br': 'Português', es: 'Español' }
export const isLocale = (v: string): v is Locale => (LOCALES as readonly string[]).includes(v)

/** English text is the key, so a missing translation is a type error and never a blank label. */
export type Key = keyof typeof messages
export type Vars = Record<string, string | number>
export type Dict = Record<string, string>
export const dictFor = (locale: Locale): Dict => locale === 'en' ? {} : Object.fromEntries(Object.entries(messages).map(([k, v]) => [k, v[locale === 'es' ? 1 : 0]]))
export const fill = (s: string, vars?: Vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => String(vars[k] ?? m)) : s)
/** Accepts any text, for labels that come from adapters and server errors. */
export const translate = (locale: Locale, text: string, vars?: Vars) => fill((locale !== 'en' && Object.hasOwn(messages, text) && messages[text as Key][locale === 'es' ? 1 : 0]) || text, vars)
export interface T { (key: Key, vars?: Vars): string; any(text: string): string; locale: Locale; href(path: string): string; date(d: Date | string): string; num(n: number, digits?: number): string }
export function makeT(locale: Locale, look: (s: string) => string): T {
  const lang = HTML_LANG[locale]
  return Object.assign((key: Key, vars?: Vars) => fill(look(key), vars), {
    any: look, locale, href: (p: string) => localePath(locale, p),
    date: (d: Date | string) => new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(d)),
    num: (n: number, digits = 1) => new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(n),
  })
}
export const getT = (locale: Locale): T => makeT(locale, (s) => translate(locale, s))

export const localePath = (locale: Locale, path: string) => locale === 'en' ? path : `/${locale}${path === '/' ? '' : path}`
export function splitLocale(path: string): [Locale, string] {
  const m = /^\/([^/]+)(\/.*)?$/.exec(path)
  return m && isLocale(m[1]!) ? [m[1], m[2] ?? '/'] : ['en', path]
}
