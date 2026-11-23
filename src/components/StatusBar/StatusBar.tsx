'use client'

import { useEffect, useRef, useState } from 'react'
import { athletics, person } from '@/content'
import { ScrollTrigger } from '@/motion/gsap'
import styles from './StatusBar.module.css'

// The 100 m clock stops on the personal best at the finish line.
const finishTime = Number(athletics.personalBests.find(pb => pb.event === '100 m')?.mark ?? 10)

// A terminal status line fixed to the bottom of the screen, in the spirit of
// vim's. Left: the section you are in, as a mode chip and a path. Middle: the
// page as a 100 m lane, with a runner at your scroll position. Right: distance
// and race time, and your local time.
//
// `path` fixes the location (project pages). Without it, the bar follows the
// sections on the page that carry `data-status="<name>"`.
export default function StatusBar({ path }: { path?: string }) {
  const runner = useRef<HTMLSpanElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const [section, setSection] = useState(path ?? 'start')
  const [clock, setClock] = useState('')

  useEffect(() => {
    // The current section is the one under the middle of the screen. Reading it
    // from the page's layout on each scroll stays right while a section is pinned.
    const sections = path ? [] : Array.from(document.querySelectorAll<HTMLElement>('[data-status]'))
    const findSection = () => {
      const middle = window.innerHeight / 2
      const here = sections.find(el => {
        const box = el.getBoundingClientRect()
        return box.top <= middle && box.bottom >= middle
      })
      if (here?.dataset.status) setSection(here.dataset.status)
    }

    const progress = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: self => {
        runner.current?.style.setProperty('--p', String(self.progress))
        const metres = String(Math.round(self.progress * 100)).padStart(3, '0')
        const seconds = (self.progress * finishTime).toFixed(2).padStart(5, '0')
        if (readout.current) readout.current.textContent = `${metres} m · ${seconds} s`
        findSection()
      },
    })
    findSection()

    const tick = () => setClock(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))
    tick()
    const timer = window.setInterval(tick, 30_000)

    return () => {
      progress.kill()
      window.clearInterval(timer)
    }
  }, [path])

  const mode = (path ?? section).split('/')[0]

  return (
    <div className={styles.bar} aria-hidden="true">
      <span className={`mono ${styles.mode}`}>{mode}</span>
      <span className={`mono ${styles.path}`}>{person.handle}:~/{path ?? section}</span>
      <span className={styles.lane}>
        {[0, 25, 50, 75, 100].map(m => <i key={m} style={{ left: `${m}%` }} />)}
        <span ref={runner} className={styles.runner} />
      </span>
      <span ref={readout} className={`timing ${styles.readout}`}>000 m · 00.00 s</span>
      <span className={`mono ${styles.clock}`}>{clock}</span>
    </div>
  )
}
