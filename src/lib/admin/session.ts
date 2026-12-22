// The admin session is a signed cookie: the GitHub login and an expiry time,
// followed by an HMAC of both. Nothing is stored on the server.
import { createHmac, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE = 'admin_session'
export const SESSION_SECONDS = 7 * 24 * 60 * 60
export const MIN_SECRET_LENGTH = 32
// Ties the answer from GitHub to the browser that started the sign-in.
export const STATE_COOKIE = 'admin_oauth_state'

// Both cookies are only sent to the admin routes and are out of reach for scripts. The session is
// never sent with a request that another site started; the state has to be, on the way back from GitHub.
export const cookieOptions = (cookie: typeof SESSION_COOKIE | typeof STATE_COOKIE, maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: cookie === SESSION_COOKIE ? ('strict' as const) : ('lax' as const),
  path: '/api/admin',
  maxAge,
})

const mac = (payload: string, secret: string) => createHmac('sha256', secret).update(payload).digest('base64url')

export function signSession(login: string, secret: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ login, exp: now + SESSION_SECONDS * 1000 })).toString('base64url')
  return `${payload}.${mac(payload, secret)}`
}

// Returns the login the cookie was issued to, or null when it is forged, damaged or expired.
export function readSession(token: string, secret: string, now = Date.now()): string | null {
  const [payload, signature, ...rest] = token.split('.')
  if (!payload || !signature || rest.length) return null
  const expected = Buffer.from(mac(payload, secret))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const { login, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { login?: unknown; exp?: unknown }
    if (typeof login !== 'string' || !login || typeof exp !== 'number' || exp <= now) return null
    return login
  } catch {
    return null
  }
}

// `allowed` is the comma-separated ADMIN_GITHUB_LOGINS value. GitHub logins ignore case.
export function isAllowedLogin(login: string, allowed: string): boolean {
  const names = allowed.split(',').map((name) => name.trim().toLowerCase()).filter(Boolean)
  return names.includes(login.toLowerCase())
}
