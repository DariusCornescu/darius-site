import Link from 'next/link'
import { athletics } from '@/content'
import styles from './TrackRecord.module.css'

// One line on the homepage about the athletics past, written as a results
// row, with the full athlete profile on the About page.
export default function TrackRecord() {
  const best = athletics.honours[0]
  return (
    <section className={styles.record} aria-label="Before software">
      <Link href="/about" className={styles.row}>
        <span className="mono">Before software</span>
        <span className={styles.event}>ROU · {best.event}</span>
        <strong className="timing">{best.mark}</strong>
        <span className={styles.what}>Romanian U20 indoor champion, {best.year}</span>
        <span className={`mono ${styles.more}`}>Athlete profile →</span>
      </Link>
    </section>
  )
}
