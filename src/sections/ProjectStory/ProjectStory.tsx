'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import ResultsSheet from '@/components/ResultsSheet/ResultsSheet'
import StatusBar from '@/components/StatusBar/StatusBar'
import type { Project } from '@/content'
import { useMotion } from '@/motion/useMotion'
import { projectStoryMotion } from './projectStory.motion'
import styles from './ProjectStory.module.css'

// One project page. It opens with the results sheet, then tells the story in
// chapters. The visual panel is a placeholder: drop screenshots or video into
// it later.
export default function ProjectStory({ project, index, next }: { project: Project; index: number; next: Project }) {
  const root = useMotion<HTMLDivElement>(projectStoryMotion)

  return (
    <div ref={root} className={styles.page} style={{ '--accent': project.accent } as CSSProperties}>
      <header className={styles.top}>
        <Link href="/#projects" className="mono">← All projects</Link>
        <span className="mono">{String(index + 1).padStart(2, '0')} / {project.status}</span>
      </header>

      <section className={styles.intro}>
        <span className="mono" data-intro-fade>{project.kicker} · {project.year}</span>
        <h1>{project.name.split(' ').map((word, i) => <span key={i} className={styles.line}><span data-title-line>{word}</span></span>)}</h1>
        <p data-intro-fade>{project.pitch}</p>
        <ResultsSheet project={project} entry={index + 1} data-intro-fade />
      </section>

      <section className={styles.stage} data-stage aria-label={`${project.name} story`}>
        <div className={styles.panel} data-panel aria-hidden="true">
          <span className={styles.stripes} data-panel-stripes />
          <span className={`mono ${styles.panelNote}`}>Screenshot or video goes here</span>
        </div>
        <div className={styles.copy}>
          <div className={styles.chapters}>
            {project.chapters.map((chapter, i) => (
              <article key={chapter.title} className={styles.chapter} data-chapter>
                <span className={styles.number}>{String(i + 1).padStart(2, '0')}</span>
                <h2>{chapter.title}</h2>
                <p>{chapter.body}</p>
              </article>
            ))}
          </div>
          <ol className={styles.dots} aria-hidden="true">{project.chapters.map(c => <li key={c.title} data-dot />)}</ol>
        </div>
      </section>

      <Link href={`/projects/${next.slug}`} className={styles.next} style={{ '--next': next.accent } as CSSProperties}>
        <span className="mono">Next project</span>
        <strong>{next.name} →</strong>
      </Link>
      <StatusBar path={`work/${project.slug}`} />
    </div>
  )
}
