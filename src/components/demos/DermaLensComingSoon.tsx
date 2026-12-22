'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import { figures, phases } from './dermalens'
import styles from './Demos.module.css'

const REPO = 'https://github.com/DariusCornescu/DermaLens'

export default function DermaLensComingSoon() {
  const { locale } = useLocale()
  const t = (en: string, ro: string) => pick({ en, ro }, locale)
  const [phaseId, setPhaseId] = useState('v2-seg')
  const [figureId, setFigureId] = useState('multi')

  const phase = phases.find((item) => item.id === phaseId) ?? phases[0]
  const figure = figures.find((item) => item.id === figureId) ?? figures[0]

  return (
    <div className={styles.derma}>
      <div className={styles.dermaHead}>
        <h3>{t('What DermaLens has measured so far', 'Ce a măsurat DermaLens până acum')}</h3>
        <p>
          {t(
            'The model does not run on this site yet. These are the results measured so far and real figures from the data audit.',
            'Modelul nu rulează încă pe acest site. Acestea sunt rezultatele măsurate până acum și figuri reale din auditul de date.',
          )}
        </p>
      </div>

      <div className={styles.dermaGrid}>
        <div className={styles.column}>
          <h4>{t('Results by phase', 'Rezultate pe faze')}</h4>
          <div className={styles.phases} role="group" aria-label={t('DermaLens phases', 'Fazele DermaLens')}>
            {phases.map((item) => (
              <button key={item.id} type="button" aria-pressed={item.id === phase.id} onClick={() => setPhaseId(item.id)} className={styles.phase}>
                <span>{pick(item.tag, locale)}</span>
                <b>{pick(item.metric, locale)}</b>
              </button>
            ))}
          </div>
          {/* All three share one cell, so the tallest sets the height and nothing below moves. */}
          <div className={styles.details}>
            {phases.map((item) => (
              <div key={item.id} className={item.id === phase.id ? undefined : styles.away}>
                <h5>{pick(item.title, locale)}</h5>
                <ul>{pick(item.points, locale).map((point) => <li key={point}>{point}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.column}>
          <h4>{t('Figures from the audit', 'Figuri din audit')}</h4>
          <div className={styles.figures} role="group" aria-label={t('Audit figures', 'Figuri de audit')}>
            {figures.map((item) => (
              <button key={item.id} type="button" aria-pressed={item.id === figure.id} onClick={() => setFigureId(item.id)}>
                {pick(item.label, locale)}
              </button>
            ))}
          </div>
          <figure className={styles.figure}>
            <div className={styles.frame}>
              <Image key={figure.id} src={figure.src} alt={pick(figure.alt, locale)} fill sizes="(max-width: 980px) 90vw, 700px" />
            </div>
            <figcaption>{pick(figure.alt, locale)}</figcaption>
          </figure>
          <p className={styles.dermaLinks}>
            <Link href="/work/dermalens">{t('Case study', 'Studiu de caz')} →</Link>
            <a href={REPO} target="_blank" rel="noopener noreferrer">{t('v1 code on GitHub', 'Codul v1 pe GitHub')} ↗</a>
          </p>
        </div>
      </div>
    </div>
  )
}
