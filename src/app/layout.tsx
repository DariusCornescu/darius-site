import type { Metadata } from 'next'
import { Big_Shoulders, Doto, Instrument_Serif, JetBrains_Mono } from 'next/font/google'
import SmoothScroll from '@/components/SmoothScroll'
import { person, site } from '@/lib/content'
import './globals.css'

// Big Shoulders is a condensed, stadium-signage face. Headlines and big numbers only.
// The optical-size axis gives large text the tighter Display cut automatically.
const display = Big_Shoulders({ variable: '--font-display', subsets: ['latin', 'latin-ext'], axes: ['opsz'] })
// Instrument Serif is the reading face: light and narrow, the contrast to the heavy headlines.
// It ships one weight, so nothing set in it should ask for bold.
const body = Instrument_Serif({ variable: '--font-body', subsets: ['latin', 'latin-ext'], weight: '400' })
const mono = JetBrains_Mono({ variable: '--font-mono', subsets: ['latin', 'latin-ext'] })
// Doto is a dot-matrix face, like a stadium timing board. Numbers only.
const timing = Doto({ variable: '--font-timing', subsets: ['latin'] })

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: `${person.name}: sprinter turned software builder`,
  description: person.intro,
  openGraph: { type: 'website', siteName: person.name, title: `${person.name}: sprinter turned software builder`, description: person.intro, url: '/' },
  twitter: { card: 'summary_large_image' },
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable} ${timing.variable}`}>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  )
}
