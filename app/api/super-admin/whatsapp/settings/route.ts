import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getWhatsappSettings } from '@/lib/whatsapp-settings'

async function requireSuperAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'super_admin') return { error: NextResponse.json({ error: 'אין הרשאה' }, { status: 403 }) }
  return { ok: true }
}

export async function GET() {
  const g = await requireSuperAdmin(); if ('error' in g) return g.error
  const svc = await createServiceClient()
  return NextResponse.json(await getWhatsappSettings(svc))
}

// POST { feature_enabled } → the platform-wide on/off switch.
export async function POST(req: NextRequest) {
  const g = await requireSuperAdmin(); if ('error' in g) return g.error
  const { feature_enabled } = await req.json()
  const svc = await createServiceClient()
  const { error } = await svc.from('page_content').upsert(
    [{ page: 'whatsapp_settings', key: 'feature_enabled', value: feature_enabled === false ? 'false' : 'true' }],
    { onConflict: 'page,key' },
  )
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(await getWhatsappSettings(svc))
}
