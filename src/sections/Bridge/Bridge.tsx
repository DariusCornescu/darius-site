'use client'

import ContourField from '@/components/ContourField/ContourField'
import { bridge } from '@/content'
import { useMotion } from '@/motion/useMotion'
import { bridgeMotion } from './bridge.motion'
import styles from './Bridge.module.css'

// Chapter 50 m: the bridge between the athletics half and the software half.
export default function Bridge() {
  const root = useMotion<HTMLElement>(bridgeMotion)

  return (
    <section ref={root} className={styles.bridge} aria-label="From the track to the code" data-status="transition">
      <ContourField seed={3.1} peaks={[{ x: 0.82, y: 0.35, size: 1.2 }, { x: 0.12, y: 0.9, size: 0.8 }]} />
      <span className="mono">50 m · Transition</span>
      <p>{bridge.split(' ').map((word, i) => <span key={i} data-word>{word} </span>)}</p>
    </section>
  )
}
