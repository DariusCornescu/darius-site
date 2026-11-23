'use client'

import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { athletics, person, skills } from '@/lib/content'
import styles from './home.module.css'

// Chapter 100 m: the finish line. The word breaks the tape, then contact.
export default function Finish() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 85%', end: 'top 20%', scrub: true } })
        .from('[data-tape]', { scaleX: 0, transformOrigin: 'left', ease: 'none' })
        .from('[data-finish]', { xPercent: -30, opacity: 0, ease: 'none' }, 0)
    }, root)
    return () => mm.revert()
  }, [])

  return (
    <section ref={root} id="finish" className={styles.finish} aria-labelledby="finish-title">
      <span className={styles.tape} data-tape aria-hidden="true" />
      <span className="mono">100 m · Finish</span>
      <h2 id="finish-title" data-finish>Let’s<br />talk</h2>

      <div className={styles.finishGrid}>
        <div>
          <a className={styles.mail} href={`mailto:${person.email}`}>{person.email}</a>
          <ul className={styles.links}>
            {person.links.map(link => <li key={link.label}><a className="mono" href={link.href} target="_blank" rel="noreferrer">{link.label} ↗</a></li>)}
          </ul>
        </div>
        <dl className={styles.skills}>
          {skills.map(group => (
            <div key={group.group}>
              <dt className="mono">{group.group}</dt>
              <dd>{group.items.join(' · ')}</dd>
            </div>
          ))}
        </dl>
      </div>

      <footer className={styles.footer}>
        <span className="mono">© {person.fullName}</span>
        <span className="mono">
          Results:{' '}
          {athletics.sources.map((s, i) => <a key={s.href} href={s.href} target="_blank" rel="noreferrer">{s.label}{i < athletics.sources.length - 1 ? ', ' : ''}</a>)}
        </span>
      </footer>
    </section>
  )
}
