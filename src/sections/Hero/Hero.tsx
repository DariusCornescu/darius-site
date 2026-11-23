'use client'

import Link from 'next/link'
import LaneField from '@/components/LaneField/LaneField'
import { person } from '@/content'
import { useMotion } from '@/motion/useMotion'
import { heroMotion } from './hero.motion'
import styles from './Hero.module.css'

// Chapter 0 m: the start. A terminal prompt asks who this is; the answer is the
// name, over a field of lanes that bends around the pointer. Who this is and what he does is readable from the first
// frame: only the big name animates in.
export default function Hero() {
  const root = useMotion<HTMLElement>(heroMotion)
  const [first, last] = person.name.toUpperCase().split(' ')

  return (
    <section ref={root} className={styles.hero} aria-label="Introduction" data-status="start">
      <LaneField className={styles.lanes} data-lanes />

      <header className={styles.topbar} data-fade>
        <span className="mono">{person.name}</span>
        <nav className="mono" aria-label="Chapters">
          <a href="#work">Work</a>
          <Link href="/about">About</Link>
          <a href="#finish">Contact</a>
        </nav>
      </header>

      <p className={`mono ${styles.prompt}`} data-fade aria-hidden="true">
        <span>{person.handle}</span>:~$ whoami <em>--short</em><span className={styles.cursor} />
      </p>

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
