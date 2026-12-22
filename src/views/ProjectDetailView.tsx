'use client'

import Link from 'next/link'
import { projects, ui, type Project } from '@/content'
import ContactBand from '@/components/ContactBand/ContactBand'
import ProjectMedia from '@/components/ProjectMedia/ProjectMedia'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import styles from './Views.module.css'

// A project page stays short: what it is, the screens, the numbers. The full write-up lives in the repository.
export default function ProjectDetailView({ project }: { project: Project }) {
  const { locale } = useLocale()
  const en = locale === 'en'
  const shots = [project.cover, ...project.gallery].filter((shot) => shot.exists)
  const phones = shots.length > 0 && shots.every((shot) => shot.frame === 'phone')
  const position = projects.findIndex((p) => p.slug === project.slug)
  const previous = projects.at(position - 1)
  const next = projects[(position + 1) % projects.length]

  return (
    <>
      <article className="container">
        <header className={styles.projectHeader}>
          <Link href="/work" className={styles.backLink}>
            {pick(ui.common.backToWork, locale)}
          </Link>
          <div className={styles.headerMain}>
            <p className="sectionKicker">{pick(project.kicker, locale)}</p>
            <h1 className={styles.projectName}>{project.name}</h1>
            <p className={styles.projectPitch}>{pick(project.pitch, locale)}</p>
            <div className={styles.projectLinks}>
              {project.repoUrl && (
                <a href={project.repoUrl.href} target="_blank" rel="noreferrer" className="buttonPrimary">
                  {pick(project.repoNote ?? ui.common.readOnGithub, locale)} ↗
                </a>
              )}
              {project.liveUrl && (
                <a
                  href={project.liveUrl.href}
                  target="_blank"
                  rel="noreferrer"
                  className={project.repoUrl ? 'button' : 'buttonPrimary'}
                >
                  {project.liveUrl.label} ↗
                </a>
              )}
              {project.demoId && (
                <Link href={`/work?demo=${project.demoId}#lab`} className="button">
                  {project.demoId === 'dermalens' ? pick(ui.work.demoSoon, locale) : pick(ui.work.tryDemo, locale)}
                </Link>
              )}
            </div>
          </div>
          <dl className={styles.projectFacts}>
            <div>
              <dt>{pick(ui.common.role, locale)}</dt>
              <dd>{pick(project.role, locale)}</dd>
            </div>
            <div>
              <dt>{pick(ui.common.period, locale)}</dt>
              <dd>{en ? project.year : (project.yearRo ?? project.year)}</dd>
            </div>
            <div>
              <dt>{pick(ui.common.status, locale)}</dt>
              <dd>{pick(project.status, locale)}</dd>
            </div>
          </dl>
        </header>

        {shots.length > 0 && (
          <section className={phones ? styles.phoneGrid : styles.galleryGrid} aria-label={pick(ui.common.galleryTitle, locale)}>
            {shots.map((shot, index) => (
              <div key={shot.src} className={`${styles.shot} ${!phones && (shot.wide ?? index === 0) ? styles.shotWide : ''}`}>
                <ProjectMedia item={shot} priority={index === 0} eager={index < (phones ? 4 : 2)} />
                {/* These screens are full of small text, so each one also opens at its own size. */}
                <a
                  href={shot.src}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.shotLink}
                  aria-label={`${en ? 'Open full size' : 'Deschide la dimensiune completă'}: ${pick(shot.alt, locale)}`}
                />
              </div>
            ))}
          </section>
        )}

        <section className={styles.results}>
          <div>
            <h2>{pick(ui.common.metricsTitle, locale)}</h2>
            <h3 className={`mono ${styles.stackTitle}`}>{en ? 'Built with' : 'Construit cu'}</h3>
            <ul className={styles.stack}>
              {project.stack.map((tool) => (
                <li key={tool}>{tool}</li>
              ))}
            </ul>
          </div>
          <dl className={styles.metrics}>
            {project.metrics.map((metric) => (
              <div key={metric.label.en}>
                <dt>{pick(metric.label, locale)}</dt>
                <dd className={`num ${styles.metricValue}`}>{en ? metric.value : (metric.valueRo ?? metric.value)}</dd>
                {metric.note && <dd className={styles.metricNote}>{pick(metric.note, locale)}</dd>}
              </div>
            ))}
          </dl>
        </section>

        {previous && next && next.slug !== project.slug && (
          <nav className={styles.neighbours} aria-label={en ? 'Other projects' : 'Alte proiecte'}>
            <Link href={`/work/${previous.slug}`}>
              <span>← {en ? 'Previous project' : 'Proiectul anterior'}</span>
              <strong>{previous.name}</strong>
              <em>{pick(previous.kicker, locale)}</em>
            </Link>
            <Link href={`/work/${next.slug}`}>
              <span>{en ? 'Next project' : 'Proiectul următor'} →</span>
              <strong>{next.name}</strong>
              <em>{pick(next.kicker, locale)}</em>
            </Link>
          </nav>
        )}
      </article>
      <ContactBand />
    </>
  )
}
