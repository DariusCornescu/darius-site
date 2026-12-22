'use client'

import { useEffect } from 'react'
import StatusPage from './StatusPage'

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return <StatusPage onRetry={retry} />
}
