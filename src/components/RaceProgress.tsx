'use client'

import { useEffect, useRef } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { athletics } from '@/lib/content'
import styles from './RaceProgress.module.css'

// A 100 m race as the page's progress bar: the top of the page is the start
// line, the bottom is the finish. The readout shows how far you've run and
// the clock, which stops on the 100 m personal best at the finish line.
const finishTime = Number(athletics.personalBests.find(pb => pb.event === '100 m')?.mark ?? 10)

export default function RaceProgress() {
  const runner = useRef<HTMLSpanElement>(null)
  const readout = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const trigger = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: self => {
        const metres = Math.round(self.progress * 100)
        runner.current?.style.setProperty('--p', String(self.progress))
        const seconds = (self.progress * finishTime).toFixed(2).padStart(5, '0')
        if (readout.current) readout.current.textContent = `${String(metres).padStart(3, '0')} m · ${seconds} s`
      },
    })
    return () => trigger.kill()
  }, [])

  return (
    <div className={styles.race} aria-hidden="true">
      <span className={styles.lane}>
        {[0, 25, 50, 75, 100].map(m => <i key={m} style={{ left: `${m}%` }} />)}
        <span ref={runner} className={styles.runner} />
      </span>
      <span ref={readout} className={`timing ${styles.readout}`}>000 m · 00.00 s</span>
    </div>
  )
}
