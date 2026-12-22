import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import type { NextRequest } from 'next/server'
import { guardWrite, refuse, refuseFailure, saveLocalUpload, uploadMode } from '@/lib/admin/server'
import { maxUploadBytes, SNIFF_BYTES, uploadName, uploadProblem, uploadTypeForPath } from '@/lib/admin/validate'

// Deployed site: the browser sends the file straight to the blob store and only asks
// this route for a short-lived token, so large clips never pass through a function.
export async function POST(request: NextRequest) {
  const refused = guardWrite(request)
  if (refused) return refused
  if (uploadMode() !== 'blob') return refuse(503, 'The blob store is not configured')
  let body: HandleUploadBody | null
  try {
    body = (await request.json()) as HandleUploadBody | null
  } catch {
    return refuse(400, 'The request is not valid JSON')
  }
  // The store is never asked to call back, so a token request is the only message to expect.
  if (body?.type !== 'blob.generate-client-token') return refuse(400, 'Unknown kind of upload request')
  const type = uploadTypeForPath(String(body.payload?.pathname))
  if (!type) return refuse(415, 'That file cannot be uploaded')
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: [type], maximumSizeInBytes: maxUploadBytes(type), addRandomSuffix: true,
      }),
    })
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return refuseFailure(error, 'The blob store did not accept the upload. Check BLOB_READ_WRITE_TOKEN.')
  }
}

// Development without a blob store: the file is written under public/uploads.
export async function PUT(request: NextRequest) {
  const refused = guardWrite(request)
  if (refused) return refused
  if (uploadMode() !== 'files') return refuse(404, 'Local uploads are only for development')

  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim()
  const named = uploadName(request.nextUrl.searchParams.get('name') ?? '', type, Date.now().toString(36))
  if (!named.ok) return refuse(415, named.error)
  if (Number(request.headers.get('content-length') ?? 0) > maxUploadBytes(type)) return refuse(413, 'The file is too large')
  const bytes = new Uint8Array(await request.arrayBuffer())
  const problem = uploadProblem(type, bytes.byteLength, bytes.subarray(0, SNIFF_BYTES))
  if (problem) return refuse(problem.status, problem.error)
  try {
    return Response.json({ url: await saveLocalUpload(named.value, bytes) })
  } catch (error) {
    return refuseFailure(error, 'The file could not be written')
  }
}
