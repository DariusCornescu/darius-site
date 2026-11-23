'use client'

import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import LaneField from '@/components/LaneField/LaneField'
import { person } from '@/lib/content'
import styles from './home.module.css'

// Chapter 0 m: the start. Letters drive out of the blocks over a field of
// lanes that bends around the pointer, then the name lifts away and the lanes
// fade as you scroll. Who this is and what he does is readable from the first
// frame: only the big name animates in.
export default function Hero() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('[data-char]', { yPercent: 110, duration: 1.1, stagger: 0.03, delay: 0.15, ease: 'expo.out' })

      gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } })
        .to('[data-name]', { yPercent: -35, ease: 'none' }, 0)
        .to('[data-lanes]', { opacity: 0, ease: 'none' }, 0)
        .to('[data-fade]', { autoAlpha: 0, ease: 'none' }, 0)
    }, root)
    return () => mm.revert()
  }, [])

  const [first, last] = person.name.toUpperCase().split(' ')

  return (
    <section ref={root} className={styles.hero} aria-label="Introduction">
      <LaneField className={styles.lanes} data-lanes />

      <header className={styles.topbar} data-fade>
        <span className="mono">{person.name}</span>
        <nav className="mono" aria-label="Chapters">
          <a href="#track">Track</a>
          <a href="#projects">Projects</a>
          <a href="#finish">Contact</a>
        </nav>
      </header>

      <h1 className={styles.heroName} data-name aria-label={person.name}>
        {[first, last].map(word => (
          <span key={word} className={styles.heroWord} aria-hidden="true">
            {word.split('').map((char, i) => <span key={i} className={styles.char} data-char>{char}</span>)}
          </span>
        ))}
      </h1>

      <div className={styles.heroFoot}>
        <div className={styles.heroWho} data-fade>
          <p className={`mono ${styles.heroId}`}>{person.tagline}</p>
          <p className={styles.heroIntro}>{person.intro}</p>
          {person.availability && <p className={`mono ${styles.heroAvailable}`}>{person.availability}</p>}
        </div>
        <span className={`mono ${styles.scrollCue}`} data-fade>On your marks: scroll ↓</span>
      </div>
    </section>
  )
}
