import type { Metadata } from 'next'
import { person, site } from '@/content'
import { fontVariables } from '@/design/fonts'
import SmoothScroll from '@/motion/SmoothScroll'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: `${person.name}: sprinter turned software builder`,
  description: person.intro,
  openGraph: { type: 'website', siteName: person.name, title: `${person.name}: sprinter turned software builder`, description: person.intro, url: '/' },
  twitter: { card: 'summary_large_image' },
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  )
}
