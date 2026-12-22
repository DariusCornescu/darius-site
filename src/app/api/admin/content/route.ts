import type { NextRequest } from 'next/server'
import { builtInProjects, type Project } from '@/content'
import { currentAdmin, guardWrite, readContent, refuse, refuseFailure, storeMode, writeContent } from '@/lib/admin/server'
import { validateProjects, validateReel } from '@/lib/admin/validate'

const MAX_BODY = 300_000
const builtInSlugs = builtInProjects.map((project) => project.slug)

// Everything the admin page edits, read from where it is stored rather than from the last build.
export async function GET(request: NextRequest) {
  if (!currentAdmin(request)) return refuse(401, 'Sign in first')
  if (storeMode() === 'off') return refuse(503, 'Content storage is not configured')
  try {
    const [reel, projects] = await Promise.all([readContent('reel.json'), readContent('projects.json')])
    return Response.json({ reel, projects, builtIn: builtInProjects }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return refuseFailure(error, 'Could not read the content')
  }
}

export async function PUT(request: NextRequest) {
  const refused = guardWrite(request)
  if (refused) return refused
  if (storeMode() === 'off') return refuse(503, 'Content storage is not configured')

  const tooMuch = 'That is too much content for one save'
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return refuse(413, tooMuch)
  const text = await request.text()
  if (text.length > MAX_BODY) return refuse(413, tooMuch)
  let body: { kind?: unknown; value?: unknown }
  try {
    // `null` is valid JSON too, and has no fields to read.
    body = JSON.parse(text) ?? {}
  } catch {
    return refuse(400, 'The request is not valid JSON')
  }

  try {
    if (body.kind === 'projects') {
      const checked = validateProjects(body.value, builtInSlugs)
      if (!checked.ok) return refuse(422, checked.error)
      await writeContent('projects.json', checked.value, 'chore(content): update projects')
      return Response.json({ ok: true, value: checked.value })
    }
    if (body.kind === 'reel') {
      const added = (await readContent('projects.json')) as Project[]
      const checked = validateReel(body.value, [...builtInSlugs, ...added.map((project) => project.slug)])
      if (!checked.ok) return refuse(422, checked.error)
      await writeContent('reel.json', checked.value, 'chore(content): update homepage ring')
      return Response.json({ ok: true, value: checked.value })
    }
    return refuse(400, 'Unknown kind of content')
  } catch (error) {
    return refuseFailure(error, 'Could not save the content')
  }
}
