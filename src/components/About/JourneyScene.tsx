'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Fragment } from 'react'
import { journey } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import JourneyClip from './JourneyClip'
import { PORTRAIT } from './journeyCinemaMath'
import { stillProps } from './journeyStill'
import { LAST_STOP } from './journeyTerrain'
import { useJourneyWorld } from './useJourneyWorld'
import styles from './JourneyScene.module.css'

const YEARS = `${journey.chapters[0].when} → ${journey.chapters[journey.chapters.length - 1].when}`

// Browsers may break a line after any hyphen, which leaves "s-" or "Cluj-" hanging on a narrow
// screen. An invisible word joiner after it keeps the word together.
const whole = (text: string) => text.replace(/-(?=\p{L})/gu, '-\u2060')

// Cut at its dots, so a line that has to wrap does it between two facts.
const parts = (fact: string) => fact.split(/\s·\s/).map((part, i, all) => (i < all.length - 1 ? `${part}\u00a0·` : part))

// A frame of the scene that stands in for it until it runs.
function Still({ index, first = false }: { index: number; first?: boolean }) {
  const { src, sizes, wide, tall } = stillProps(index)
  return (
    <picture>
      <source media={PORTRAIT} sizes={sizes} srcSet={tall} />
      {/* A plain img: two crops of one picture need <picture>. */}
      <img src={src} srcSet={wide} sizes={sizes} alt="" decoding="async" fetchPriority={first ? 'high' : undefined} />
    </picture>
  )
}

export default function JourneyScene() {
  const { locale } = useLocale()
  const en = locale === 'en'
  const { scene, chapters, canvas, hudAltRef, spineDotRef, tickRefs, live, still } = useJourneyWorld(en)

  const jumpToChapter = (chapterIndex: number) => {
    const list = chapters.current
    if (!list) return
    const target = list.querySelectorAll('article')[chapterIndex] as HTMLElement | undefined
    if (!target) return
    const r = target.getBoundingClientRect()
    const top = Math.max(0, window.scrollY + r.top + r.height / 2 - window.innerHeight / 2)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top, behavior: reduce ? 'instant' : 'smooth' })
  }

  return (
    <section ref={scene} id="journey" className={styles.scene} aria-labelledby="journey-title" data-live={live || undefined}>
      <div className={styles.stage} aria-hidden="true">
        <div className={styles.plate}>
          {/* A reload halfway up the mountain should wait on that place, not on the valley. */}
          <Still index={0} first />
          {still > 0 && <Still key={still} index={still} />}
        </div>
        <canvas ref={canvas} className={styles.world} />
        <p className={styles.altitude}>
          <span>{en ? 'Altitude' : 'Altitudine'}</span>
          <span ref={hudAltRef}>720 m</span>
        </p>
      </div>

      <div className={styles.spineRail}>
        <nav className={styles.spine} aria-label={en ? 'Years of the journey' : 'Anii drumului'}>
          <span className={styles.spineTrack} aria-hidden="true">
            <span ref={spineDotRef} className={styles.spineDot} />
          </span>
          {journey.chapters.map((chapter, i) => (
            <button
              key={chapter.id}
              ref={(node) => { tickRefs.current[i] = node }}
              type="button"
              onClick={() => jumpToChapter(i)}
              aria-label={en ? `Jump to ${chapter.when}` : `Sari la ${chapter.when}`}
              className={styles.spineTick}
              // Same scale as the dot, which runs from the opening (0) to the last stop.
              style={{ bottom: `${((i + 1) / LAST_STOP) * 100}%` }}
            >
              <span>{chapter.when}</span>
              <i aria-hidden="true" />
            </button>
          ))}
        </nav>
      </div>

      <div ref={chapters} className={styles.chapters}>
        <header className={styles.opening}>
          <div className={styles.openingText}>
            <p className={styles.years}>{YEARS}</p>
            <h1 id="journey-title">{pick(journey.heading, locale)}</h1>
            <p>{pick(journey.subtitle, locale)}</p>
          </div>
        </header>
        {journey.chapters.map((chapter) => (
          <article key={chapter.id} className={styles.chapter}>
            <div className={styles.card}>
              <p className={styles.meta}>
                <b>{chapter.when}</b>
                <span>{whole(pick(chapter.place, locale))}</span>
                {chapter.turn && (
                  <span className={styles.turn} data-turn={chapter.turn}>
                    <i aria-hidden="true">{chapter.turn === 'up' ? '▲' : '▼'}</i>
                    {pick(journey.turns[chapter.turn], locale)}
                  </span>
                )}
              </p>
              <h2>{pick(chapter.title, locale)}</h2>
              {pick(chapter.body, locale).map((paragraph) => (
                <p key={paragraph} className={styles.body}>{whole(paragraph)}</p>
              ))}
              {chapter.fact && (
                <p className={styles.fact}>
                  {parts(whole(pick(chapter.fact, locale))).map((part) => (
                    <Fragment key={part}><span>{part}</span> </Fragment>
                  ))}
                </p>
              )}
              {chapter.link && (
                <Link href={chapter.link.href} className={styles.link}>
                  {pick(chapter.link.label, locale)}&nbsp;
                  <span aria-hidden="true">{chapter.link.href.includes('#') ? '↓' : '→'}</span>
                </Link>
              )}
            </div>
            {chapter.media && (
              <div className={styles.media} data-count={chapter.media.length}>
                {chapter.media.map((item) => (
                  <figure key={item.src} className={styles.photo} data-wide={item.width > item.height || undefined}>
                    {item.kind === 'clip' && item.poster ? (
                      <JourneyClip
                        src={item.src}
                        poster={item.poster}
                        width={item.width}
                        height={item.height}
                        label={pick(item.alt, locale)}
                      />
                    ) : (
                      <Image
                        src={item.src}
                        alt={pick(item.alt, locale)}
                        width={item.width}
                        height={item.height}
                        sizes={item.width > item.height ? '(max-width: 900px) 260px, 340px' : '(max-width: 900px) 160px, 240px'}
                      />
                    )}
                    <figcaption>{whole(pick(item.caption, locale))}</figcaption>
                  </figure>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}
