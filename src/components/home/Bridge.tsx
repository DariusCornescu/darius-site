'use client'

import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { bridge } from '@/lib/content'
import styles from './home.module.css'

// The bridge between the two halves: words light up one by one as you read.
export default function Bridge() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo('[data-word]', { opacity: 0.14 }, {
        opacity: 1, stagger: 0.1, ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top 75%', end: 'bottom 60%', scrub: true },
      })
    }, root)
    return () => mm.revert()
  }, [])

  return (
    <section ref={root} className={styles.bridge} aria-label="From the track to the code">
      <span className="mono">50 m · Transition</span>
      <p>{bridge.split(' ').map((word, i) => <span key={i} data-word>{word} </span>)}</p>
    </section>
  )
}
