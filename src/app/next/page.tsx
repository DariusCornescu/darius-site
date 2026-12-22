import type { Metadata } from 'next'
import NextView from '@/views/NextView'

export const metadata: Metadata = {
  title: 'Next (2026–2028)',
  description: 'What Darius Cornescu is researching and building next: DermaLens 2.0, auditable agentic systems, and open collaborations.',
}

export default function NextPage() {
  return <NextView />
}
