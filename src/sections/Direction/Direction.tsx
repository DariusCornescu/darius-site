import ContourField from '@/components/ContourField/ContourField'
import { direction } from '@/content'
import styles from './Direction.module.css'

// Where Darius is heading next, over a still contour map.
export default function Direction() {
  return (
    <section className={styles.direction} aria-labelledby="direction-title" data-status="direction">
      <ContourField seed={3.1} peaks={[{ x: 0.82, y: 0.35, size: 1.2 }, { x: 0.12, y: 0.9, size: 0.8 }]} />
      <span className="mono">Next leg</span>
      <h2 id="direction-title">{direction.headline}</h2>
      <div className={styles.body}>
        {direction.body.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
      </div>
      <ul className={styles.focus}>
        {direction.focus.map((item, i) => (
          <li key={item}><span className="timing">{String(i + 1).padStart(2, '0')}</span><span className="mono">{item}</span></li>
        ))}
      </ul>
    </section>
  )
}
