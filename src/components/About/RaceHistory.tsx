'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { meets, races, recordRaces, seconds, type Race } from '@/content/races'
import { useLocale } from '@/i18n/LocaleContext'
import { pick, type Locale, type Localized } from '@/i18n/types'
import dossier from './AboutDossier.module.css'
import styles from './RaceHistory.module.css'

const say = (en: string, ro: string): Localized<string> => ({ en, ro })

const EVENTS = [
  { event: '60 m', metres: 60 },
  { event: '100 m', metres: 100 },
  { event: '200 m', metres: 200 },
] as const

const RUN_MS = 1900
const YEARS = [...new Set(races.map((race) => race.date.slice(0, 4)))]
const RECORDS = new Set(EVENTS.flatMap(({ event }) => recordRaces(event)))

const decimal = (value: string, locale: Locale) => (locale === 'ro' ? value.replace('.', ',') : value)

const localDate = (date: string, locale: Locale, year = true) =>
  new Date(date).toLocaleDateString(locale === 'ro' ? 'ro-RO' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
    timeZone: 'UTC',
  })

// "20–21 Jul", or "30 Jun – 1 Jul" when a meet runs into the next month.
const localDays = (first: string, last: string, locale: Locale) => {
  if (first === last) return localDate(first, locale, false)
  if (first.slice(0, 7) === last.slice(0, 7)) return `${Number(first.slice(8))}–${localDate(last, locale, false)}`
  return `${localDate(first, locale, false)} – ${localDate(last, locale, false)}`
}

const localWind = (wind: number, locale: Locale) =>
  decimal(`${wind > 0 ? '+' : wind < 0 ? '−' : ''}${Math.abs(wind).toFixed(1)}`, locale)

// "Final, heat 2 · 4th": a place inside one heat must not read as a place in the championship.
const outcome = (race: Race, locale: Locale) => {
  const [, code, heat] = /^([A-Z]+)(\d*)$/.exec(race.round) ?? []
  const names: Record<string, Localized<string>> = { F: say('Final', 'Finală'), SF: say('Semi-final', 'Semifinală'), ER: say('Elimination round', 'Rundă eliminatorie') }
  const series = `${pick(say('heat', 'seria'), locale)} ${heat}`
  const indoor = race.event.endsWith(' indoor') ? `, ${pick(say('indoor', 'în sală'), locale)}` : ''
  const round =
    code === 'H'
      ? series[0].toUpperCase() + series.slice(1)
      : `${names[code] ? pick(names[code], locale) : race.round}${heat ? `, ${series}` : ''}`
  if (!race.place) return round + indoor
  const ending = ['th', 'st', 'nd', 'rd'][race.place] ?? 'th'
  return `${round}${indoor} · ${locale === 'ro' ? `locul\u00a0${race.place}` : `${race.place}${ending}`}`
}

export default function RaceHistory() {
  const { locale } = useLocale()
  const [chosen, setChosen] = useState(1)
  const [year, setYear] = useState(YEARS[0])
  // Counts the replays; 0 is the finished picture, which is also what loads without scripts.
  const [run, setRun] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const clock = useRef<HTMLSpanElement>(null)

  const { event, metres } = EVENTS[chosen]
  const lanes = recordRaces(event)
  const best = seconds(lanes[lanes.length - 1].mark)
  // How far each race is from the line when the fastest one gets there, at its average speed.
  const behind = (race: Race) => metres * (1 - best / seconds(race.mark))
  const step = behind(lanes[0]) < 2 ? 0.5 : 1
  const stretch = Math.ceil((behind(lanes[0]) * 1.35) / step) * step
  const marks = Array.from({ length: Math.round(stretch / step) - 1 }, (_, i) => (i + 1) * step)

  useEffect(() => {
    const el = track.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        setRun((count) => count + 1)
      },
      { threshold: 0.6 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // The clock covers the same last metres as the lanes, slowed down.
  useEffect(() => {
    const node = clock.current
    if (!node) return
    const write = (time: number) => {
      node.textContent = decimal(time.toFixed(2), locale)
    }
    write(best)
    if (!run || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lead = (stretch / metres) * best
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const part = Math.min(1, Math.max(0, (now - start) / RUN_MS))
      write(best - lead * (1 - part))
      if (part < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [run, best, stretch, metres, locale])

  const shown = races.filter((race) => race.date.startsWith(year))
  const byMeet = [...Map.groupBy(shown, (race) => `${race.meet} ${race.city}`).values()]

  return (
    <div className={styles.wrap}>
      <div>
        <div className={dossier.head}>
          <h3 className={dossier.heading}>{pick(say('Me against me', 'Eu contra mine'), locale)}</h3>
          <div className={dossier.filters} role="group" aria-label={pick(say('Choose an event', 'Alege proba'), locale)}>
            {EVENTS.map((item, i) => (
              <button
                key={item.event}
                type="button"
                aria-pressed={i === chosen}
                className={dossier.filter}
                onClick={() => {
                  setChosen(i)
                  setRun((count) => count + 1)
                }}
              >
                {item.event}
              </button>
            ))}
          </div>
        </div>
        <p className={styles.intro}>
          {pick(
            say(
              'My records since 2021, lined up in one race. The fastest is on the finish line; the others are where they would be at that moment.',
              'Recordurile mele din 2021 încoace, puse în aceeași cursă. Cel mai bun e pe linia de sosire, iar celelalte sunt acolo unde ar fi în acel moment.',
            ),
            locale,
          )}
        </p>

        <div ref={track}>
          <ol key={`${event}-${run}`} className={styles.lanes} data-run={run > 0 || undefined}>
            {lanes.map((race, i) => {
              const gap = behind(race)
              const first = i === lanes.length - 1
              return (
                <li key={race.date + race.round} className={styles.lane} data-first={first || undefined}>
                  <p className={styles.who}>
                    <strong>{decimal(race.mark, locale)}</strong>
                    <span>
                      {localDate(race.date, locale)}
                      <small>{race.city}</small>
                    </span>
                  </p>
                  <div className={styles.surface}>
                    <span className={styles.number} aria-hidden="true">{i + 1}</span>
                    <div
                      className={styles.runner}
                      data-ahead={gap / stretch > 0.45 || undefined}
                      style={{ '--gap': `${(gap / stretch) * -100}%` } as CSSProperties}
                    >
                      <span>
                        {first
                          ? pick(say('Personal best', 'Record personal'), locale)
                          : `${decimal(gap.toFixed(1), locale)} m ${pick(say('behind', 'în urmă'), locale)}`}
                      </span>
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
          <div className={styles.metres} aria-hidden="true">
            {marks.map((mark) => (
              <span key={mark} style={{ right: `${(mark / stretch) * 100}%` }}>{decimal(String(mark), locale)} m</span>
            ))}
            <b>{pick(say('Finish', 'Sosire'), locale)}</b>
          </div>
        </div>

        <div className={styles.foot}>
          <p className={dossier.caption}>
            {pick(
              say(
                `The last ${stretch} metres of ${event}, worked out from average speed.`,
                `Ultimii ${decimal(String(stretch), 'ro')} metri din ${event}, calculați din viteza medie.`,
              ),
              locale,
            )}
          </p>
          <p className={styles.replay}>
            <span ref={clock} className={styles.clock} aria-hidden="true">{decimal(best.toFixed(2), locale)}</span>
            <button type="button" className={dossier.filter} onClick={() => setRun((count) => count + 1)}>
              {pick(say('Run it again', 'Reia cursa'), locale)}
            </button>
          </p>
        </div>
      </div>

      <div>
        <div className={dossier.head}>
          <h3 className={dossier.heading}>
            {pick(say(`All ${races.length} official times`, `Toți cei ${races.length} de timpi oficiali`), locale)}
          </h3>
          <div className={dossier.filters} role="group" aria-label={pick(say('Choose a season', 'Alege sezonul'), locale)}>
            {YEARS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={item === year}
                className={dossier.filter}
                onClick={() => setYear(item)}
              >
                {item} <span>{races.filter((race) => race.date.startsWith(item)).length}</span>
              </button>
            ))}
          </div>
        </div>
        <ul className={styles.sheet}>
          {byMeet.map((list) => {
            const [{ meet, city }] = list
            return (
              <li key={`${meet}-${city}`} className={styles.meet}>
                <h4>{pick(meets[meet], locale)}</h4>
                <p>
                  {city}, {localDays(list[list.length - 1].date, list[0].date, locale)}
                </p>
                <ul>
                  {[...list].reverse().map((race) => (
                    <li key={race.date + race.event + race.round}>
                      <span>{race.event.replace(' indoor', '')}</span>
                      <strong>
                        {decimal(race.mark, locale)}
                        {race.wind !== undefined && (
                          <small>
                            <span className={dossier.srOnly}>{pick(say('wind', 'vânt'), locale)} </span>
                            {localWind(race.wind, locale)}
                          </small>
                        )}
                      </strong>
                      <span>{outcome(race, locale)}</span>
                      {RECORDS.has(race) && (
                        <em>{pick(say('New best', 'Record nou'), locale)}</em>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            )
          })}
        </ul>
        <p className={dossier.caption}>
          {pick(
            say(
              'From the World Athletics profile, checked 21 December 2026. It starts in 2021. The small number is the wind in m/s; above +2.0 a time does not count as a record.',
              'Din profilul World Athletics, verificat pe 21 decembrie 2026. Începe din 2021. Numărul mic e vântul, în m/s; peste +2,0 un timp nu contează ca record.',
            ),
            locale,
          )}
        </p>
      </div>
    </div>
  )
}
