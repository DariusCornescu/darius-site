'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { person, projects, ui } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import { useSiteExperience } from './SiteExperienceContext'
import styles from './Reactive.module.css'

type CmdAction = {
  id: string
  label: string
  group: string
  keywords: string
  run: () => void
}

// "scoala" has to find "școală".
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export default function CommandPalette() {
  const { cmdOpen } = useSiteExperience()
  return cmdOpen ? <Palette /> : null
}

function Palette() {
  const router = useRouter()
  const { locale, toggleLocale } = useLocale()
  const { setCmdOpen, viewMode, setViewMode, toggleMarkdown, copyEmail } = useSiteExperience()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const active = useRef<HTMLDivElement>(null)
  const en = locale === 'en'

  // A native modal traps Tab, blocks the page behind and hands focus back when it closes.
  useLayoutEffect(() => {
    const el = dialog.current
    const root = document.documentElement
    root.toggleAttribute('data-scrollbar', window.innerWidth > root.clientWidth)
    el?.showModal()
    return () => {
      el?.close()
      root.removeAttribute('data-scrollbar')
    }
  }, [])

  const actions = useMemo<CmdAction[]>(() => {
    const go = (path: string) => () => {
      setViewMode('human')
      router.push(path)
    }
    const pages = en ? 'Page' : 'Pagină'
    const project = en ? 'Project' : 'Proiect'
    const action = en ? 'Action' : 'Acțiune'

    return [
      { id: 'home', label: pick(ui.nav.home, locale), group: pages, keywords: 'home start acasa', run: go('/') },
      { id: 'work', label: en ? 'Work: all projects' : 'Toate proiectele', group: pages, keywords: 'work projects archive portfolio proiecte', run: go('/work') },
      { id: 'lab', label: pick(ui.pillars.labKicker, locale), group: pages, keywords: 'demo lab intent dermalens laborator', run: go('/work#lab') },
      { id: 'next', label: en ? 'What’s next, 2026–2028' : 'Ce urmează, 2026–2028', group: pages, keywords: 'next future roadmap research msc thesis viitor plan disertatie master', run: go('/next') },
      { id: 'about', label: en ? 'About: education and athletics' : 'Despre: educație și atletism', group: pages, keywords: 'about bio education track athletics sprint journey mountains kitchen cooking bsc thesis ubb unibuc drumul munte bucatarie gatit licenta cv', run: go('/about') },
      ...projects.map((p) => ({
        id: `proj-${p.slug}`,
        label: p.name,
        group: project,
        keywords: `${p.slug} ${p.stack.join(' ')} ${pick(p.kicker, locale)} ${pick(p.pitch, locale)} ${pick(p.role, locale)} ${pick(p.status, locale)} work proiecte`,
        run: go(`/work/${p.slug}`),
      })),
      {
        id: 'write-email',
        label: en ? 'Write me an email' : 'Scrie-mi un email',
        group: action,
        keywords: `email contact hire mail write scrie angajare ${person.email}`,
        run: () => { window.location.href = `mailto:${person.email}` },
      },
      ...person.links.map((link) => ({
        id: `link-${link.label.toLowerCase().replace(/\W+/g, '-')}`,
        label: `${link.label} ↗`,
        group: 'Link',
        keywords: 'profile social contact profil cv',
        run: () => { window.open(link.href, '_blank', 'noopener,noreferrer') },
      })),
      { id: 'copy-email', label: en ? 'Copy email address' : 'Copiază adresa de email', group: action, keywords: `email contact copy mail ${person.email}`, run: copyEmail },
      { id: 'toggle-lang', label: en ? 'Schimbă limba în română' : 'Switch the language to English', group: action, keywords: 'language ro en romana english limba', run: toggleLocale },
      {
        id: 'toggle-mode',
        label: viewMode === 'agent'
          ? en ? 'Leave the Markdown view' : 'Închide varianta Markdown'
          : en ? 'Read the profile as Markdown' : 'Citește profilul în Markdown',
        group: action,
        keywords: 'markdown text llm agent',
        run: toggleMarkdown,
      },
    ]
  }, [en, locale, router, setViewMode, toggleMarkdown, copyEmail, toggleLocale, viewMode])

  const filtered = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean)
    return actions.filter((a) => {
      const text = plain(`${a.label} ${a.group} ${a.keywords}`)
      return words.every((word) => text.includes(word))
    })
  }, [actions, query])

  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [selected])

  const close = () => setCmdOpen(false)
  const run = (item: CmdAction) => {
    close()
    item.run()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!filtered.length || e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setSelected((selected + (e.key === 'ArrowDown' ? 1 : -1) + filtered.length) % filtered.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(filtered[selected])
    }
  }

  return (
    <dialog
      ref={dialog}
      data-palette=""
      className={styles.palette}
      aria-label={en ? 'Search the site' : 'Caută în site'}
      onCancel={(e) => { e.preventDefault(); close() }}
      onClose={(e) => { if (!e.currentTarget.open) close() }}
      onClick={(e) => { if (e.target === e.currentTarget) close() }}
    >
      <div className={styles.modal}>
        <div className={styles.searchRow}>
          <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="var(--signal)" strokeWidth="2" aria-hidden="true">
            <circle cx="8.5" cy="8.5" r="6" /><path d="m13 13 5 5" />
          </svg>
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSelected(0)
            }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-autocomplete="list"
            aria-activedescendant={filtered.length ? `palette-${filtered[selected].id}` : undefined}
            aria-label={en ? 'Search the site' : 'Caută în site'}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder={en ? 'Page or project' : 'Pagină sau proiect'}
            className={styles.searchInput}
          />
          <button type="button" onClick={close} className={styles.paletteClose}>{en ? 'Close' : 'Închide'}</button>
        </div>

        <div id="palette-list" role="listbox" tabIndex={-1} aria-label={en ? 'Results' : 'Rezultate'} className={styles.cmdList}>
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              id={`palette-${item.id}`}
              ref={idx === selected ? active : undefined}
              role="option"
              aria-selected={idx === selected}
              onClick={() => run(item)}
              onPointerMove={() => setSelected(idx)}
              className={styles.cmdItem}
            >
              <span lang={item.id === 'toggle-lang' ? (en ? 'ro' : 'en') : undefined}>{item.label}</span>
              <span className={styles.cmdGroup}>{item.group}</span>
            </div>
          ))}
        </div>
        <p role="status" className={filtered.length ? styles.sr : styles.cmdEmpty}>
          {filtered.length
            ? `${filtered.length} ${en ? 'results' : 'rezultate'}`
            : en ? 'Nothing matches.' : 'Niciun rezultat.'}
        </p>
      </div>
    </dialog>
  )
}
