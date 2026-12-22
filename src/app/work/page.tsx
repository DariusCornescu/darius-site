import type { Metadata } from 'next'
import WorkView from '@/views/WorkView'

export const metadata: Metadata = {
  title: 'Work',
  description: 'AI systems, web and mobile products, and research by Darius Cornescu: MedOS, DermaLens, Intent Qualification, ASMM × MIMESISS and ListManager.',
}

export default function WorkPage() {
  return <WorkView />
}
