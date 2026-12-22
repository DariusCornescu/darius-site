'use client'

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { person } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'

export type ViewMode = 'human' | 'agent'

type ExperienceContextValue = {
  viewMode: ViewMode
  setViewMode: (m: ViewMode) => void
  toggleMarkdown: () => void
  cmdOpen: boolean
  setCmdOpen: (open: boolean) => void
  toast: string | null
  notify: (msg: string) => void
  copyEmail: () => void
}

const ExperienceContext = createContext<ExperienceContextValue>({
  viewMode: 'human',
  setViewMode: () => {},
  toggleMarkdown: () => {},
  cmdOpen: false,
  setCmdOpen: () => {},
  toast: null,
  notify: () => {},
  copyEmail: () => {},
})

export function SiteExperienceProvider({ children }: { children: React.ReactNode }) {
  const { locale } = useLocale()
  const [viewMode, setMode] = useState<ViewMode>('human')
  const [cmdOpen, setCmdOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  // Where the page was when the Markdown view covered it.
  const returnTo = useRef<number | null>(null)

  const setViewMode = useCallback((mode: ViewMode) => {
    returnTo.current = null
    setMode(mode)
  }, [])

  // The Markdown view replaces the whole page, so the browser's Back button has to close it too.
  const toggleMarkdown = useCallback(() => {
    if (viewMode === 'human') {
      returnTo.current = window.scrollY
      window.history.pushState({ ...window.history.state, markdown: true }, '')
      setMode('agent')
    } else if (window.history.state?.markdown) window.history.back()
    else setMode('human')
  }, [viewMode])

  useLayoutEffect(() => {
    const read = (state: { markdown?: boolean } | null) => setMode(state?.markdown ? 'agent' : 'human')
    const onPop = (e: PopStateEvent) => read(e.state)
    // A reload keeps the mark on the history entry, so it keeps the view too.
    read(window.history.state)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useLayoutEffect(() => {
    if (viewMode === 'agent') window.scrollTo({ top: 0, behavior: 'instant' })
    else if (returnTo.current !== null) {
      window.scrollTo({ top: returnTo.current, behavior: 'instant' })
      returnTo.current = null
    }
  }, [viewMode])

  const notify = useCallback((msg: string) => {
    setToast(msg)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return
      // Another dialog keeps the screen to itself.
      if (document.querySelector('dialog[open]:not([data-palette])')) return
      e.preventDefault()
      setCmdOpen((prev) => !prev)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const copyEmail = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(person.email)
      notify(locale === 'en' ? `Copied ${person.email}` : `Copiat: ${person.email}`)
    } catch {
      notify(person.email)
    }
  }, [locale, notify])

  return (
    <ExperienceContext.Provider
      value={{ viewMode, setViewMode, toggleMarkdown, cmdOpen, setCmdOpen, toast, notify, copyEmail }}
    >
      {children}
    </ExperienceContext.Provider>
  )
}

export function useSiteExperience() {
  return useContext(ExperienceContext)
}
