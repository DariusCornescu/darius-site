'use client'

import { person, ui } from '@/content'
import { useSiteExperience } from '@/components/Reactive/SiteExperienceContext'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import styles from './ContactBand.module.css'

// The closing call to action of every inner page.
export default function ContactBand() {
  const { locale } = useLocale()
  const { copyEmail } = useSiteExperience()
  const en = locale === 'en'

  return (
    <section id="contact" className={styles.contact}>
      <div className={`container ${styles.inner}`}>
        <div>
          <h2>{pick(ui.pillars.contactKicker, locale)}</h2>
          <p>{en ? 'I’m open to engineering roles, research collaborations and product work.' : 'Sunt deschis la roluri de inginerie, colaborări de cercetare și proiecte de produs.'}</p>
        </div>
        <div className={styles.actions}>
          <a href={`mailto:${person.email}`}>{person.email}</a>
          <button type="button" className="button" onClick={copyEmail}>{en ? 'Copy email' : 'Copiază emailul'}</button>
        </div>
      </div>
    </section>
  )
}
