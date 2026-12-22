'use client'

import { useEffect, useRef } from 'react'
import { athletics, capabilities, education, milestones, person, projects, roadmapTracks } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'
import { pick, type Locale } from '@/i18n/types'
import { useSiteExperience } from './SiteExperienceContext'
import styles from './Reactive.module.css'

function place(value: string, en: boolean) {
  if (en) return value
  return value === 'Award' ? 'Premiu' : `Locul ${parseInt(value)}`
}

// Written in English in the data: "4 Mar 2023".
function day(date: string, en: boolean) {
  const parsed = new Date(`${date} 12:00`)
  if (en || Number.isNaN(parsed.getTime())) return date
  return parsed.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' })
}

function profile(locale: Locale, origin: string) {
  const en = locale === 'en'
  const stages = en ? { done: 'Done', next: 'Next', goal: 'Goal' } : { done: 'Finalizat', next: 'Urmează', goal: 'Obiectiv' }
  const lines = (items: string[]) => items.map((item) => `- ${item}`).join('\n')

  return `# ${person.fullName}

${pick(person.intro, locale)}

${lines([
  `${en ? 'Role' : 'Rol'}: Junior Agentic AI Engineer, KlusAI`,
  `${en ? 'Studies' : 'Studii'}: ${pick(education[0].degree, locale)} ${pick(education[0].field, locale)}, ${pick(education[0].institution, locale)} (${education[0].years})`,
  `${en ? 'Location' : 'Locație'}: ${pick(person.location, locale)}`,
  `Email: ${person.email}`,
  ...person.links.map((link) => `${link.label}: ${link.href}`),
  `${en ? 'Certification' : 'Certificare'}: ${person.certification.name} (${person.certification.issuer})`,
])}

## ${en ? 'What I can do' : 'Ce pot face'}

${capabilities.map((c) => `### ${pick(c.title, locale)}

${pick(c.summary, locale)}

${lines([...pick(c.details, locale), `${en ? 'Example' : 'Exemplu'}: ${origin}/work/${c.proofSlug}`])}`).join('\n\n')}

## ${en ? 'What I’ve built' : 'Ce am făcut'}

${projects.map((p) => `### ${p.name} (${en ? p.year : (p.yearRo ?? p.year)})

${pick(p.pitch, locale)}

${lines([
  `Status: ${pick(p.status, locale)}`,
  `${en ? 'Role' : 'Rol'}: ${pick(p.role, locale)}`,
  ...(p.mine ? [`${en ? 'My part' : 'Partea mea'}: ${pick(p.mine.line, locale)}`] : []),
  `${en ? 'Result' : 'Rezultat'}: ${en ? p.headlineMetric : (p.headlineMetricRo ?? p.headlineMetric)} (${pick(p.headlineMetricLabel, locale)})`,
  `Stack: ${p.stack.join(', ')}`,
  `${en ? 'Details' : 'Detalii'}: ${origin}/work/${p.slug}`,
  ...(p.liveUrl ? [`Live: ${p.liveUrl.href}`] : []),
  ...(p.repoUrl ? [`${en ? 'Code' : 'Cod'}: ${p.repoUrl.href}`] : []),
])}`).join('\n\n')}

### ${en ? 'Also' : 'Și altele'}

${lines(milestones.map((m) => `${en ? m.title : (m.titleRo ?? m.title)} (${en ? m.year : (m.yearRo ?? m.year)}): ${pick(m.summary, locale)}`))}

## ${en ? 'What’s next' : 'Ce urmează'}

${roadmapTracks.map((r) => `### ${pick(r.title, locale)} (${r.horizon})

${pick(r.summary, locale)}

${lines(r.milestones.map((m) => `${m.stage ? `${stages[m.stage]}: ` : ''}${pick(m.text, locale)}`))}`).join('\n\n')}

## ${en ? 'Education' : 'Educație'}

${education.map((e) => `### ${pick(e.degree, locale)} · ${pick(e.field, locale)} (${e.years})

${lines([
  `${pick(e.institution, locale)}, ${pick(e.city, locale)}`,
  pick(e.faculty, locale),
  ...(e.note ? [pick(e.note, locale)] : []),
  ...(e.thesis ? [`${en ? 'Thesis' : 'Lucrare'}: ${pick(e.thesis.title, locale)}`] : []),
])}`).join('\n\n')}

## ${en ? 'Athletics' : 'Atletism'}

${pick(athletics.summary, locale)}

### ${en ? 'Personal bests' : 'Recorduri personale'}

${lines(athletics.personalBests.map((b) => `${b.event}${b.setting ? ` ${pick(b.setting, locale)}` : ''}: ${en ? b.mark : b.mark.replace('.', ',')} (${day(b.date, en)}, ${pick(b.where, locale)})`))}

### ${en ? 'Results and awards' : 'Rezultate și premii'}

${lines(athletics.honours.map((h) => `${h.year}: ${place(h.place, en)}, ${h.event === 'Talent' ? '' : `${h.event}${h.mark ? ` (${en ? h.mark : h.mark.replace('.', ',')})` : ''}, `}${pick(h.competition, locale)}`))}
`
}

export default function AgentView() {
  const { locale } = useLocale()
  const { toggleMarkdown, notify } = useSiteExperience()
  const title = useRef<HTMLHeadingElement>(null)
  const en = locale === 'en'
  const markdown = profile(locale, window.location.origin)

  // The button that opened this view is at the other end of the page.
  useEffect(() => title.current?.focus({ preventScroll: true }), [])

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown)
      notify(en ? 'Markdown copied' : 'Markdown copiat')
    } catch {
      notify(en ? 'Copying is blocked. Select the text instead.' : 'Copierea e blocată. Selectează textul manual.')
    }
  }

  return (
    <div className={`container ${styles.agentWrap}`}>
      <div className={styles.agentBar}>
        <h1 ref={title} tabIndex={-1}>{en ? 'Profile in Markdown' : 'Profil în Markdown'}</h1>
        <div className={styles.agentActions}>
          <button type="button" onClick={copyMarkdown} className="buttonPrimary">{en ? 'Copy Markdown' : 'Copiază Markdown'}</button>
          <button type="button" onClick={toggleMarkdown} className="button">{en ? 'Back to the site' : 'Înapoi la site'}</button>
        </div>
      </div>
      <div className={styles.agentText}>
        {markdown.trim().split('\n').map((line, i) => (
          <div key={i} data-line={line.match(/^#+|^-/)?.[0]}>{line || '\u00a0'}</div>
        ))}
      </div>
    </div>
  )
}
