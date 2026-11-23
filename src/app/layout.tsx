import type { Metadata } from 'next'
import { Archivo, Doto, Inter, JetBrains_Mono } from 'next/font/google'
import SmoothScroll from '@/components/SmoothScroll'
import { person, site } from '@/lib/content'
import './globals.css'

// Archivo has a width axis: we squeeze it for the big sprint-style headlines.
const display = Archivo({ variable: '--font-display', subsets: ['latin', 'latin-ext'], axes: ['wdth'] })
const body = Inter({ variable: '--font-body', subsets: ['latin', 'latin-ext'] })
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
