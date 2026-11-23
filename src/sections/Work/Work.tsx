'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import Media from '@/components/Media/Media'
import { frameFor, type ProjectWithMedia } from '@/content'
import { useMotion } from '@/motion/useMotion'
import { workMotion } from './work.motion'
import styles from './Work.module.css'

// The first thing after the hero: every project as a large card with its
// cover. On wide screens the section pins and the cards run past from right
// to left as you scroll; on small screens and with reduced motion they stack.
export default function Work({ projects }: { projects: ProjectWithMedia[] }) {
  const root = useMotion<HTMLElement>(workMotion)

  return (
    <section ref={root} id="work" className={styles.work} aria-labelledby="work-title" data-status="work">
      <div className={styles.rail} data-rail>
        <header className={styles.intro}>
          <span className="mono">Selected work · {String(projects.length).padStart(2, '0')} projects</span>
          <h2 id="work-title">Things<br />I build</h2>
          <p>Medical platforms, AI pipelines, an event system and a voice-driven app. Each one has its own story.</p>
          <span className={`mono ${styles.hint}`} aria-hidden="true">Scroll →</span>
        </header>

        {projects.map((project, i) => (
          <Link key={project.slug} href={`/projects/${project.slug}`} className={styles.card} data-card style={{ '--accent': project.accent } as CSSProperties}>
            <Media
              media={project.cover}
              frame={frameFor(project.cover, project.medium)}
              address={project.link?.label ?? `${project.slug}.app`}
              sizes="(max-width: 800px) 100vw, 45vw"
              className={styles.cover}
            />
            <div className={styles.info}>
              <span className={`timing ${styles.index}`}>{String(i + 1).padStart(2, '0')}</span>
              <span className="mono">{project.kicker} · {project.year} · {project.status}</span>
              <h3>{project.name}</h3>
              <p className={styles.pitch}>{project.pitch}</p>
              {project.result && (
                <p className={styles.result}>
                  <span className="mono">Result</span>
                  <strong className="timing">{project.result}</strong>
                </p>
              )}
              <ul className={styles.stack}>{project.stack.slice(0, 4).map(item => <li key={item} className="mono">{item}</li>)}</ul>
              <span className={`mono ${styles.more}`}>Read the story →</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
