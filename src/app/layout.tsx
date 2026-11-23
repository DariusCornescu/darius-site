import type { Metadata } from 'next'
import { Archivo, Inter, JetBrains_Mono } from 'next/font/google'
import SmoothScroll from '@/components/SmoothScroll'
import { person } from '@/lib/content'
import './globals.css'

// Archivo has a width axis: we squeeze it for the big sprint-style headlines.
const display = Archivo({ variable: '--font-display', subsets: ['latin', 'latin-ext'], axes: ['wdth'] })
const body = Inter({ variable: '--font-body', subsets: ['latin', 'latin-ext'] })
const mono = JetBrains_Mono({ variable: '--font-mono', subsets: ['latin', 'latin-ext'] })

export const metadata: Metadata = {
  title: `${person.name}: sprinter turned software builder`,
  description: person.intro,
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  )
}
