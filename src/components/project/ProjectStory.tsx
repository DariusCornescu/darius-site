'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { gsap } from 'gsap'
import type { Project } from '@/lib/content'
import RaceProgress from '@/components/RaceProgress'
import styles from './story.module.css'

// One project. It opens like an official results sheet (entry, facts,
// measured results, splits), then tells the story in chapters on a pinned
// stage. On small screens and with reduced motion the chapters are a plain
// reading flow. The visual panel is a placeholder: drop screenshots or video
// into it later.
export default function ProjectStory({ project, index, next }: { project: Project; index: number; next: Project }) {
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const count = project.chapters.length

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ defaults: { ease: 'expo.out' } })
        .from('[data-title-line]', { yPercent: 110, duration: 1.1, stagger: 0.08 })
        .from('[data-intro-fade]', { autoAlpha: 0, y: 18, duration: 0.8, stagger: 0.08 }, 0.4)
    }, root)
    mm.add('(prefers-reduced-motion: no-preference) and (min-width: 800px)', () => {
      const chapters = gsap.utils.toArray<HTMLElement>('[data-chapter]')
      const dots = gsap.utils.toArray<HTMLElement>('[data-dot]')
      gsap.set(chapters.slice(1), { autoAlpha: 0, y: 40 })
      gsap.set(dots[0], { backgroundColor: 'var(--accent)' })

      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: stage.current,
          start: 'top top',
          end: () => `+=${window.innerHeight * count}`,
          pin: true,
          scrub: 0.6,
          snap: { snapTo: 'labelsDirectional', duration: { min: 0.2, max: 0.6 } },
        },
      })
      tl.addLabel('c0')
      tl.to('[data-panel]', { rotate: -3, scale: 0.92, ease: 'none', duration: count }, 0)
      tl.to('[data-panel-stripes]', { yPercent: -40, ease: 'none', duration: count }, 0)
      chapters.forEach((chapter, i) => {
        if (i === chapters.length - 1) return
        tl.to(chapter, { autoAlpha: 0, y: -40, duration: 0.4 }, i + 0.6)
          .to(chapters[i + 1], { autoAlpha: 1, y: 0, duration: 0.4 }, i + 0.6)
          .to(dots[i], { backgroundColor: 'transparent', duration: 0.1 }, i + 0.8)
          .to(dots[i + 1], { backgroundColor: 'var(--accent)', duration: 0.1 }, i + 0.8)
          .addLabel(`c${i + 1}`, i + 1)
      })
      tl.to({}, { duration: 0.3 })
    }, root)
    return () => mm.revert()
  }, [count])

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
        <div className={styles.sheet} data-intro-fade>
          <header className={styles.band}>
            <strong>Results sheet</strong>
            <span className="mono">Entry {String(index + 1).padStart(2, '0')} · {project.year} · {project.status}</span>
          </header>
          <dl className={styles.facts}>
            <div><dt className="mono">Role</dt><dd>{project.role}</dd></div>
            <div><dt className="mono">Stack</dt><dd>{project.stack.join(' · ')}</dd></div>
            {project.link && <div><dt className="mono">Live</dt><dd><a href={project.link.href} target="_blank" rel="noreferrer">{project.link.label} ↗</a></dd></div>}
          </dl>
          {project.metrics && (
            <div className={styles.tableWrap}>
              <table className={styles.results}>
                <caption className="mono">Measured results</caption>
                <thead>
                  <tr>
                    <th scope="col" className="mono">Measure</th>
                    <th scope="col" className="mono">Result</th>
                    <th scope="col" className="mono">Before</th>
                    <th scope="col" className="mono">How it was measured</th>
                  </tr>
                </thead>
                <tbody>
                  {project.metrics.map(metric => (
                    <tr key={metric.label}>
                      <th scope="row">{metric.label}</th>
                      <td className={`timing ${styles.resultValue}`}>{metric.value}</td>
                      <td>{metric.baseline ?? '—'}</td>
                      <td>{metric.method ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <ol className={styles.splits} aria-label="Chapters">
            {project.chapters.map((chapter, i) => (
              <li key={chapter.title}><span className="timing">{String(i + 1).padStart(2, '0')}</span>{chapter.title}</li>
            ))}
          </ol>
        </div>
      </section>

      <section ref={stage} className={styles.stage} aria-label={`${project.name} story`}>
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
      <RaceProgress />
    </div>
  )
}
