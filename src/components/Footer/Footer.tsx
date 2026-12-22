'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSiteExperience } from '@/components/Reactive/SiteExperienceContext'
import { getProjectBySlug, person, ui } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import styles from './Footer.module.css'

export default function Footer() {
  const { setViewMode, viewMode, toggleMarkdown, setCmdOpen } = useSiteExperience()
  const { locale } = useLocale()
  const en = locale === 'en'
  const pathname = usePathname()
  // The contact band right above already shows the address.
  const banded = viewMode === 'human' &&
    (['/work', '/next', '/about'].includes(pathname) || Boolean(getProjectBySlug(pathname.replace(/^\/work\//, ''))))

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.left}>
          <div className={styles.name}>{person.fullName}</div>
          <div className={styles.meta}>
            {pick(person.location, locale)}
            {!banded && <> · <a href={`mailto:${person.email}`}>{person.email}</a></>}
          </div>
        </div>

        <nav className={styles.links} aria-label={en ? 'Footer' : 'Subsol'}>
          <Link onClick={() => setViewMode('human')} href="/">{pick(ui.nav.home, locale)}</Link>
          <Link onClick={() => setViewMode('human')} href="/work">{pick(ui.nav.work, locale)}</Link>
          <Link onClick={() => setViewMode('human')} href="/next">{pick(ui.nav.next, locale)}</Link>
          <Link onClick={() => setViewMode('human')} href="/about">{pick(ui.nav.about, locale)}</Link>
          {person.links.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
              {l.label} ↗
            </a>
          ))}
          <button type="button" onClick={() => setCmdOpen(true)} aria-haspopup="dialog">{en ? 'Search' : 'Caută'}</button>
          <button type="button" onClick={toggleMarkdown}>
            {viewMode === 'agent' ? (en ? 'Back to the site' : 'Înapoi la site') : 'Markdown'}
          </button>
        </nav>
      </div>
    </footer>
  )
}
