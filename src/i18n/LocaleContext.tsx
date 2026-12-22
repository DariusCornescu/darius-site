'use client'

import { createContext, useCallback, useContext, useLayoutEffect, useSyncExternalStore } from 'react'
import type { Locale } from './types'

const STORAGE_KEY = 'darius-site-locale'
const listeners = new Set<() => void>()
// Keeps the switch working where storage is blocked.
let chosen: Locale | undefined

declare global {
  interface Window {
    showPage?: () => void
  }
}

// Pages are static and in English. With Romanian saved, the page stays unpainted until the
// Romanian text is in, so nothing flashes or moves. A slow start shows it after a moment anyway: a blank page is worse than a late switch.
const HOLD_PAGE = `try{if(localStorage.getItem('${STORAGE_KEY}')==='ro'){
var hold=new CSSStyleSheet();hold.replaceSync('html{background:var(--bg)}body{visibility:hidden}');
document.adoptedStyleSheets=[hold];
window.showPage=function(){document.adoptedStyleSheets=[].filter.call(document.adoptedStyleSheets,function(s){return s!==hold})};
setTimeout(window.showPage,1200)}}catch(e){}`

function subscribe(callback: () => void) {
  listeners.add(callback)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(callback)
    window.removeEventListener('storage', onStorage)
  }
}

function getClientSnapshot(): Locale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'ro') return saved
  } catch {
    // Ignore storage access errors in restricted environments.
  }
  return chosen ?? 'en'
}

function getServerSnapshot(): Locale {
  return 'en'
}

type LocaleContextValue = {
  locale: Locale
  setLocale: (next: Locale) => void
  toggleLocale: () => void
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  setLocale: () => {},
  toggleLocale: () => {},
})

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot)

  useLayoutEffect(() => {
    document.documentElement.lang = locale
    // The first pass still carries the English of the static page.
    if (locale === getClientSnapshot()) window.showPage?.()
  }, [locale])

  const setLocale = useCallback((next: Locale) => {
    chosen = next
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage access errors.
    }
    listeners.forEach((cb) => cb())
  }, [])

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'en' ? 'ro' : 'en')
  }, [locale, setLocale])

  return (
    <LocaleContext.Provider value={{ locale, setLocale, toggleLocale }}>
      <script
        // Only the copy in the static page may run, and React objects to one it renders itself.
        type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: HOLD_PAGE }}
      />
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale() {
  return useContext(LocaleContext)
}
