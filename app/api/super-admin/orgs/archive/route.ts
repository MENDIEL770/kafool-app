import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdmin } from '@supabase/supabase-js'

// Archive (or restore) an organization. Nothing is deleted: the org and the
// campaigns that were live under it get the same archived_at stamp, which hides
// them from the admin lists and the public site. Restore clears exactly those
// stamps, so campaigns archived earlier on their own stay archived.
// (Hard delete was removed on purpose — donations reference the org with
// ON DELETE RESTRICT, so the database would refuse it anyway.)
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'super_admin') return NextResponse.json({ error: 'אין הרשאה' }, { status: 403 })

  const { orgId, action } = await req.json()
  if (!orgId || (action !== 'archive' && action !== 'restore')) {
    return NextResponse.json({ error: 'בקשה לא תקינה' }, { status: 400 })
  }

  const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data: org } = await admin.from('organizations').select('id, name, archived_at').eq('id', orgId).single()
  if (!org) return NextResponse.json({ error: 'הארגון לא נמצא' }, { status: 404 })

  if (action === 'archive') {
    if (org.archived_at) return NextResponse.json({ ok: true, name: org.name })
    const stamp = new Date().toISOString()
    const { error: cErr } = await admin.from('campaigns').update({ archived_at: stamp }).eq('org_id', orgId).is('archived_at', null)
    if (cErr) return NextResponse.json({ error: cErr.message }, { status: 500 })
    const { error } = await admin.from('organizations').update({ archived_at: stamp }).eq('id', orgId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true, name: org.name })
  }

  if (!org.archived_at) return NextResponse.json({ ok: true, name: org.name })
  const { error: cErr } = await admin.from('campaigns').update({ archived_at: null }).eq('org_id', orgId).eq('archived_at', org.archived_at)
  if (cErr) return NextResponse.json({ error: cErr.message }, { status: 500 })
  const { error } = await admin.from('organizations').update({ archived_at: null }).eq('id', orgId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true, name: org.name })
}
