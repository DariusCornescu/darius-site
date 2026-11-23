'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { athletics, now, person, skills } from '@/lib/content'
import styles from './home.module.css'

// A first message that already answers what I would ask back.
const briefBody = ['Scope:', '', 'Budget:', '', 'Timeline:', '', 'Your timezone:', ''].join('\n')
const brief = `mailto:${person.email}?subject=${encodeURIComponent('Project enquiry')}&body=${encodeURIComponent(briefBody)}`

// Chapter 100 m: the finish line. The word breaks the tape, then the contact
// block develops left to right, the way a photo-finish image is read.
export default function Finish() {
  const root = useRef<HTMLElement>(null)
  const [copied, setCopied] = useState(false)

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(person.email)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard access can be refused; the address is on screen to select.
    }
  }

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 85%', end: 'top 20%', scrub: true } })
        .from('[data-tape]', { scaleX: 0, transformOrigin: 'left', ease: 'none' })
        .from('[data-finish]', { xPercent: -30, opacity: 0, ease: 'none' }, 0)
      gsap.from('[data-develop]', {
        clipPath: 'inset(0 100% 0 0)', duration: 1.4, ease: 'power2.inOut',
        scrollTrigger: { trigger: root.current, start: 'top 55%' },
      })
    }, root)
    return () => mm.revert()
  }, [])

  return (
    <section ref={root} id="finish" className={styles.finish} aria-labelledby="finish-title">
      <span className={styles.tape} data-tape aria-hidden="true" />
      <span className="mono">100 m · Finish</span>
      <h2 id="finish-title" data-finish>Let’s<br />talk</h2>

      <div className={styles.finishGrid} data-develop>
        <div>
          <a className={styles.mail} href={`mailto:${person.email}`}>{person.email}</a>
          <div className={styles.mailActions}>
            <button type="button" className={`mono ${styles.action}`} onClick={copyEmail}>{copied ? 'Copied' : 'Copy address'}</button>
            <a className={`mono ${styles.action}`} href={brief}>Send a project brief</a>
            {person.cv && <a className={`mono ${styles.action}`} href={person.cv}>Download CV</a>}
            <span className={styles.srOnly} role="status">{copied ? 'Email address copied' : ''}</span>
          </div>
          <ul className={styles.links}>
            {person.links.map(link => <li key={link.label}><a className="mono" href={link.href} target="_blank" rel="noreferrer">{link.label} ↗</a></li>)}
          </ul>
          <div className={styles.now}>
            <h3 className="mono">Now</h3>
            <ul>{now.map(item => <li key={item}>{item}</li>)}</ul>
          </div>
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
