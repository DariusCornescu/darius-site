export type Locale = 'en' | 'ro'

export type Localized<T> = {
  en: T
  ro: T
}

export function pick<T>(value: Localized<T>, locale: Locale): T {
  return value[locale]
}
