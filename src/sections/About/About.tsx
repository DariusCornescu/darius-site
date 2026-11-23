import Link from 'next/link'
import { about, athletics, bridge, person } from '@/content'
import styles from './About.module.css'

const born = new Date(person.born).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()

// The About page: a short personal note, then the athletics career laid out
// like an official athlete profile: identity header, personal bests,
// national honours and sources. Dense and exact, no animation.
export default function About() {
  const [first, ...rest] = person.fullName.toUpperCase().split(' ')
  const last = rest.pop()

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <Link href="/" className="mono">← Home</Link>
        <span className="mono">{person.handle}:~/about</span>
      </header>

      <section className={styles.note} aria-labelledby="about-title">
        <span className="mono">About</span>
        <h1 id="about-title">Same habits,<br />different track</h1>
        <div className={styles.noteBody}>
          {about.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </div>
        <blockquote className={styles.quote}>{bridge}</blockquote>
      </section>

      <section className={styles.profile} aria-labelledby="profile-title">
        <header className={styles.athlete}>
          <span className="mono">Athlete profile</span>
          <h2 id="profile-title">
            <span>{first} {rest.join(' ')}</span>
            <span className={styles.last}>{last}</span>
          </h2>
          <dl className={styles.facts}>
            <div><dt className="mono">Country</dt><dd><span className={styles.country}>{person.nationality}</span></dd></div>
            <div><dt className="mono">Discipline</dt><dd>{athletics.discipline}</dd></div>
            <div><dt className="mono">Events</dt><dd>{athletics.events.join(' · ')}</dd></div>
            <div><dt className="mono">Club</dt><dd>{athletics.club}</dd></div>
            <div><dt className="mono">Born</dt><dd className="timing">{born}</dd></div>
          </dl>
        </header>

        <div className={styles.block}>
          <h3 className="mono">Personal bests</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col" className="mono">Discipline</th>
                  <th scope="col" className="mono">Mark</th>
                  <th scope="col" className="mono">Venue</th>
                  <th scope="col" className="mono">Date</th>
                </tr>
              </thead>
              <tbody>
                {athletics.personalBests.map(pb => (
                  <tr key={pb.event}>
                    <th scope="row" className={styles.event}>{pb.event}</th>
                    <td className={styles.mark}>{pb.mark}</td>
                    <td>{pb.where || '—'}</td>
                    <td className="mono">{pb.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={styles.block}>
          <h3 className="mono">National honours</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col" className="mono">Year</th>
                  <th scope="col" className="mono">Competition</th>
                  <th scope="col" className="mono">Discipline</th>
                  <th scope="col" className="mono">Place</th>
                  <th scope="col" className="mono">Mark</th>
                </tr>
              </thead>
              <tbody>
                {athletics.honours.map(h => (
                  <tr key={h.year + h.event}>
                    <td className="mono">{h.year}</td>
                    <td>{h.competition}</td>
                    <th scope="row" className={styles.event}>{h.event}</th>
                    <td><span className={h.place === '1' ? styles.gold : styles.place}>{h.place}.</span></td>
                    <td className={styles.mark}>{h.mark}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <footer className={styles.sources}>
          <span className="mono">Sources</span>
          <ul>
            {athletics.sources.map(s => <li key={s.href}><a href={s.href} target="_blank" rel="noreferrer">{s.label} ↗</a></li>)}
          </ul>
        </footer>
      </section>
    </main>
  )
}
