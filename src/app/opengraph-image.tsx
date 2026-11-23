import { ImageResponse } from 'next/og'
import { athletics, person } from '@/content'

export const alt = `${person.name}: ${person.tagline}`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Colours mirror the :root tokens in design/tokens.css. The image is rendered
// outside the page, so CSS variables are not available here.
const paper = '#f2ede4'
const ink = '#121212'
const track = '#c8442b'

export default function Image() {
  const best = athletics.personalBests[0]
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 64, background: paper, color: ink }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, letterSpacing: 2 }}>
          <span>{person.nationality} · {person.location.toUpperCase()}</span>
          <span style={{ color: track }}>{best.event} · {best.mark}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 150, fontWeight: 800, lineHeight: 0.9, letterSpacing: -4 }}>
          <span>{person.name.split(' ')[0].toUpperCase()}</span>
          <span style={{ color: track }}>{person.name.split(' ')[1].toUpperCase()}</span>
        </div>
        <div style={{ display: 'flex', borderTop: `6px solid ${track}`, paddingTop: 24, fontSize: 34 }}>{person.tagline}</div>
      </div>
    ),
    size,
  )
}
