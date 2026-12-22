import { randomBytes } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { authMode, env } from '@/lib/admin/server'
import { cookieOptions, STATE_COOKIE } from '@/lib/admin/session'

// Sends the visitor to GitHub to prove who they are. No permissions are requested:
// the callback only reads the public login.
export async function GET(request: NextRequest) {
  if (authMode(request) !== 'github') return NextResponse.redirect(new URL('/admin', request.url))
  const state = randomBytes(16).toString('hex')
  const target = new URL('https://github.com/login/oauth/authorize')
  target.searchParams.set('client_id', env('GITHUB_CLIENT_ID'))
  target.searchParams.set('redirect_uri', new URL('/api/admin/callback', request.url).toString())
  target.searchParams.set('state', state)
  const response = NextResponse.redirect(target)
  response.headers.set('Cache-Control', 'no-store')
  response.cookies.set(STATE_COOKIE, state, cookieOptions(STATE_COOKIE, 600))
  return response
}
