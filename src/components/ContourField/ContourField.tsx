import { noise } from '@/components/LaneField/field'
import styles from './ContourField.module.css'

type Peak = { x: number; y: number; size: number }
type Props = { seed: number; peaks: Peak[]; rings?: number; className?: string }

const WIDTH = 1200
const HEIGHT = 700
const STEPS = 72

// A topographic map drawn behind a section: rings of contour lines around a
// few "peaks", bent by noise. It is computed from the seed alone, so the same
// seed always draws the same map, on the server and in the browser, and it
// never animates. Every fourth ring is an index contour, drawn in lichen.
// Peak x and y are fractions of the section (0 to 1); size scales the rings.
export default function ContourField({ seed, peaks, rings = 12, className = '' }: Props) {
  const paths: string[] = []
  for (const peak of peaks) {
    const cx = peak.x * WIDTH
    const cy = peak.y * HEIGHT
    for (let ring = 1; ring <= rings; ring++) {
      let d = ''
      for (let i = 0; i <= STEPS; i++) {
        const angle = (i / STEPS) * Math.PI * 2
        const n = noise(Math.cos(angle) * 1.2 + seed, Math.sin(angle) * 1.2 + ring * 0.18 + seed)
        const radius = ring * 22 * peak.size * (1 + n * 0.55)
        const x = cx + Math.cos(angle) * radius * 1.5
        const y = cy + Math.sin(angle) * radius
        d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
      }
      paths.push(d + 'Z')
    }
  }

  return (
    <svg
      className={`${styles.field} ${className}`}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((d, i) => <path key={i} d={d} className={(i % rings) % 4 === 3 ? styles.index : undefined} />)}
    </svg>
  )
}
