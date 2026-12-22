import { NextResponse } from 'next/server'
import { getGitHubActivity } from '@/lib/github/activity'

export async function GET() {
  const data = await getGitHubActivity()
  // An incomplete answer must not stay on the CDN for as long as a good one.
  const seconds = data.source === 'live' ? 3600 : 900
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': `public, s-maxage=${seconds}, stale-while-revalidate=86400`,
    },
  })
}
