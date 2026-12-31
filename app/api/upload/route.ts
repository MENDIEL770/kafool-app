import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createUserClient } from '@/lib/supabase/server'

const BUCKET = 'campaign-media'
const MAX_BYTES = 15 * 1024 * 1024
// Raster images only - no SVG/HTML, which could carry script.
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
}

export async function POST(req: NextRequest) {
  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const path = String(formData.get('path') || '')

  if (!file || !path) {
    return NextResponse.json({ error: 'חסר קובץ או נתיב' }, { status: 400 })
  }
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'הקובץ גדול מדי' }, { status: 400 })
  if (!/^[A-Za-z0-9_\-/]{1,200}$/.test(path) || path.includes('//') || path.startsWith('/')) {
    return NextResponse.json({ error: 'נתיב לא חוקי' }, { status: 400 })
  }

  // Signed-in managers may write (and overwrite) their own paths, and may also
  // upload an SVG logo (served from the storage domain, not kafool.com).
  // Anonymous visitors (the public "create a group" form) only get a fresh,
  // server-named raster image under groups/public/ - never an overwrite.
  const auth = await createUserClient()
  const { data: { user } } = await auth.auth.getUser()
  const ext = EXT[file.type] || (user && file.type === 'image/svg+xml' ? 'svg' : '')
  if (!ext) return NextResponse.json({ error: 'סוג קובץ לא נתמך' }, { status: 400 })
  const fullPath = user
    ? `${path}.${ext}`
    : `groups/public/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`

  const adminClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const buffer = Buffer.from(await file.arrayBuffer())
  const { error } = await adminClient.storage
    .from(BUCKET)
    .upload(fullPath, buffer, { contentType: file.type, upsert: !!user })

  if (error) {
    console.error('Upload error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const { data: { publicUrl } } = adminClient.storage.from(BUCKET).getPublicUrl(fullPath)
  return NextResponse.json({ url: `${publicUrl}?t=${Date.now()}` })
}
