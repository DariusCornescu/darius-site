'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { projects } from '@/content'
import { useMotion } from '@/motion/useMotion'
import { projectsMotion } from './projects.motion'
import styles from './Projects.module.css'

// Chapter 60 m: top speed. One card per project, each linking to its story.
export default function Projects() {
  const root = useMotion<HTMLElement>(projectsMotion)

  return (
    <section ref={root} id="projects" className={styles.projects} aria-labelledby="projects-title" data-status="work">
      <div className={styles.rail} data-rail>
        <div className={styles.projectsIntro}>
          <span className="mono">60 m · Top speed</span>
          <h2 id="projects-title">Things<br />I build</h2>
          <p>Medical platforms, AI pipelines, an event system and a voice-driven app. Each one has its own story.</p>
        </div>
        {projects.map((project, i) => (
          <Link key={project.slug} href={`/projects/${project.slug}`} className={styles.card} data-card style={{ '--accent': project.accent } as CSSProperties}>
            <div className={styles.cardVisual} aria-hidden="true">
              <span className={styles.cardIndex}>{String(i + 1).padStart(2, '0')}</span>
              <span className={`mono ${styles.cardStatus}`}>{project.status}</span>
            </div>
            <div className={styles.cardBody}>
              <span className="mono">{project.kicker} · {project.year}</span>
              <h3>{project.name}</h3>
              <p>{project.pitch}</p>
              {project.result && (
                <p className={styles.cardResult}>
                  <span className="mono">Result</span>
                  <strong className="timing">{project.result}</strong>
                </p>
              )}
              <ul className={styles.stack}>{project.stack.slice(0, 5).map(item => <li key={item} className="mono">{item}</li>)}</ul>
              <span className={`mono ${styles.cardMore}`}>Read the story →</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
