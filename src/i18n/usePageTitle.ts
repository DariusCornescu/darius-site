'use client'

import { useEffect } from 'react'
import { person } from '@/content'
import { useLocale } from './LocaleContext'
import { pick, type Localized } from './types'

/** Keeps the browser tab in the language of the page: the metadata of a static page is English only. */
export function usePageTitle(title: Localized<string> | undefined, nameFirst = false) {
  const { locale } = useLocale()
  const text = title && pick(title, locale)
  const wanted = text && (nameFirst ? `${person.name} · ${text}` : `${text} · ${person.name}`)

  useEffect(() => {
    if (!wanted) return
    const apply = () => {
      if (document.title !== wanted) document.title = wanted
    }
    apply()
    // The metadata of the new page can arrive after this effect and put the English title back.
    const watch = new MutationObserver(apply)
    watch.observe(document.head, { childList: true, subtree: true, characterData: true })
    return () => watch.disconnect()
  }, [wanted])
}
