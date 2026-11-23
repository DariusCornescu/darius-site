'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { gsap } from 'gsap'
import type { Project } from '@/lib/content'
import RaceProgress from '@/components/RaceProgress'
import styles from './story.module.css'

// One project, told in chapters: the same pinned-stage idea as the ASMM
// project pages, rebuilt on GSAP ScrollTrigger. The visual panel is a
// placeholder: drop screenshots or video into it later.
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
        <dl className={styles.facts} data-intro-fade>
          <div><dt className="mono">Role</dt><dd>{project.role}</dd></div>
          <div><dt className="mono">Stack</dt><dd>{project.stack.join(' · ')}</dd></div>
          {project.link && <div><dt className="mono">Live</dt><dd><a href={project.link.href} target="_blank" rel="noreferrer">{project.link.label} ↗</a></dd></div>}
        </dl>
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
