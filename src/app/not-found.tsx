import type { Metadata } from 'next'
import StatusPage from './StatusPage'

// An address that does not exist has no canonical version.
export const metadata: Metadata = { title: 'Page not found', alternates: { canonical: null } }

export default function NotFound() {
  return <StatusPage />
}
