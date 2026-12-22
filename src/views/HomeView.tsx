'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { homeSentence, homeStats, person, type ReelGroup } from '@/content'
import { useSiteExperience } from '@/components/Reactive/SiteExperienceContext'
import ReelRing from '@/components/Reel/ReelRing'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import styles from './Home.module.css'

export default function HomeView() {
  const { locale } = useLocale()
  const { setCmdOpen } = useSiteExperience()
  const [focus, setFocus] = useState<ReelGroup>()

  // Following a phrase hides this page before the pointer leaves it: without this the
  // other cards are still faded when the visitor comes back.
  useEffect(() => () => setFocus(undefined), [])

  return (
    <div className={styles.home}>
      <div className={styles.stage}>
        <ReelRing focus={focus} />
      </div>
      <div className={`container ${styles.below}`}>
        <h1 className={styles.sentence}>
          {pick(homeSentence, locale).map((part) => {
            if (!part.href) return part.text
            return (
              <Link
                key={part.href}
                href={part.href}
                className={styles.choice}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') setFocus(part.group) }}
                onPointerLeave={() => setFocus(undefined)}
                onFocus={(e) => { if (e.target.matches(':focus-visible')) setFocus(part.group) }}
                onBlur={() => setFocus(undefined)}
              >
                {part.text}
              </Link>
            )
          })}
        </h1>
        <div className={styles.side}>
          <dl className={styles.meta}>
            {homeStats.map((stat) => (
              <div key={stat.label.en}>
                <dt>{pick(stat.label, locale)}</dt>
                <dd>{pick(stat.value, locale)}</dd>
              </div>
            ))}
          </dl>
          {/* The homepage has no footer, so the ways to get in touch are here. */}
          <p className={styles.contact}>
            <a href={`mailto:${person.email}`}>Email</a>
            {person.links.filter(({ label }) => label !== 'World Athletics').map((link) => (
              <a key={link.label} href={link.href} target="_blank" rel="noreferrer">{link.label} ↗</a>
            ))}
            <button type="button" aria-haspopup="dialog" onClick={() => setCmdOpen(true)}>{locale === 'en' ? 'Search' : 'Caută'}</button>
          </p>
        </div>
      </div>
    </div>
  )
}
