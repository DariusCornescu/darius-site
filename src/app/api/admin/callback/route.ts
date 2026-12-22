import { NextResponse, type NextRequest } from 'next/server'
import { authMode, env, GITHUB_TIMEOUT_MS } from '@/lib/admin/server'
import { cookieOptions, isAllowedLogin, SESSION_COOKIE, SESSION_SECONDS, signSession, STATE_COOKIE } from '@/lib/admin/session'

async function githubLogin(code: string, redirectUri: string): Promise<string | null> {
  const exchange = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env('GITHUB_CLIENT_ID'), client_secret: env('GITHUB_CLIENT_SECRET'), code, redirect_uri: redirectUri,
    }),
  })
  const { access_token: token } = (await exchange.json()) as { access_token?: string }
  if (!token) return null
  const profile = await fetch('https://api.github.com/user', {
    cache: 'no-store',
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'User-Agent': 'site-admin' },
  })
  if (!profile.ok) return null
  const { login } = (await profile.json()) as { login?: string }
  return login ?? null
}

// GitHub sends the visitor back here. Only logins listed in ADMIN_GITHUB_LOGINS get a session.
export async function GET(request: NextRequest) {
  const back = (error?: string) => {
    const response = NextResponse.redirect(new URL(error ? `/admin?error=${error}` : '/admin', request.url))
    response.headers.set('Cache-Control', 'no-store')
    response.cookies.set(STATE_COOKIE, '', cookieOptions(STATE_COOKIE, 0))
    return response
  }
  if (authMode(request) !== 'github') return back()

  const code = request.nextUrl.searchParams.get('code')
  const state = request.nextUrl.searchParams.get('state')
  if (!code || code.length > 200 || !state || state !== request.cookies.get(STATE_COOKIE)?.value) return back('failed')

  let login: string | null = null
  try {
    login = await githubLogin(code, new URL('/api/admin/callback', request.url).toString())
  } catch {
    return back('failed')
  }
  if (!login) return back('failed')
  if (!isAllowedLogin(login, env('ADMIN_GITHUB_LOGINS'))) return back('denied')

  const response = back()
  response.cookies.set(SESSION_COOKIE, signSession(login, env('ADMIN_SESSION_SECRET')), cookieOptions(SESSION_COOKIE, SESSION_SECONDS))
  return response
}
