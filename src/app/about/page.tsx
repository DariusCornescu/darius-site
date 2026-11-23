import type { Metadata } from 'next'
import StatusBar from '@/components/StatusBar/StatusBar'
import { athletics, person } from '@/content'
import About from '@/sections/About/About'

export const metadata: Metadata = {
  title: `About · ${person.name}`,
  description: athletics.summary,
}

export default function AboutPage() {
  return (
    <>
      <About />
      <StatusBar path="about" />
    </>
  )
}
