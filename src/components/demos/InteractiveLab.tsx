'use client'

import { useId, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { useLocale } from '@/i18n/LocaleContext'
import { pick, type Localized } from '@/i18n/types'
import type { DemoId } from '@/content'
import DermaLensComingSoon from './DermaLensComingSoon'
import Terminal from './Terminal'
import styles from './Demos.module.css'

const TABS: { id: DemoId; title: string; what: Localized<string> }[] = [
  { id: 'intent', title: 'Intent Qualification', what: { en: 'Company search, live in your browser', ro: 'Căutare de companii, live în browserul tău' } },
  { id: 'dermalens', title: 'DermaLens', what: { en: 'Measured results, no live model', ro: 'Rezultate măsurate, fără model live' } },
]

export default function InteractiveLab({ active, setActive }: { active: DemoId; setActive: (id: DemoId) => void }) {
  const { locale } = useLocale()
  const id = useId()
  const bar = useRef<HTMLDivElement>(null)

  const onKeyDown = (event: KeyboardEvent) => {
    const at = TABS.findIndex((tab) => tab.id === active)
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: TABS.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const index = (next + TABS.length) % TABS.length
    setActive(TABS[index].id)
    ;(bar.current?.children[index] as HTMLElement | undefined)?.focus()
  }

  return (
    <div className={styles.labShell}>
      <div ref={bar} className={styles.tabBar} role="tablist" aria-label={locale === 'en' ? 'Lab projects' : 'Proiecte din laborator'} onKeyDown={onKeyDown}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${id}-${tab.id}`}
            aria-selected={active === tab.id}
            aria-controls={`${id}-${tab.id}-panel`}
            tabIndex={active === tab.id ? 0 : -1}
            onClick={() => setActive(tab.id)}
            className={styles.tab}
          >
            <span>{tab.title}</span>
            <span>{pick(tab.what, locale)}</span>
          </button>
        ))}
      </div>

      {/* Both stay in the page, so a search is still there after a look at the other tab. */}
      {TABS.map((tab) => (
        <div key={tab.id} role="tabpanel" id={`${id}-${tab.id}-panel`} aria-labelledby={`${id}-${tab.id}`} hidden={active !== tab.id}>
          {tab.id === 'intent' ? <Terminal /> : <DermaLensComingSoon />}
        </div>
      ))}
    </div>
  )
}
