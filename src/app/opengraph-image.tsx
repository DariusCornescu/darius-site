import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { person, site } from '@/content'

export const alt = `${person.name}, ${person.headline.en.replace(/\.$/, '')}`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// The image renderer reads neither woff2, webp nor variable fonts, hence these two copies:
// DM Sans at the heading weight and the painting from /work.
const asset = (name: string) => readFile(join(process.cwd(), 'src/app/_og', name))
const [font, painting] = await Promise.all([asset('dm-sans-520.ttf'), asset('dusk-valley.jpg')])

const { bg, fg, fgSoft, signal } = site.palette

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: bg, color: fg, fontFamily: 'DM Sans' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- this never reaches a browser */}
        <img
          src={`data:image/jpeg;base64,${painting.toString('base64')}`}
          alt=""
          width={size.width}
          height={size.height}
          style={{ position: 'absolute', top: 0, left: 0 }}
        />
        {/* Darkens the picture under the words, as on /work. */}
        <div
          style={{
            position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
            backgroundImage: `linear-gradient(0deg, ${bg}f2 0%, ${bg}a6 42%, ${bg}00 80%)`,
          }}
        />
        <div
          style={{
            display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
            width: '100%', height: '100%', padding: '64px 72px 60px',
          }}
        >
          <svg width="80" height="80" viewBox="0 0 48 48" style={{ marginLeft: -5 }}>
            <path d="M6 4h20l-7 9h-4v22h4l7 9H6z" fill={fg} />
            <path d="M30 4l12 12v16L30 44l-7-9h4l6-6V19l-6-6h-4z" fill={signal} />
          </svg>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 112, lineHeight: 1, letterSpacing: '-0.045em' }}>{person.name}</div>
            <div style={{ marginTop: 22, fontSize: 40, lineHeight: 1.2, letterSpacing: '-0.02em', color: fgSoft }}>
              {person.headline.en.replace(/\.$/, '')}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'DM Sans', data: font, weight: 500, style: 'normal' }] },
  )
}
