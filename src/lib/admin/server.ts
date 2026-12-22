// Server side of the admin panel: who may use it and where its content is kept.
// On the deployed site, content is committed to the repository through the GitHub API
// and uploads go to the blob store. On a developer machine with no keys set, the panel
// writes the local files instead and skips the sign-in.
import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { NextRequest } from 'next/server'
import { isAllowedLogin, MIN_SECRET_LENGTH, readSession, SESSION_COOKIE } from './session.ts'

export type AuthMode = 'github' | 'local' | 'off'
export type StoreMode = 'github' | 'files' | 'off'
export type UploadMode = 'blob' | 'files' | 'off'
export type ContentFile = 'reel.json' | 'projects.json'

const DATA_DIR = 'src/content/data'
export const GITHUB_TIMEOUT_MS = 10_000
const REPO = /^[\w.-]+\/[\w.-]+$/

export const env = (name: string) => process.env[name]?.trim() ?? ''
const production = () => process.env.NODE_ENV === 'production'

// The development server also answers the local network, so the sender's address is checked too.
// It cannot stop someone who forges both headers: run `next dev -H localhost` on a network you do not trust.
function onThisMachine(request: NextRequest): boolean {
  const host = (request.headers.get('host') ?? '').replace(/:\d+$/, '')
  const sender = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim().replace(/^::ffff:/, '')
  return ['localhost', '127.0.0.1', '[::1]'].includes(host) && ['', '::1', '127.0.0.1'].includes(sender)
}

export function authMode(request: NextRequest): AuthMode {
  const configured =
    env('GITHUB_CLIENT_ID') && env('GITHUB_CLIENT_SECRET') && env('ADMIN_GITHUB_LOGINS') && env('ADMIN_SESSION_SECRET').length >= MIN_SECRET_LENGTH
  if (configured) return 'github'
  return !production() && onThisMachine(request) ? 'local' : 'off'
}

export function storeMode(): StoreMode {
  if (env('GITHUB_CONTENT_TOKEN') && REPO.test(env('GITHUB_REPO'))) return 'github'
  return production() ? 'off' : 'files'
}

export function uploadMode(): UploadMode {
  if (env('BLOB_READ_WRITE_TOKEN')) return 'blob'
  return production() ? 'off' : 'files'
}

// The signed-in admin, or null. The allow list is checked on every request,
// so removing a login from ADMIN_GITHUB_LOGINS locks that person out at once.
export function currentAdmin(request: NextRequest): string | null {
  const mode = authMode(request)
  if (mode === 'local') return 'local'
  if (mode === 'off') return null
  const token = request.cookies.get(SESSION_COOKIE)?.value
  const login = token ? readSession(token, env('ADMIN_SESSION_SECRET')) : null
  return login && isAllowedLogin(login, env('ADMIN_GITHUB_LOGINS')) ? login : null
}

// Requests that change something must come from a page of this site.
export function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  try {
    return new URL(origin).host === request.headers.get('host')
  } catch {
    return false
  }
}

export const refuse = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })

// A problem described in words that are safe to show in the panel.
export class StoreError extends Error {}

// Anything unexpected may name paths, tokens or library internals: it goes to the server log only.
export function refuseFailure(error: unknown, fallback: string): Response {
  if (error instanceof StoreError) return refuse(502, error.message)
  console.error('admin:', error)
  return refuse(502, fallback)
}

// Returns a response to send back when the request may not change anything.
export function guardWrite(request: NextRequest): Response | null {
  if (!sameOrigin(request)) return refuse(403, 'This request did not come from the admin page')
  if (!currentAdmin(request)) return refuse(401, 'Sign in first')
  return null
}

// What to do about a GitHub answer that is not a success.
export function storeProblem(status: number): string {
  if (status === 401) return 'GitHub refused the content token. It may have expired: replace GITHUB_CONTENT_TOKEN.'
  if (status === 403 || status === 429) return 'GitHub did not allow this. Check that the content token may write contents, or try again in a few minutes.'
  if (status === 404) return 'GitHub did not find the content files. Check GITHUB_REPO, GITHUB_BRANCH and the access of the content token.'
  if (status === 409) return 'The content changed on GitHub while saving. Save again.'
  return `GitHub answered ${status}. Try again in a few minutes.`
}

async function github(pathname: string, init?: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`https://api.github.com/repos/${env('GITHUB_REPO')}/contents/${pathname}`, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${env('GITHUB_CONTENT_TOKEN')}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'site-admin',
      },
    })
  } catch {
    throw new StoreError('GitHub did not answer. Try again in a minute.')
  }
  if (!response.ok) throw new StoreError(storeProblem(response.status))
  return response
}

const branch = () => env('GITHUB_BRANCH') || 'main'

async function githubFile(file: ContentFile): Promise<{ text: string; sha: string }> {
  const response = await github(`${DATA_DIR}/${file}?ref=${encodeURIComponent(branch())}`)
  const body = (await response.json()) as { content: string; sha: string }
  return { text: Buffer.from(body.content, 'base64').toString('utf8'), sha: body.sha }
}

const localFile = (file: ContentFile) => path.join(process.cwd(), DATA_DIR, file)

export async function readContent(file: ContentFile): Promise<unknown> {
  const mode = storeMode()
  if (mode === 'off') throw new StoreError('Content storage is not configured')
  const text = mode === 'github' ? (await githubFile(file)).text : await fs.readFile(localFile(file), 'utf8')
  try {
    return JSON.parse(text)
  } catch {
    throw new StoreError(`${DATA_DIR}/${file} is not valid JSON. Fix it in the repository first.`)
  }
}

export async function writeContent(file: ContentFile, value: unknown, summary: string): Promise<void> {
  const mode = storeMode()
  if (mode === 'off') throw new StoreError('Content storage is not configured')
  const text = `${JSON.stringify(value, null, 2)}\n`
  if (mode === 'files') {
    await fs.writeFile(localFile(file), text, 'utf8')
    return
  }
  const { sha } = await githubFile(file)
  await github(`${DATA_DIR}/${file}`, {
    method: 'PUT',
    body: JSON.stringify({ message: summary, content: Buffer.from(text).toString('base64'), sha, branch: branch() }),
  })
}

// Development only: keeps an uploaded file under public/uploads.
export async function saveLocalUpload(name: string, bytes: Uint8Array): Promise<string> {
  const folder = path.join(process.cwd(), 'public', 'uploads')
  await fs.mkdir(folder, { recursive: true })
  await fs.writeFile(path.join(folder, name), bytes)
  return `/uploads/${name}`
}
