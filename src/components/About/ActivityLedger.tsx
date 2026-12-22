'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { activities, type ActivityCategory } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'
import { pick, type Localized } from '@/i18n/types'
import styles from './AboutDossier.module.css'

type LedgerFilter = 'all' | 'arena' | 'volunteering' | 'award'

const say = (en: string, ro: string): Localized<string> => ({ en, ro })

const FILTERS: { id: LedgerFilter; label: Localized<string> }[] = [
  { id: 'all', label: say('All', 'Toate') },
  { id: 'arena', label: say('Hackathons & Contests', 'Hackathoane & Competiții') },
  { id: 'volunteering', label: say('Community & Volunteering', 'Comunitate & Voluntariat') },
  { id: 'award', label: say('Awards & Grants', 'Premii & Burse') },
]

const CATEGORY_LABEL: Record<ActivityCategory, Localized<string>> = {
  hackathon: say('Hackathon', 'Hackathon'),
  competition: say('Contest', 'Competiție'),
  volunteering: say('Community', 'Comunitate'),
  award: say('Award', 'Distincție'),
}

const PHOTOS: { src: string; caption: Localized<string>; alt: Localized<string> }[] = [
  {
    src: '/about/arena-hall.jpg',
    caption: say('Lab session', 'Sesiune de laborator'),
    alt: say('University lecture hall and laptop study session', 'Sală universitară și sesiune de lucru pe laptop'),
  },
  {
    src: '/about/arena-tech.jpg',
    caption: say('Engineering talks', 'Prezentări de inginerie'),
    alt: say(
      'Engineering conference auditorium talk on separation of concerns',
      'Auditoriu la conferință de inginerie software',
    ),
  },
  {
    src: '/projects/asmm-mimesiss/home.webp',
    caption: say('asmm.ro, live', 'asmm.ro, live'),
    alt: say(
      'ASMM medical student association homepage built for the community',
      'Pagina principală ASMM construită pentru comunitate',
    ),
  },
]

const matching = (filter: LedgerFilter) =>
  activities.filter(({ category }) => {
    if (filter === 'all') return true
    if (filter === 'arena') return category === 'hackathon' || category === 'competition'
    return category === filter
  })

export default function ActivityLedger() {
  const { locale } = useLocale()
  const [filter, setFilter] = useState<LedgerFilter>('all')
  const visible = matching(filter)

  return (
    <div>
      <div className={styles.photos}>
        {PHOTOS.map((photo) => (
          <figure key={photo.src}>
            <div className={styles.photoFrame}>
              <Image
                src={photo.src}
                alt={pick(photo.alt, locale)}
                fill
                sizes="(max-width: 820px) 100vw, (max-width: 1640px) 30vw, 480px"
                className={styles.cover}
              />
            </div>
            <figcaption className={styles.caption}>{pick(photo.caption, locale)}</figcaption>
          </figure>
        ))}
      </div>

      <div
        className={`${styles.filters} ${styles.ledgerFilters}`}
        role="group"
        aria-label={pick(say('Filter activities', 'Filtrează activitățile'), locale)}
      >
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={styles.filter}
          >
            {pick(item.label, locale)} <span>{matching(item.id).length}</span>
          </button>
        ))}
      </div>
      <p className={styles.srOnly} role="status">
        {pick(say(`Entries shown: ${visible.length}`, `Intrări afișate: ${visible.length}`), locale)}
      </p>

      <div className={styles.ledger}>
        {visible.map((entry) => (
          <article key={entry.id} className={styles.entry}>
            <p className={styles.entryMeta}>
              <span>{entry.year}</span>
              <span>{pick(CATEGORY_LABEL[entry.category], locale)}</span>
            </p>

            <div className={styles.entryBody}>
              <h3 className={styles.entryTitle}>{pick(entry.title, locale)}</h3>
              <p className={styles.entryRole}>{pick(entry.role, locale)}</p>
              <p className={styles.entrySummary}>{pick(entry.summary, locale)}</p>
              <ul className={styles.entryTags}>
                {entry.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            </div>

            <div className={styles.entryOutcome}>
              <p className={styles.entryResult}>{pick(entry.result, locale)}</p>
              <p className={styles.entryScope}>{pick(entry.scope, locale)}</p>
              {entry.projectSlug && (
                <Link href={`/work/${entry.projectSlug}`} className={styles.link}>
                  {pick(say('Inspect project', 'Vezi proiectul'), locale)}
                  <span className={styles.srOnly}>: {pick(entry.title, locale)}</span> →
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
