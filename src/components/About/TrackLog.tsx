'use client'

import Image from 'next/image'
import { useState, type CSSProperties } from 'react'
import { athletics, type HonourScope } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'
import { pick, type Locale, type Localized } from '@/i18n/types'
import RaceHistory from './RaceHistory'
import styles from './AboutDossier.module.css'

type HonourFilter = 'all' | HonourScope

const say = (en: string, ro: string): Localized<string> => ({ en, ro })

const HONOUR_FILTERS: { id: HonourFilter; label: Localized<string> }[] = [
  { id: 'all', label: say('All', 'Toate') },
  { id: 'podium', label: say('Podiums & Titles', 'Podiumuri & Titluri') },
  { id: 'intl-senior', label: say('International & Senior', 'Internațional & Seniori') },
  { id: 'award', label: say('Awards', 'Distincții') },
]

const ERA_ALT: Record<string, Localized<string>> = {
  'css-ploiesti': say('Three medallists on a podium in București', 'Trei medaliați pe podium la București'),
  'romania-u20': say(
    'The four Romania U20 relay runners wearing their medals in Denizli',
    'Cei patru alergători ai ștafetei României U20, cu medaliile la gât, la Denizli',
  ),
  'csu-cluj': say('Church tower in Cluj-Napoca lit up at night', 'Turnul bisericii din Cluj-Napoca, luminat noaptea'),
}

// Where each runner's chest sits in the photo: a finish is read at the torso, so the line stops there.
const TORSO_PCT = [8, 27.2, 48.9, 68.1, 71.8]

const RO_MONTHS: Record<string, string> = { Mar: 'mar.', Jun: 'iun.', Jul: 'iul.' }

const localDate = (date: string, locale: Locale) =>
  locale === 'ro' ? date.replace(/[A-Z][a-z]{2}/, (month) => RO_MONTHS[month] ?? month) : date

const localPlace = (place: string, locale: Locale) => {
  if (locale === 'en') return place
  return place === 'Award' ? 'Distincție' : `Locul ${parseInt(place, 10)}`
}

const localMark = (mark: string, locale: Locale) => (locale === 'ro' ? mark.replace('.', ',') : mark)

const MEDAL: Record<string, string | undefined> = {
  '1st': styles.gold,
  '2nd': styles.silver,
  '3rd': styles.bronze,
}

const matching = (filter: HonourFilter) =>
  filter === 'all' ? athletics.honours : athletics.honours.filter((item) => item.scopes.includes(filter))

export default function TrackLog() {
  const { locale } = useLocale()
  const [selected, setSelected] = useState(0)
  const [filter, setFilter] = useState<HonourFilter>('all')

  const bests = athletics.personalBests
  const active = bests[selected] ?? bests[0]
  const waProfile = athletics.sources[0]
  const honours = matching(filter)
  const eventName = (best: (typeof bests)[number]) =>
    best.setting ? `${best.event} (${pick(best.setting, locale)})` : best.event

  return (
    <div className={styles.stack}>
      <div>
        <div className={styles.head}>
          <h3 className={styles.heading}>{pick(say('Personal bests', 'Recorduri personale'), locale)}</h3>
          {waProfile && (
            <a href={waProfile.href} target="_blank" rel="noopener noreferrer" className={styles.link}>
              World Athletics #{athletics.worldAthleticsId} ↗
            </a>
          )}
        </div>

        <div className={styles.finish}>
          <figure className={styles.finishPhoto}>
            <div className={styles.finishFrame}>
              <Image
                src="/about/photofinish.jpg"
                alt={pick(
                  say(
                    'Photo finish of an indoor sprint: five runners stretched across the finish line',
                    'Foto-finiș de la un sprint în sală: cinci alergători surprinși pe linia de sosire',
                  ),
                  locale,
                )}
                fill
                sizes="(max-width: 900px) 100vw, 860px"
                className={styles.cover}
              />
              <div
                className={styles.finishLine}
                style={{ '--line-x': `${TORSO_PCT[selected] ?? 50}%` } as CSSProperties}
                aria-hidden="true"
              />
            </div>
            <figcaption className={styles.caption}>
              {pick(
                say(
                  'Indoor sprint photo finish, from the archive. The times listed here come from different races.',
                  'Foto-finiș de la un sprint în sală, din arhivă. Timpii de aici sunt din curse diferite.',
                ),
                locale,
              )}
            </figcaption>
          </figure>

          <fieldset className={styles.bests}>
            <legend className={styles.srOnly}>
              {pick(say('Choose a personal best', 'Alege un record personal'), locale)}
            </legend>
            {bests.map((best, index) => (
              <label key={best.event} className={styles.best}>
                <input
                  type="radio"
                  name="personal-best"
                  className={styles.srOnly}
                  checked={index === selected}
                  onChange={() => setSelected(index)}
                />
                <span className={styles.bestText}>
                  <span className={styles.bestEvent}>{eventName(best)}</span>
                  <span className={styles.bestTag}>{pick(best.tag, locale)}</span>
                </span>
                <span className={styles.bestMark}>
                  {localMark(best.mark, locale)}
                  {!best.mark.includes(':') && <small> s</small>}
                </span>
              </label>
            ))}
          </fieldset>

          <div className={styles.detail} aria-live="polite">
            <p className={styles.detailWhere}>
              <span className={styles.srOnly}>{eventName(active)}: </span>
              {pick(active.where, locale)}
              <span className={styles.detailDate}>{localDate(active.date, locale)}</span>
            </p>
            <p className={styles.detailText}>{pick(active.detail, locale)}</p>
          </div>
        </div>
      </div>

      <RaceHistory />

      <div>
        <div className={styles.head}>
          <h3 className={styles.heading}>{pick(say('Clubs & career', 'Cluburi & parcurs'), locale)}</h3>
        </div>
        <div className={styles.eras}>
          {athletics.eras.map((era) => (
            <article key={era.id}>
              <div className={styles.eraPhoto}>
                <Image
                  src={era.image}
                  alt={pick(ERA_ALT[era.id] ?? era.org, locale)}
                  fill
                  sizes="(max-width: 820px) 100vw, (max-width: 1640px) 30vw, 480px"
                  className={styles.cover}
                />
              </div>
              <div className={styles.eraTitle}>
                <h4>{pick(era.org, locale)}</h4>
                <span>{era.period}</span>
              </div>
              <p className={styles.eraNote}>{pick(era.note, locale)}</p>
            </article>
          ))}
        </div>
      </div>

      <div>
        <div className={styles.head}>
          <h3 className={styles.heading} id="honours-title">
            {pick(say('Honours & results', 'Palmares & rezultate'), locale)}
          </h3>
          <div
            className={styles.filters}
            role="group"
            aria-label={pick(say('Filter athletics honours', 'Filtrează palmaresul'), locale)}
          >
            {HONOUR_FILTERS.map((item) => (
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
        </div>
        <p className={styles.srOnly} role="status">
          {pick(say(`Results shown: ${honours.length}`, `Rezultate afișate: ${honours.length}`), locale)}
        </p>

        {/* Explicit roles: on phones the rows become grids, which can drop native table semantics. */}
        <table className={styles.results} role="table" aria-labelledby="honours-title">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">{pick(say('Place', 'Loc'), locale)}</th>
              <th role="columnheader" scope="col">{pick(say('Event', 'Probă'), locale)}</th>
              <th role="columnheader" scope="col">{pick(say('Time', 'Timp'), locale)}</th>
              <th role="columnheader" scope="col">{pick(say('Competition', 'Competiție'), locale)}</th>
              <th role="columnheader" scope="col">{pick(say('Year', 'An'), locale)}</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {honours.map((honour) => (
              <tr role="row" key={`${honour.year}-${honour.event}-${honour.competition.en}`}>
                <td role="cell" className={`${styles.place} ${MEDAL[honour.place] ?? ''}`}>
                  {localPlace(honour.place, locale)}
                </td>
                <td role="cell" className={styles.event}>{honour.event}</td>
                <td role="cell" className={styles.time}>
                  {honour.mark ? (
                    localMark(honour.mark, locale)
                  ) : (
                    <>
                      <span aria-hidden="true">–</span>
                      <span className={styles.srOnly}>{pick(say('no time listed', 'fără timp'), locale)}</span>
                    </>
                  )}
                </td>
                <td role="cell" className={styles.competition}>{pick(honour.competition, locale)}</td>
                <td role="cell" className={styles.year}>{honour.year}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className={styles.sources}>
          <span id="honours-sources">{pick(say('Sources', 'Surse'), locale)}</span>
          <ul aria-labelledby="honours-sources">
            {athletics.sources.map((source) => (
              <li key={source.href}>
                <a href={source.href} target="_blank" rel="noopener noreferrer" className={styles.link}>
                  {pick(source.label, locale)} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
