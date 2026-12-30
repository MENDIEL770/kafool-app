import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getContext } from '@/lib/tenancy'
import { encryptSecret } from '@/lib/crypto'

export const runtime = 'nodejs'

/** The JAFFA page code of one campaign. Write-only: GET reports only whether it is set. */
async function allowed(campaignId: string) {
  const ctx = await getContext(await createClient())
  if (!campaignId || (!ctx.orgId && !ctx.isSuperAdmin)) return null
  const admin = await createServiceClient()
  const { data } = await admin.from('campaigns').select('org_id').eq('id', campaignId).maybeSingle()
  return data && (ctx.isSuperAdmin || (data as { org_id: string }).org_id === ctx.orgId) ? admin : null
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('campaignId') || ''
  const admin = await allowed(id)
  if (!admin) return NextResponse.json({ error: 'אין הרשאה' }, { status: 403 })
  const { data } = await admin.from('jaffa_pages').select('campaign_id').eq('campaign_id', id).maybeSingle()
  return NextResponse.json({ connected: !!data })
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}))
  const id = String(b.campaignId || ''), guid = String(b.guid || '').trim()
  const admin = await allowed(id)
  if (!admin) return NextResponse.json({ error: 'אין הרשאה' }, { status: 403 })
  if (!/^[\w{}-]{6,80}$/.test(guid)) return NextResponse.json({ error: 'קוד הדף של ג׳אפה לא נראה תקין. מעתיקים רק את הקוד, בלי הכתובת' }, { status: 400 })
  const { error } = await admin.from('jaffa_pages').upsert({ campaign_id: id, page_guid: encryptSecret(guid), updated_at: new Date().toISOString() })
  if (error) return NextResponse.json({ error: 'השמירה נכשלה' }, { status: 500 })
  return NextResponse.json({ connected: true })
}
