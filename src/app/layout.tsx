import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import ExperienceShell from '@/components/Reactive/ExperienceShell'
import { person, site } from '@/content'
import { LocaleProvider } from '@/i18n/LocaleContext'
import fonts from './fonts.module.css'
import './globals.css'

// next/font preloads the latin files and sizes the fallback like the real typeface, so the
// text keeps its lines when the font arrives. The option objects have to be literals.
const dmSans = localFont({
  src: '../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
  variable: '--dm-sans',
  weight: '100 1000',
  adjustFontFallback: 'Arial',
})
const dmSansExt = localFont({
  src: '../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-ext-wght-normal.woff2',
  variable: '--dm-sans-ext',
  weight: '100 1000',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'unicode-range', value: 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20C0' },
  ],
})
// Courier New has the same letter width as Plex Mono, so it needs no adjusted fallback.
const plexMono = localFont({
  src: '../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2',
  variable: '--plex-mono',
  weight: '400',
  adjustFontFallback: false,
  fallback: ['Courier New'],
})
const plexMonoExt = localFont({
  src: '../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-ext-400-normal.woff2',
  variable: '--plex-mono-ext',
  weight: '400',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'unicode-range', value: 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20C0' },
  ],
})
const fontClasses = [fonts.fonts, dmSans.variable, dmSansExt.variable, plexMono.variable, plexMonoExt.variable].join(' ')

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${person.name} · AI Engineer & Software Builder`,
    template: `%s · ${person.name}`,
  },
  description: person.intro.en,
  authors: [{ name: person.fullName, url: '/' }],
  // Relative to the page being rendered, so every page names itself, without its query string.
  alternates: { canonical: './' },
  // Title and description are left out on purpose: each page then shares its own.
  openGraph: {
    type: 'website',
    siteName: person.name,
    locale: 'en_US',
    alternateLocale: 'ro_RO',
    url: './',
  },
  twitter: { card: 'summary_large_image' },
  // iOS would turn years and running times into phone links.
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: site.palette.bg,
  colorScheme: 'dark',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={fontClasses}>
      <body>
        <LocaleProvider>
          <ExperienceShell>{children}</ExperienceShell>
        </LocaleProvider>
      </body>
    </html>
  )
}
