import { ImageResponse } from 'next/og'
import { person } from '@/content'

export const alt = `${person.name}: ${person.tagline}`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Colours mirror the :root tokens in design/tokens.css. The image is rendered
// outside the page, so CSS variables are not available here.
const bg = '#0f140e'
const fg = '#e4e8d6'
const muted = '#9aa58a'
const signal = '#b5c96a'

export default function Image() {
  const [first, last] = person.name.toUpperCase().split(' ')
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 64, background: bg, color: fg }}>
        <div style={{ display: 'flex', fontSize: 26, letterSpacing: 2, color: muted }}>
          <span style={{ color: signal }}>darius@track</span>
          <span>:~$ whoami</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 150, fontWeight: 800, lineHeight: 0.9, letterSpacing: -4 }}>
          <span>{first}</span>
          <span style={{ color: signal }}>{last}</span>
        </div>
        <div style={{ display: 'flex', borderTop: `6px solid ${signal}`, paddingTop: 24, fontSize: 34 }}>{person.tagline}</div>
      </div>
    ),
    size,
  )
}
