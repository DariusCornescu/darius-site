'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { gsap } from 'gsap'
import { projects } from '@/lib/content'
import styles from './home.module.css'

// Chapter 60 m: top speed. The section pins and the projects run past
// sideways; each card tilts slightly as it enters, like a lane passing by.
export default function Projects() {
  const root = useRef<HTMLElement>(null)
  const rail = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference) and (min-width: 800px)', () => {
      const track = rail.current!
      const distance = () => track.scrollWidth - window.innerWidth
      const run = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      })
      gsap.utils.toArray<HTMLElement>('[data-card]').forEach(card => {
        gsap.from(card, {
          rotate: 4, yPercent: 8, opacity: 0.3, ease: 'power2.out',
          scrollTrigger: { trigger: card, containerAnimation: run, start: 'left 95%', end: 'left 55%', scrub: true },
        })
      })
    })
    mm.add('(prefers-reduced-motion: no-preference) and (max-width: 799px)', () => {
      gsap.utils.toArray<HTMLElement>('[data-card]').forEach(card => {
        gsap.from(card, { y: 60, opacity: 0, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: card, start: 'top 85%' } })
      })
    })
    return () => mm.revert()
  }, [])

  return (
    <section ref={root} id="projects" className={styles.projects} aria-labelledby="projects-title">
      <div ref={rail} className={styles.rail}>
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
