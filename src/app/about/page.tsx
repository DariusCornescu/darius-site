import type { Metadata } from 'next'
import AboutView from '@/views/AboutView'

export const metadata: Metadata = {
  title: 'About',
  description: 'Background, AI education at UBB & University of Bucharest, and competitive athletics profile of Darius Constantin Cornescu.',
}

export default function AboutPage() {
  return <AboutView />
}
