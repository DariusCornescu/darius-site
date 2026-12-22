'use client'

import Image from 'next/image'
import Link from 'next/link'
import { person, ui } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import { usePageTitle } from '@/i18n/usePageTitle'
import styles from './StatusPage.module.css'

const copy = {
  missing: {
    code: { en: 'Error 404', ro: 'Eroare 404' },
    title: { en: 'Nothing up here but clouds.', ro: 'Aici sunt doar nori.' },
    lead: {
      en: 'This page doesn’t exist, or it has moved to another address.',
      ro: 'Pagina nu există sau are acum altă adresă.',
    },
    picture: '/home/dusk-sky.webp',
    // The painting is empty in the middle, so the crop holds on to the clouds on the right.
    position: '100% 50%',
  },
  failed: {
    code: { en: 'Error', ro: 'Eroare' },
    title: { en: 'This page didn’t load.', ro: 'Pagina nu se încarcă.' },
    lead: {
      en: 'Something went wrong on the way. Trying again often fixes it.',
      ro: 'Ceva nu a mers pe parcurs. De multe ori ajunge să încerci din nou.',
    },
    picture: '/work/dusk-valley.webp',
    position: '70% 50%',
  },
}

// The 404 page, and the error page when there is something to retry.
export default function StatusPage({ onRetry }: { onRetry?: () => void }) {
  const { locale } = useLocale()
  const en = locale === 'en'
  // A page that failed keeps the title of the page it stands in for.
  usePageTitle(onRetry ? undefined : ui.titles.missingPage)
  const { code, title, lead, picture, position } = onRetry ? copy.failed : copy.missing

  return (
    <section className={`container ${styles.page}`}>
      <div>
        <p className="sectionKicker">{pick(code, locale)}</p>
        <h1>{pick(title, locale)}</h1>
        <p className={styles.lead}>{pick(lead, locale)}</p>
        <div className={styles.actions}>
          {onRetry && (
            <button type="button" className="buttonPrimary" onClick={onRetry}>
              {en ? 'Try again' : 'Încearcă din nou'}
            </button>
          )}
          <Link href="/" className={onRetry ? 'button' : 'buttonPrimary'}>
            {en ? 'Go to the homepage' : 'Mergi la pagina principală'}
          </Link>
          {!onRetry && (
            <Link href="/work" className="button">{en ? 'See my work' : 'Vezi proiectele'}</Link>
          )}
        </div>
        {onRetry && (
          <p className={styles.note}>
            {en ? 'Still not working? Write to me at ' : 'Tot nu merge? Scrie-mi la '}
            <a href={`mailto:${person.email}`}>{person.email}</a>.
          </p>
        )}
      </div>
      <div className={styles.picture}>
        <Image src={picture} alt="" fill loading="eager" sizes="(max-width: 980px) 100vw, 50vw" style={{ objectPosition: position }} />
      </div>
    </section>
  )
}
