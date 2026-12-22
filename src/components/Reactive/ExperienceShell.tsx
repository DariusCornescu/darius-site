'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import Footer from '@/components/Footer/Footer'
import Navbar from '@/components/Navbar/Navbar'
import AgentView from './AgentView'
import CommandPalette from './CommandPalette'
import ScrollProgress from './ScrollProgress'
import { getProjectBySlug, ui } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'
import { usePageTitle } from '@/i18n/usePageTitle'
import { SiteExperienceProvider, useSiteExperience } from './SiteExperienceContext'
import styles from './Reactive.module.css'

const titles: Record<string, (typeof ui.titles)[keyof typeof ui.titles]> = {
  '/': ui.titles.home,
  '/work': ui.titles.work,
  '/next': ui.titles.next,
  '/about': ui.titles.about,
}

function titleOf(pathname: string) {
  const project = pathname.startsWith('/work/') ? getProjectBySlug(pathname.slice('/work/'.length)) : undefined
  return project ? { en: project.name, ro: project.name } : titles[pathname]
}

// The page that was left stays in the document, hidden. A link followed there by keyboard would
// keep the reader's place in it, and the next Tab would skip the whole new page.
function moveFocusToPage() {
  const active = document.activeElement
  if (active && active !== document.body && active.checkVisibility()) return
  const linked = document.getElementById(decodeURIComponent(location.hash.slice(1)))
  linked?.focus({ preventScroll: true })
  if (!linked || document.activeElement !== linked) document.getElementById('main')?.focus({ preventScroll: true })
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const { viewMode, toast } = useSiteExperience()
  const { locale } = useLocale()
  const pathname = usePathname()
  const previous = useRef(pathname)
  const rift = useRef<HTMLDivElement>(null)
  usePageTitle(titleOf(pathname), pathname === '/')

  // Handled here because a change of address would close the Markdown view.
  const skip = (event: React.MouseEvent) => {
    event.preventDefault()
    const main = document.getElementById('main')
    main?.scrollIntoView({ block: 'start', behavior: 'instant' })
    main?.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    moveFocusToPage()
    if (!rift.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const panes = rift.current.children
    for (let i = 0; i < panes.length; i++) {
      const travel = i % 2 === 0 ? '-105%' : '105%'
      panes[i].animate([{ transform: 'translateX(0)' }, { transform: `translateX(${travel})` }], {
        duration: i < 2 ? 540 : 440, easing: 'cubic-bezier(.68,0,.2,1)',
      })
    }
  }, [pathname])

  return (
    <>
      <a href="#main" onClick={skip} className={styles.skip}>{locale === 'en' ? 'Skip to content' : 'Sari la conținut'}</a>
      <ScrollProgress />
      <div ref={rift} aria-hidden="true" className={styles.rift}><i /><i /><i /><i /></div>
      <Navbar />
      <main id="main" tabIndex={-1}>{viewMode === 'agent' ? <AgentView /> : children}</main>
      {/* The homepage is a single screen, so the footer only closes the inner pages. */}
      {pathname !== '/' && <Footer />}
      <CommandPalette />
      {/* Always in the page: a screen reader only announces changes to a region it already knows. */}
      <div role="status">{toast && <div className={styles.toast}>{toast}</div>}</div>
    </>
  )
}

export default function ExperienceShell({ children }: { children: React.ReactNode }) {
  return (
    <SiteExperienceProvider>
      <ShellInner>{children}</ShellInner>
    </SiteExperienceProvider>
  )
}
