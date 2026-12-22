'use client'

import { memo, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { useLocale } from '@/i18n/LocaleContext'
import { FALLBACK_GITHUB_ACTIVITY } from '@/lib/github/fallback'
import { formatDateStamp, type GitHubActivityPayload, type GitHubContributionDay } from '@/lib/github/parse'
import styles from './GitHubTelemetry.module.css'

const WEEKS = 22
const WEEKS_NARROW = 16

// Whole Sunday-first columns ending today: rows stay weekdays, and fresh data keeps the grid the same size.
function lastWeeks(days: GitHubContributionDay[], weeks: number) {
  const last = days.at(-1)
  if (!last) return days
  const weekday = new Date(`${last.date}T00:00:00Z`).getUTCDay()
  return days.slice(-((weeks - 1) * 7 + weekday + 1))
}

// Memoised so that hovering a day does not re-render all 154 of them.
const Cells = memo(function Cells({ days }: { days: GitHubContributionDay[] }) {
  const narrowFrom = days.length - lastWeeks(days, WEEKS_NARROW).length
  return days.map((day, index) => (
    <span
      key={day.date}
      data-day={index}
      data-lv={day.level}
      className={index < narrowFrom ? `${styles.cell} ${styles.cellWide}` : styles.cell}
    />
  ))
})

// Day first, the way the race results below write their dates.
const stamp = (iso: string, locale: 'en' | 'ro') => {
  const [month, day] = formatDateStamp(iso, locale).split(' ')
  if (!day) return iso
  if (locale === 'en') return `${Number(day)} ${month[0]}${month.slice(1).toLowerCase()}`
  // "mai" is the whole word, the other months are cut short.
  return `${Number(day)} ${month.toLowerCase()}${month === 'MAI' ? '' : '.'}`
}

export default function GitHubTelemetry() {
  const { locale } = useLocale()
  const en = locale === 'en'
  const panel = useRef<HTMLElement>(null)
  const [data, setData] = useState<GitHubActivityPayload>(FALLBACK_GITHUB_ACTIVITY)
  const [hovered, setHovered] = useState<number | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const load = () =>
      fetch('/api/github', { signal: controller.signal })
        .then((res) => (res.ok ? (res.json() as Promise<GitHubActivityPayload>) : null))
        .then((payload) => {
          if (payload && Array.isArray(payload.days) && payload.days.length > 0) setData(payload)
        })
        .catch(() => {
          // The saved snapshot stays on screen.
        })

    // Waits until the panel is near, so it does not compete with the 3D scene while that loads.
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        void load()
      },
      { rootMargin: '1200px 0px' },
    )
    if (panel.current) observer.observe(panel.current)
    return () => {
      observer.disconnect()
      controller.abort()
    }
  }, [])

  const days = useMemo(() => lastWeeks(data.days, WEEKS), [data.days])
  // Grouped by hand: the server and the browser may not agree on Romanian number formatting.
  const total = String(data.totalContributions).replace(/\B(?=(\d{3})+(?!\d))/g, en ? ',' : '.')
  const day = hovered === null ? undefined : days[hovered]
  const span = `${stamp(days[0]?.date ?? '', locale)} – ${stamp(days.at(-1)?.date ?? '', locale)}`
  const updated = stamp(data.updatedAt.slice(0, 10), locale)
  const word = (count: number) => (en ? (count === 1 ? 'contribution' : 'contributions') : count === 1 ? 'contribuție' : 'contribuții')

  const onHover = (event: PointerEvent<HTMLDivElement>) => {
    const index = (event.target as HTMLElement).dataset.day
    setHovered(index === undefined ? null : Number(index))
  }

  return (
    <section
      ref={panel}
      className={styles.panel}
      aria-label={en ? `GitHub activity of ${data.username}` : `Activitatea GitHub a lui ${data.username}`}
    >
      <div className={styles.top}>
        <p className={styles.total}>
          <strong>{total}</strong> {en ? 'contributions in the last year' : 'contribuții în ultimul an'}
        </p>
        <a href={data.profileUrl} target="_blank" rel="noopener noreferrer" className={styles.handle}>
          @{data.username} ↗
        </a>
      </div>

      <div>
        <div
          className={styles.heatmap}
          role="img"
          aria-label={en ? `Contributions per day, ${span}` : `Contribuții pe zile, ${span}`}
          onPointerOver={onHover}
          onPointerLeave={() => setHovered(null)}
        >
          <Cells days={days} />
        </div>
        <p className={styles.note}>
          <span>
            {day
              ? `${stamp(day.date, locale)}: ${day.count} ${word(day.count)}`
              : `${data.publicRepos} ${en ? 'public repositories' : 'repo-uri publice'}`}
          </span>
          <span>
            {data.source === 'snapshot'
              ? `${en ? 'Saved' : 'Salvat'} ${updated}`
              : `${en ? 'Updated' : 'Actualizat'} ${updated}`}
          </span>
        </p>
      </div>

      <div>
        <div className={styles.langBar} aria-hidden="true">
          {data.languages.map((lang) => (
            <span key={lang.name} style={{ width: `${lang.pct}%`, background: lang.color }} />
          ))}
        </div>
        <ul className={styles.langs} aria-label={en ? 'Most used languages' : 'Cele mai folosite limbaje'}>
          {data.languages.map((lang) => (
            <li key={lang.name}>
              <i style={{ background: lang.color }} aria-hidden="true" />
              {lang.name === 'Other' && !en ? 'Altele' : lang.name} <b>{lang.pct}%</b>
            </li>
          ))}
        </ul>
      </div>

      <ul className={styles.repos} aria-label={en ? 'Recently pushed repositories' : 'Repository-uri actualizate recent'}>
        {data.recentRepos.map((repo) => (
          <li key={repo.name}>
            <a href={repo.url} target="_blank" rel="noopener noreferrer">
              <span>{repo.name}</span>
              <em>{repo.lang}</em>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
