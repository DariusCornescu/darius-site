'use client'

import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { person, athletics } from '@/lib/content'
import styles from './home.module.css'

// Chapter 0 m: the start. Letters drive out of the blocks, then the
// name lifts away and the lanes stretch as you scroll.
export default function Hero() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const intro = gsap.timeline({ defaults: { ease: 'expo.out' } })
      intro
        .from('[data-lane]', { scaleX: 0, transformOrigin: 'left', duration: 1.4, stagger: 0.06 })
        .from('[data-char]', { yPercent: 110, duration: 1.1, stagger: 0.03 }, 0.15)
        .from('[data-fade]', { autoAlpha: 0, y: 16, duration: 0.9, stagger: 0.08 }, 0.6)

      gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } })
        .to('[data-name]', { yPercent: -35, ease: 'none' }, 0)
        .to('[data-lanes]', { scaleY: 1.8, opacity: 0.4, ease: 'none' }, 0)
        .to('[data-fade]', { autoAlpha: 0, ease: 'none' }, 0)
    }, root)
    return () => mm.revert()
  }, [])

  const [first, last] = person.name.toUpperCase().split(' ')
  const best = athletics.personalBests[0]

  return (
    <section ref={root} className={styles.hero} aria-label="Introduction">
      <div className={styles.lanes} data-lanes aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => <span key={i} data-lane><em>{i + 1}</em></span>)}
      </div>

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
        <p className={styles.heroIntro} data-fade>{person.intro}</p>
        <div className={styles.heroStat} data-fade>
          <span className="mono">{best.event} · personal best</span>
          <strong>{best.mark}</strong>
        </div>
        <span className={`mono ${styles.scrollCue}`} data-fade>On your marks: scroll ↓</span>
      </div>
    </section>
  )
}
