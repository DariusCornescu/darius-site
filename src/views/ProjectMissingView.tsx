'use client'

import Link from 'next/link'
import { projects, ui } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import { usePageTitle } from '@/i18n/usePageTitle'
import styles from './Views.module.css'

export default function ProjectMissingView() {
  const { locale } = useLocale()
  const en = locale === 'en'
  usePageTitle(ui.titles.missingProject)

  return (
    <section className={`container ${styles.missing}`}>
      <p className="sectionKicker">404</p>
      <h1 className={styles.projectName}>{en ? 'There is no project here.' : 'Aici nu e niciun proiect.'}</h1>
      <p>{en ? 'The address may be old or mistyped. These are all of them:' : 'Adresa poate fi veche sau scrisă greșit. Acestea sunt toate proiectele:'}</p>
      <ul>
        {projects.map((project) => (
          <li key={project.slug}>
            <Link href={`/work/${project.slug}`}>
              {project.name}
              <span>{pick(project.kicker, locale)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
