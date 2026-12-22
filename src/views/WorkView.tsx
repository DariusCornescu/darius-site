'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useSyncExternalStore, type CSSProperties } from 'react'
import { milestones, projects, ui, type DemoId, type Project, type ProjectContribution } from '@/content'
import ContactBand from '@/components/ContactBand/ContactBand'
import InteractiveLab from '@/components/demos/InteractiveLab'
import { useLocale } from '@/i18n/LocaleContext'
import { pick, type Locale } from '@/i18n/types'
import styles from './Work.module.css'

// Shipped products are told in full. Research gets a smaller card.
const featured = projects.filter((p) => p.category !== 'ai')
const others = projects.filter((p) => p.category === 'ai')

// The research covers are dense screens and figure sheets, unreadable at card size.
// Each card shows cut-outs instead, measured in pixels of the cover: [x, y, width, height].
type CropSet = { size: [number, number]; rects: [number, number, number, number][] }
const crops: Record<string, CropSet> = {
  dermalens: {
    size: [1336, 754],
    rects: [
      [336, 0, 328, 246],
      [672, 0, 328, 246],
      [1008, 254, 328, 246],
      [0, 254, 328, 246],
      [336, 508, 328, 246],
      [672, 508, 328, 246],
    ],
  },
  'intent-qualification': { size: [3838, 2300], rects: [[1924, 362, 846, 423]] },
}

// The open lab tab lives in the address only. The page stays mounted between visits, so a copy
// kept in state would win over a link that names the other tab.
const demoReaders = new Set<() => void>()
const subscribeDemo = (callback: () => void) => {
  demoReaders.add(callback)
  window.addEventListener('popstate', callback)
  return () => {
    demoReaders.delete(callback)
    window.removeEventListener('popstate', callback)
  }
}
const openDemo = (id: DemoId) => {
  const address = new URL(window.location.href)
  address.searchParams.set('demo', id)
  window.history.replaceState(null, '', address)
  demoReaders.forEach((read) => read())
}
const getUrlDemo = (): DemoId =>
  new URLSearchParams(window.location.search).get('demo') === 'dermalens' ? 'dermalens' : 'intent'
const getServerDemo = (): DemoId => 'intent'

// Short values such as a year or a number carry a Romanian form only where it differs.
const local = (en: string, ro: string | undefined, locale: Locale) => (locale === 'ro' ? (ro ?? en) : en)

function Links({ project, locale }: { project: Project; locale: Locale }) {
  const demo = project.demoId
  const view = pick(ui.pillars.caseStudy, locale)
  return (
    <div className={styles.links}>
      {/* Its click area is the whole card, see the ::after rule. */}
      <Link href={`/work/${project.slug}`} aria-label={`${view}: ${project.name}`}>{view} →</Link>
      {demo && (
        <a href="#lab" onClick={() => openDemo(demo)}>
          {demo === 'dermalens' ? pick(ui.work.demoSoon, locale) : pick(ui.work.tryDemo, locale)} ↓
        </a>
      )}
      {project.liveUrl && <a href={project.liveUrl.href} target="_blank" rel="noreferrer">{project.liveUrl.label} ↗</a>}
      {project.repoUrl && <a href={project.repoUrl.href} target="_blank" rel="noreferrer" aria-label={`GitHub: ${project.name}`}>GitHub ↗</a>}
    </div>
  )
}

function Meta({ project, locale }: { project: Project; locale: Locale }) {
  return <p className={`mono ${styles.meta}`}>{local(project.year, project.yearRo, locale)} · {pick(project.status, locale)}</p>
}

// What the owner did, area by area.
function Parts({ mine, locale }: { mine: ProjectContribution; locale: Locale }) {
  return (
    <dl className={styles.parts}>
      {mine.parts.map((part) => (
        <div key={part.area.en}>
          <dt>{pick(part.area, locale)}</dt>
          <dd>{pick(part.text, locale)}</dd>
        </div>
      ))}
    </dl>
  )
}

function Stats({ project, locale }: { project: Project; locale: Locale }) {
  return (
    <dl className={styles.stats}>
      {project.metrics.slice(0, 2).map((metric) => (
        <div key={metric.label.en}>
          <dt>{pick(metric.label, locale)}</dt>
          <dd>{local(metric.value, metric.valueRo, locale)}</dd>
        </div>
      ))}
    </dl>
  )
}

// Real screens of the product: one browser window, or the first phone screens side by side.
function Shots({ project, locale, first: onFirstScreen }: { project: Project; locale: Locale; first: boolean }) {
  const shots = [project.cover, ...project.gallery].filter((shot) => shot.exists)
  const first = shots[0]
  if (!first) return null

  if (first.frame === 'phone') {
    return (
      <div className={styles.phones}>
        {shots.slice(0, 3).map((shot) => (
          <div key={shot.src} className={styles.phone}>
            <Image src={shot.src} alt={pick(shot.alt, locale)} fill sizes="(max-width: 640px) 40vw, (max-width: 759px) 28vw, 220px" />
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className={styles.screen}>
      <Image src={first.src} alt={pick(first.alt, locale)} fill loading={onFirstScreen ? 'eager' : 'lazy'} sizes="(max-width: 759px) 85vw, (max-width: 1640px) 48vw, 740px" />
    </div>
  )
}

function Thumb({ project, locale }: { project: Project; locale: Locale }) {
  const { cover, slug } = project
  if (!cover.exists) return null
  const crop = crops[slug]
  if (!crop) {
    return (
      <div className={styles.thumb}>
        <Image src={cover.src} alt={pick(cover.alt, locale)} fill sizes="(max-width: 720px) 85vw, 680px" />
      </div>
    )
  }
  const [width, height] = crop.size
  const columns = Math.min(3, crop.rects.length)
  return (
    <div className={styles.thumb} role="img" aria-label={pick(cover.alt, locale)}>
      <div className={styles.crops} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {crop.rects.map(([x, y, w, h]) => (
          <div key={`${x}-${y}`} style={{ aspectRatio: `${w} / ${h}` }}>
            <Image
              src={cover.src}
              alt=""
              width={width}
              height={height}
              // The whole cover is drawn this much wider than the cut-out it shows.
              sizes={`(max-width: 720px) ${Math.round((85 / columns) * (width / w))}vw, ${Math.round((620 / columns) * (width / w))}px`}
              style={{ width: `${(width / w) * 100}%`, left: `${(-x / w) * 100}%`, top: `${(-y / h) * 100}%` }}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

export default function WorkView() {
  const { locale } = useLocale()
  const demo = useSyncExternalStore(subscribeDemo, getUrlDemo, getServerDemo)

  return (
    <>
      <section className={styles.hero}>
        <Image
          className={styles.heroImage}
          src="/work/dusk-valley.webp"
          alt=""
          fill
          // On narrow screens the cover crop shows the painting at about twice the viewport width.
          // It is soft enough that phones do not need every device pixel of that.
          sizes="(max-width: 980px) 140vw, (max-width: 1672px) 100vw, 1640px"
          loading="eager"
          fetchPriority="high"
        />
        <div className={styles.heroText}>
          <h1 className={styles.headline}>
            {pick(ui.work.headlineLead, locale)} <span>{pick(ui.work.headlineMark, locale)}</span>.
          </h1>
          <p className={styles.sub}>{pick(ui.work.sub, locale)}</p>
        </div>
      </section>

      <section className={`container ${styles.section}`}>
        <h2>{pick(ui.work.shipped, locale)}</h2>
        <div className={styles.cases}>
          {featured.map((project, index) => (
            <article key={project.slug} className={styles.case} style={{ '--i': index } as CSSProperties}>
              <div className={styles.caseText}>
                <div className={styles.intro}>
                  <Meta project={project} locale={locale} />
                  <h3><span>{project.name}</span></h3>
                  {project.mine
                    ? <p className={styles.role}>{pick(project.mine.line, locale)}</p>
                    : <p>{pick(project.pitch, locale)}</p>}
                </div>
                {project.mine ? <Parts mine={project.mine} locale={locale} /> : <Stats project={project} locale={locale} />}
                <Links project={project} locale={locale} />
              </div>
              <Shots project={project} locale={locale} first={index === 0} />
            </article>
          ))}
        </div>
      </section>

      <section className={`container ${styles.section}`}>
        <div className={styles.titleRow}>
          <h2>{pick(ui.work.research, locale)}</h2>
          <p>{pick(ui.work.researchNote, locale)}</p>
        </div>
        <ul className={styles.products}>
          {others.map((project) => (
            <li key={project.slug} className={styles.product}>
              <Thumb project={project} locale={locale} />
              <div className={styles.intro}>
                <Meta project={project} locale={locale} />
                <h3><span>{project.name}</span></h3>
                {project.mine
                  ? <p className={styles.role}>{pick(project.mine.line, locale)}</p>
                  : <p>{pick(project.kicker, locale)}</p>}
              </div>
              {project.mine ? <Parts mine={project.mine} locale={locale} /> : <Stats project={project} locale={locale} />}
              <Links project={project} locale={locale} />
            </li>
          ))}
        </ul>
      </section>

      {/* Focusable, so a link that lands here also moves the keyboard here. */}
      <section id="lab" tabIndex={-1} className={`container ${styles.section}`}>
        <h2>{pick(ui.pillars.labKicker, locale)}</h2>
        <div className={styles.lab}>
          <InteractiveLab active={demo} setActive={openDemo} />
        </div>
      </section>

      <section className={`container ${styles.section}`}>
        <h2>{pick(ui.work.also, locale)}</h2>
        <ul className={styles.rows}>
          {milestones.map((milestone) => (
            <li key={milestone.id}>
              <span className={`mono ${styles.meta}`}>{local(milestone.year, milestone.yearRo, locale)}</span>
              <div>
                <h3>{local(milestone.title, milestone.titleRo, locale)}</h3>
                <p>{pick(milestone.summary, locale)}</p>
              </div>
              <em>{local(milestone.metric, milestone.metricRo, locale)}</em>
            </li>
          ))}
        </ul>
      </section>
      <ContactBand />
    </>
  )
}
