import { NextResponse, type NextRequest } from 'next/server'
import { authMode, currentAdmin, refuse, sameOrigin, storeMode, uploadMode } from '@/lib/admin/server'
import { cookieOptions, SESSION_COOKIE } from '@/lib/admin/session'

// Tells the admin page whether sign-in is set up and who is signed in.
export async function GET(request: NextRequest) {
  const login = currentAdmin(request)
  return Response.json(
    { auth: authMode(request), login, ...(login ? { store: storeMode(), uploads: uploadMode() } : {}) },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

// Signs out.
export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return refuse(403, 'This request did not come from the admin page')
  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  response.cookies.set(SESSION_COOKIE, '', cookieOptions(SESSION_COOKIE, 0))
  return response
}
