'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { person, ui } from '@/content'
import { useSiteExperience } from '@/components/Reactive/SiteExperienceContext'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import LangSwitch from './LangSwitch'
import styles from './Navbar.module.css'

const links = [
  ['/work', ui.nav.work],
  ['/next', ui.nav.next],
  ['/about', ui.nav.about],
] as const

export default function Navbar() {
  const pathname = usePathname()
  const { locale } = useLocale()
  const { viewMode, setViewMode } = useSiteExperience()
  const en = locale === 'en'
  const leave = () => setViewMode('human')

  return (
    <header className="container">
      {/* On /about the bar lies over the open sky of the journey. */}
      <div className={styles.bar} data-sky={(viewMode === 'human' && pathname === '/about') || undefined}>
        <Link href="/" onClick={leave} aria-label={person.name} className={styles.brand}>
          <svg className={styles.mark} viewBox="0 0 48 48" aria-hidden="true" fill="none">
            <path d="M 6 4 H 26 L 19 13 H 15 V 35 H 19 L 26 44 H 6 Z" fill="var(--fg)" />
            <path d="M 30 4 L 42 16 V 32 L 30 44 L 23 35 H 27 L 33 29 V 19 L 27 13 H 23 Z" fill="var(--signal)" />
          </svg>
          <span className={styles.brandText}>
            <span className={styles.brandName}>{person.name}</span>
            <span className={styles.brandRole}>{en ? 'AI Engineer' : 'Inginer AI'}</span>
          </span>
        </Link>
        <nav className={styles.nav} aria-label={en ? 'Main navigation' : 'Navigare principală'}>
          {links.map(([href, label]) => (
            <span key={href} className={styles.item}>
              <span className={styles.slash} aria-hidden="true">/</span>
              <Link
                href={href}
                onClick={leave}
                aria-current={viewMode === 'human' && pathname.startsWith(href) ? 'page' : undefined}
              >
                {pick(label, locale)}
              </Link>
            </span>
          ))}
        </nav>
        <LangSwitch className={styles.lang} nameClass={styles.langName} codeClass={styles.langCode} />
      </div>
    </header>
  )
}
