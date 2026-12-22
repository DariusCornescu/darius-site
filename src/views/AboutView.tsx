'use client'

import Image from 'next/image'
import Link from 'next/link'
import { athletics, education, person, personalInterests, ui } from '@/content'
import ActivityLedger from '@/components/About/ActivityLedger'
import GitHubTelemetry from '@/components/About/GitHubTelemetry'
import JourneyScene from '@/components/About/JourneyScene'
import LocalClock from '@/components/About/LocalClock'
import TrackLog from '@/components/About/TrackLog'
import ContactBand from '@/components/ContactBand/ContactBand'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import styles from './About.module.css'

export default function AboutView() {
  const { locale } = useLocale()
  const en = locale === 'en'
  const waProfile = athletics.sources[0]

  return (
    <>
      <a href="#dossier" className={styles.skip}>
        {en ? 'Skip to profile' : 'Sari la profil'}
      </a>
      <JourneyScene />

      <div className={styles.page}>
        <section id="dossier" className={styles.dossier} aria-labelledby="dossier-title">
          <Image
            src="/about/hero-dusk.jpg"
            alt=""
            fill
            sizes="(max-width: 1672px) 100vw, 1672px"
            className={styles.backdrop}
          />
          <div className={styles.scrim} aria-hidden="true" />

          <div className={styles.dossierGrid}>
            <div className={styles.dossierCopy}>
              <h2 id="dossier-title" className={styles.lead}>
                {en ? 'At a glance.' : 'Pe scurt.'}
              </h2>
              <p className={styles.intro}>
                {en
                  ? 'This page is the human side behind the commits: what I enjoy doing away from the screen, my athletics archive, community moments, and studies. My projects are on '
                  : 'Pagina asta e partea umană din spatele codului: ce îmi place să fac dincolo de ecran, arhiva de atletism, momentele din comunitate și studiile. Ce construiesc e la '}
                <Link href="/work">{pick(ui.nav.work, locale)}</Link>
                {en ? ', and what I plan next is on ' : ', iar ce urmează la '}
                <Link href="/next">{pick(ui.nav.next, locale)}</Link>.
              </p>

              <dl className={styles.facts}>
                <div>
                  <dt>{en ? 'Role' : 'Rol'}</dt>
                  <dd>Junior Agentic AI Engineer&nbsp;· KlusAI</dd>
                </div>
                <div>
                  <dt>{en ? 'Study' : 'Studii'}</dt>
                  <dd>
                    {en ? 'MSc AI · University of Bucharest' : 'Master AI · Univ. din București'}
                    <span>{en ? 'BSc AI · Babeș-Bolyai University' : 'Licență AI · Univ. Babeș-Bolyai'}</span>
                  </dd>
                </div>
                <div>
                  <dt>{en ? 'Base' : 'Locație'}</dt>
                  <dd>
                    {pick(person.location, locale)}
                    <span>
                      <LocalClock /> {en ? 'local time' : 'ora locală'}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>{en ? 'Athletics' : 'Atletism'}</dt>
                  <dd>
                    {waProfile && (
                      <a href={waProfile.href} target="_blank" rel="noopener noreferrer" className={styles.textLink}>
                        World Athletics #{athletics.worldAthleticsId} ↗
                      </a>
                    )}
                    <span>CSȘ&nbsp;Ploiești&nbsp;· {en ? 'Romania' : 'România'}&nbsp;U20&nbsp;· CSU&nbsp;Cluj</span>
                  </dd>
                </div>
                <div>
                  <dt>{en ? 'Certification' : 'Certificare'}</dt>
                  <dd>
                    {person.certification.name}
                    <span>{person.certification.issuer}</span>
                  </dd>
                </div>
              </dl>
            </div>

            <aside className={styles.activity} aria-label={en ? 'Work in numbers' : 'Activitate în cifre'}>
              <GitHubTelemetry />
              <ul className={styles.figures}>
                <li>
                  <strong>3</strong>
                  {en ? 'products shipped' : 'produse livrate'}
                </li>
                <li>
                  <strong>{en ? '5th' : 'Locul 5'}</strong>
                  {en ? 'place at a hackathon' : 'la un hackathon'}
                </li>
                <li>
                  <strong>11</strong>
                  {en ? 'years on the track' : 'ani pe pistă'}
                </li>
              </ul>
            </aside>
          </div>

          <nav className={styles.jumpLinks} aria-label={en ? 'On this page' : 'Pe această pagină'}>
            <a href="#beyond-code">{en ? 'Beyond code' : 'Dincolo de cod'}</a>
            <a href="#track-log">{en ? 'Track Log' : 'Atletism'}</a>
            <a href="#arena">{en ? 'Arena' : 'Competiții'}</a>
            <a href="#education">{en ? 'Education' : 'Educație'}</a>
          </nav>
        </section>

        <section id="beyond-code" className={styles.section}>
          <div className={styles.secHead}>
            <h2 className={styles.secTitle}>{en ? 'Beyond the screen.' : 'Dincolo de ecran.'}</h2>
            <p className={styles.secSub}>
              {en
                ? 'The part outside the editor: what recharges me and keeps me grounded.'
                : 'Partea din afara editorului: ce mă încarcă și mă ține cu picioarele pe pământ.'}
            </p>
          </div>

          {/* Native disclosure: keyboard, find-in-page and lazy pictures work without any state here. */}
          <div className={styles.interests}>
            {personalInterests.map((item, i) => (
              <details key={item.id} className={styles.interest} open={i === 0}>
                <summary>
                  <h3>{pick(item.title, locale)}</h3>
                  <span className={styles.toggle} aria-hidden="true" />
                </summary>
                <div className={styles.interestBody}>
                  <div className={styles.interestText}>
                    <p>{pick(item.summary, locale)}</p>
                    <ul>
                      {pick(item.notes, locale).map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                    {item.anchor && (
                      <a href={item.anchor.href} className={styles.textLink}>
                        {pick(item.anchor.label, locale)}
                      </a>
                    )}
                  </div>
                  {item.photos ? (
                    <div className={styles.photos}>
                      {item.photos.map((photo) => (
                        <div key={photo.src} className={styles.photo}>
                          <Image
                            src={photo.src}
                            alt={pick(photo.alt, locale)}
                            fill
                            sizes="(max-width: 560px) 92vw, (max-width: 960px) 46vw, (max-width: 1640px) 26vw, 430px"
                            style={{ objectPosition: photo.objectPosition }}
                          />
                        </div>
                      ))}
                    </div>
                  ) : item.principles ? (
                    <dl className={styles.principles}>
                      {item.principles.map((p) => (
                        <div key={p.label.en}>
                          <dt>{pick(p.label, locale)}</dt>
                          <dd>{pick(p.detail, locale)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </div>
              </details>
            ))}
          </div>
        </section>

        <section id="track-log" className={styles.section}>
          <div className={styles.secHead}>
            <div className={styles.secTitleWrap}>
              <p className={styles.secKicker}>{en ? 'Track & Field Log' : 'Arhivă Atletism'}</p>
              <h2 className={styles.secTitle}>{pick(athletics.headline, locale)}</h2>
            </div>
            <p className={styles.secSub}>{pick(athletics.summary, locale)}</p>
          </div>
          <TrackLog />
        </section>

        <section id="arena" className={styles.section}>
          <div className={styles.secHead}>
            <div className={styles.secTitleWrap}>
              <p className={styles.secKicker}>{en ? 'Arena & Community' : 'Competiții & Comunitate'}</p>
              <h2 className={styles.secTitle}>
                {en ? 'Hackathons, contests & volunteering.' : 'Hackathoane, competiții & voluntariat.'}
              </h2>
            </div>
            <p className={styles.secSub}>
              {en
                ? 'Engineering challenges, student-association builds, scholarships, and team competitions outside day-to-day production work.'
                : 'Competiții tehnice, platforme construite pentru comunități studențești, burse și proiecte de echipă în afara muncii de zi cu zi.'}
            </p>
          </div>
          <ActivityLedger />
        </section>

        <section id="education" className={styles.section}>
          <div className={styles.secHead}>
            <h2 className={styles.secTitle}>{en ? 'Academic foundation.' : 'Parcurs academic.'}</h2>
          </div>
          <ol className={styles.degrees}>
            {education.map((deg) => (
              <li key={deg.years} className={styles.degree}>
                <p className={styles.degreeWhen}>
                  <span className="num">{deg.years}</span>
                  {pick(deg.city, locale)}
                  {deg.current && <em>{en ? 'Current' : 'În curs'}</em>}
                </p>
                <div className={styles.degreeWhat}>
                  <h3>
                    {pick(deg.degree, locale)} · {pick(deg.field, locale)}
                  </h3>
                  <p>{pick(deg.institution, locale)}</p>
                  <p className={styles.degreeSub}>{pick(deg.faculty, locale)}</p>
                  {deg.note && <p className={styles.degreeSub}>{pick(deg.note, locale)}</p>}
                </div>
                {deg.thesis && (
                  <div className={styles.thesis}>
                    <h4>
                      <span>{en ? 'Thesis' : 'Lucrare'}</span>
                      {pick(deg.thesis.title, locale)}
                    </h4>
                    <p>{pick(deg.thesis.summary, locale)}</p>
                    {deg.thesis.supervisor && (
                      <p className={styles.degreeSub}>
                        {en ? 'Supervisor' : 'Coordonator'}: {deg.thesis.supervisor}
                      </p>
                    )}
                    {deg.thesis.projectSlug && (
                      <Link href={`/work/${deg.thesis.projectSlug}`} className={styles.textLink}>
                        {en ? 'Inspect DermaLens →' : 'Vezi DermaLens →'}
                      </Link>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
          <p className={styles.end}>
            <a href="#journey" className={styles.toTop}>
              {en ? 'Back to top' : 'Înapoi sus'} <span aria-hidden="true">↑</span>
            </a>
          </p>
        </section>
      </div>
      <ContactBand />
    </>
  )
}
